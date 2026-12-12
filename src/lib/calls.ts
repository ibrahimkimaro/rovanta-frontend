"use client";

import { useEffect, useState } from "react";
import type { Channel } from "phoenix";
import { clearIncomingCall, declineIncomingCall, directTopic, getSharedSocket } from "./realtime";

export type CallStatus =
  | "idle"
  | "outgoing"
  | "incoming"
  | "connecting"
  | "active"
  | "reconnecting"
  | "ended";

export interface CallPeer {
  id: string;
  name: string;
  username?: string;
}

export interface CallState {
  status: CallStatus;
  callId: string | null;
  media: "audio" | "video";
  peer: CallPeer | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micMuted: boolean;
  cameraOff: boolean;
  facingMode: "user" | "environment";
  switchingCamera: boolean;
  remoteAudioOn: boolean;
  remoteVideoOn: boolean;
  error: string | null;
  startedAt: number | null;
}

const TAB_DEVICE_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
    : `tab${Math.random().toString(36).slice(2, 16)}`;

let callChannel: Channel | null = null;
let pc: RTCPeerConnection | null = null;
let ringInterval: ReturnType<typeof setInterval> | null = null;
let pendingCandidates: RTCIceCandidateInit[] = [];
let activeCallIsCaller = false;
let activeCallToken: string | null = null;
let callLogDispatchedForId: string | null = null;

function decodeChatTokenSub(token: string | null): string | null {
  if (!token) return null;
  try {
    const part = token.split(".")[0];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const claims = JSON.parse(atob(padded)) as { sub?: string };
    return claims.sub || null;
  } catch {
    return null;
  }
}

function formatCallLogDuration(ms: number): string {
  const totalSec = Math.max(1, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function recordCallLogMessage(opts: {
  callId: string | null;
  peerId: string | null;
  media: "audio" | "video";
  startedAt: number | null;
  reason?: string;
}) {
  if (!activeCallIsCaller || !opts.callId || !opts.peerId) return;
  if (callLogDispatchedForId === opts.callId) return;
  callLogDispatchedForId = opts.callId;

  const myId = decodeChatTokenSub(activeCallToken);
  const socket = getSharedSocket(activeCallToken || undefined);
  if (!myId || !socket) return;

  const topic = directTopic(myId, opts.peerId);
  const isCompleted = Boolean(opts.startedAt);
  const logText = isCompleted
    ? `[[CALL_LOG:completed:${opts.media}:${formatCallLogDuration(Date.now() - (opts.startedAt || Date.now()))}]]`
    : `[[CALL_LOG:missed:${opts.media}:${(opts.reason || "missed").replace(/[\[\]:]/g, " ").trim()}]]`;

  const msgId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `calllog-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const existing = (socket as unknown as { channels?: Channel[] }).channels?.find(
    (c) => c.topic === topic && c.state === "joined"
  );
  if (existing) {
    existing.push("new_msg", { id: msgId, text: logText });
    return;
  }
  const ch = socket.channel(topic, {});
  ch.join()
    .receive("ok", () => {
      ch.push("new_msg", { id: msgId, text: logText })
        .receive("ok", () => ch.leave())
        .receive("error", () => ch.leave())
        .receive("timeout", () => ch.leave());
    })
    .receive("error", () => {
      ch.leave();
    });
}

let callState: CallState = {
  status: "idle",
  callId: null,
  media: "audio",
  peer: null,
  localStream: null,
  remoteStream: null,
  micMuted: false,
  cameraOff: false,
  facingMode: "user",
  switchingCamera: false,
  remoteAudioOn: true,
  remoteVideoOn: false,
  error: null,
  startedAt: null,
};

const callListeners = new Set<(s: CallState) => void>();

function emitCall() {
  const snap = { ...callState };
  callListeners.forEach((fn) => fn(snap));
}

function stopRingtone() {
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
}

function startRingtone(kind: "outgoing" | "incoming") {
  stopRingtone();
  if (typeof window === "undefined") return;
  const playPulse = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(kind === "incoming" ? 523.25 : 440, now);
      if (kind === "incoming") {
        osc.frequency.setValueAtTime(659.25, now + 0.16);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
      setTimeout(() => ctx.close().catch(() => {}), 550);
    } catch {
      // Ignore audio policy block
    }
  };
  playPulse();
  ringInterval = setInterval(playPulse, kind === "incoming" ? 2200 : 2800);
}

const HD_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

function hdVideoConstraints(facingMode: "user" | "environment", deviceId?: string): MediaTrackConstraints {
  const base: MediaTrackConstraints = {
    width: { ideal: 1280, min: 640 },
    height: { ideal: 720, min: 480 },
    frameRate: { ideal: 30, min: 20 },
  };
  if (deviceId) {
    base.deviceId = { exact: deviceId };
  } else {
    base.facingMode = { ideal: facingMode };
  }
  return base;
}

async function applyHdSenderParameters(conn: RTCPeerConnection) {
  const videoSender = conn.getSenders().find((s) => s.track?.kind === "video");
  if (!videoSender) return;
  try {
    const params = videoSender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0].maxBitrate = 2_500_000; // 2.5 Mbps crisp 720p/1080p HD (WhatsApp/Instagram quality)
    params.encodings[0].maxFramerate = 30;
    (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = "maintain-resolution";
    await videoSender.setParameters(params);
  } catch {
    // Some browsers ignore setParameters before negotiation; safe to ignore
  }
}

async function acquireMedia(
  requested: "audio" | "video",
  facingMode: "user" | "environment" = "user"
): Promise<{
  stream: MediaStream;
  actualMedia: "audio" | "video";
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone access requires HTTPS or localhost.");
  }
  if (requested === "video") {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: HD_AUDIO_CONSTRAINTS,
        video: hdVideoConstraints(facingMode),
      });
      return { stream, actualMedia: "video" };
    } catch {
      try {
        // Fallback to standard constraints if device rejects HD constraints
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        return { stream, actualMedia: "video" };
      } catch {
        // Graceful fallback to audio-only when no camera is available
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: HD_AUDIO_CONSTRAINTS, video: false });
        return { stream: audioOnly, actualMedia: "audio" };
      }
    }
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: HD_AUDIO_CONSTRAINTS, video: false });
  return { stream, actualMedia: "audio" };
}

function cleanupCall(reason?: string, logToChat = true) {
  if (logToChat && callState.callId && callState.peer?.id) {
    recordCallLogMessage({
      callId: callState.callId,
      peerId: callState.peer.id,
      media: callState.media,
      startedAt: callState.startedAt,
      reason,
    });
  }
  stopRingtone();
  pendingCandidates = [];
  activeCallIsCaller = false;
  if (callChannel) {
    callChannel.leave();
    callChannel = null;
  }
  if (pc) {
    pc.onicecandidate = null;
    pc.ontrack = null;
    pc.onconnectionstatechange = null;
    pc.close();
    pc = null;
  }
  if (callState.localStream) {
    callState.localStream.getTracks().forEach((t) => t.stop());
  }
  callState = {
    status: reason ? "ended" : "idle",
    callId: null,
    media: "audio",
    peer: null,
    localStream: null,
    remoteStream: null,
    micMuted: false,
    cameraOff: false,
    facingMode: "user",
    switchingCamera: false,
    remoteAudioOn: true,
    remoteVideoOn: false,
    error: reason || null,
    startedAt: null,
  };
  emitCall();
  if (reason) {
    setTimeout(() => {
      if (callState.status === "ended") {
        callState = { ...callState, status: "idle", error: null };
        emitCall();
      }
    }, 2200);
  }
}

function createPeerConnection(iceServers: RTCIceServer[], localStream: MediaStream, ch: Channel) {
  const conn = new RTCPeerConnection({ iceServers });
  const remote = new MediaStream();

  localStream.getTracks().forEach((track) => conn.addTrack(track, localStream));
  void applyHdSenderParameters(conn);

  conn.ontrack = (ev) => {
    ev.streams[0]?.getTracks().forEach((t) => {
      if (!remote.getTracks().some((existing) => existing.id === t.id)) {
        remote.addTrack(t);
      }
    });
    if (ev.track && !remote.getTracks().some((existing) => existing.id === ev.track.id)) {
      remote.addTrack(ev.track);
    }
    // Emit a fresh MediaStream reference so React effects always re-attach newly added video/audio tracks
    callState = { ...callState, remoteStream: new MediaStream(remote.getTracks()) };
    emitCall();
  };

  conn.onicecandidate = (ev) => {
    if (ev.candidate) {
      ch.push("signal", {
        candidate: {
          candidate: ev.candidate.candidate,
          sdpMid: ev.candidate.sdpMid,
          sdpMLineIndex: ev.candidate.sdpMLineIndex,
          usernameFragment: ev.candidate.usernameFragment,
        },
      });
    } else {
      ch.push("signal", { candidate: null });
    }
  };

  conn.onconnectionstatechange = () => {
    if (conn.connectionState === "connected") {
      stopRingtone();
      void applyHdSenderParameters(conn);
      callState = {
        ...callState,
        status: "active",
        startedAt: callState.startedAt || Date.now(),
      };
      emitCall();
    } else if (conn.connectionState === "disconnected") {
      callState = { ...callState, status: "reconnecting" };
      emitCall();
    } else if (conn.connectionState === "failed") {
      hangupCall();
    }
  };

  return conn;
}

function wireChannelSignals(ch: Channel, isCaller: boolean) {
  ch.on("accepted", async () => {
    stopRingtone();
    callState = { ...callState, status: "connecting" };
    emitCall();
    if (isCaller && pc) {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ch.push("signal", { description: { type: offer.type, sdp: offer.sdp } });
      } catch {
        hangupCall();
      }
    }
  });

  ch.on("signal", async (payload: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit | null }) => {
    if (!pc) return;
    try {
      if (payload.description) {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.description));
        for (const c of pendingCandidates) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        pendingCandidates = [];
        if (payload.description.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ch.push("signal", { description: { type: answer.type, sdp: answer.sdp } });
          stopRingtone();
          callState = {
            ...callState,
            status: "active",
            startedAt: callState.startedAt || Date.now(),
          };
          emitCall();
        }
      } else if (payload.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
        } else {
          pendingCandidates.push(payload.candidate);
        }
      }
    } catch {
      // Ignore transient negotiation errors
    }
  });

  ch.on("media", (ev: { audio: boolean; video: boolean }) => {
    callState = { ...callState, remoteAudioOn: ev.audio, remoteVideoOn: ev.video };
    emitCall();
  });

  ch.on("peer_reconnecting", () => {
    callState = { ...callState, status: "reconnecting" };
    emitCall();
  });

  ch.on("peer_rejoined", () => {
    callState = { ...callState, status: "active" };
    emitCall();
  });

  ch.on("ended", (ev: { reason?: string }) => {
    const rawReason = ev?.reason || "";
    cleanupCall(rawReason ? `Call ended (${rawReason})` : "Call ended", true);
  });
}

export async function startCall(opts: {
  toUserId: string;
  toName: string;
  toUsername?: string;
  media: "audio" | "video";
  chatToken: string;
}): Promise<void> {
  if (callState.status !== "idle") return;
  const socket = getSharedSocket(opts.chatToken);
  if (!socket) return;

  const callId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `call-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    activeCallIsCaller = true;
    activeCallToken = opts.chatToken;
    callLogDispatchedForId = null;
    const { stream, actualMedia } = await acquireMedia(opts.media);
    callState = {
      status: "outgoing",
      callId,
      media: actualMedia,
      peer: { id: opts.toUserId, name: opts.toName, username: opts.toUsername },
      localStream: stream,
      remoteStream: null,
      micMuted: false,
      cameraOff: actualMedia !== "video",
      facingMode: "user",
      switchingCamera: false,
      remoteAudioOn: true,
      remoteVideoOn: actualMedia === "video",
      error: null,
      startedAt: null,
    };
    emitCall();
    startRingtone("outgoing");

    const ch = socket.channel(`call:${callId}`, {
      to: opts.toUserId,
      media: actualMedia,
      device: TAB_DEVICE_ID,
    });
    callChannel = ch;
    wireChannelSignals(ch, true);

    ch.join()
      .receive("ok", (resp: { ice_servers?: RTCIceServer[] }) => {
        pc = createPeerConnection(resp?.ice_servers || [{ urls: "stun:stun.l.google.com:19302" }], stream, ch);
      })
      .receive("error", (err: { reason?: string }) => {
        cleanupCall(err?.reason || "Unable to place call", true);
      });
  } catch (err) {
    cleanupCall(err instanceof Error ? err.message : "Microphone unavailable", false);
  }
}

export async function answerCall(opts: {
  callId: string;
  caller: CallPeer;
  media: "audio" | "video";
  chatToken: string;
}): Promise<void> {
  clearIncomingCall();
  const socket = getSharedSocket(opts.chatToken);
  if (!socket) return;

  try {
    activeCallIsCaller = false;
    activeCallToken = opts.chatToken;
    const { stream, actualMedia } = await acquireMedia(opts.media);
    callState = {
      status: "connecting",
      callId: opts.callId,
      media: actualMedia,
      peer: opts.caller,
      localStream: stream,
      remoteStream: null,
      micMuted: false,
      cameraOff: actualMedia !== "video",
      facingMode: "user",
      switchingCamera: false,
      remoteAudioOn: true,
      remoteVideoOn: opts.media === "video",
      error: null,
      startedAt: null,
    };
    emitCall();

    const ch = socket.channel(`call:${opts.callId}`, { device: TAB_DEVICE_ID });
    callChannel = ch;
    wireChannelSignals(ch, false);

    ch.join()
      .receive("ok", (resp: { ice_servers?: RTCIceServer[] }) => {
        pc = createPeerConnection(resp?.ice_servers || [{ urls: "stun:stun.l.google.com:19302" }], stream, ch);
        ch.push("ready", {});
      })
      .receive("error", (err: { reason?: string }) => {
        cleanupCall(err?.reason || "Could not join call");
      });
  } catch (err) {
    declineIncomingCall(opts.callId, "media_error");
    cleanupCall(err instanceof Error ? err.message : "Microphone unavailable");
  }
}

export function hangupCall(): void {
  if (callChannel) {
    callChannel.push("hangup", {});
  }
  cleanupCall(callState.startedAt ? "ended" : "cancelled", true);
}

export function toggleMic(): void {
  if (!callState.localStream) return;
  const nextMuted = !callState.micMuted;
  callState.localStream.getAudioTracks().forEach((t) => {
    t.enabled = !nextMuted;
  });
  callState = { ...callState, micMuted: nextMuted };
  callChannel?.push("media", { audio: !nextMuted, video: !callState.cameraOff });
  emitCall();
}

export function toggleCamera(): void {
  if (!callState.localStream) return;
  const videoTracks = callState.localStream.getVideoTracks();
  if (videoTracks.length === 0) return;
  const nextOff = !callState.cameraOff;
  videoTracks.forEach((t) => {
    t.enabled = !nextOff;
  });
  callState = { ...callState, cameraOff: nextOff };
  callChannel?.push("media", { audio: !callState.micMuted, video: !nextOff });
  emitCall();
}

export async function switchCamera(): Promise<void> {
  if (!callState.localStream || callState.switchingCamera) return;
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;

  const currentVideoTrack = callState.localStream.getVideoTracks()[0];
  if (!currentVideoTrack) return;

  const nextFacing: "user" | "environment" = callState.facingMode === "user" ? "environment" : "user";
  const currentDeviceId = currentVideoTrack.getSettings?.().deviceId;

  callState = { ...callState, switchingCamera: true };
  emitCall();

  try {
    // Stop old track first (mobile browsers often lock camera hardware until old track stops)
    currentVideoTrack.stop();

    let newStream: MediaStream | null = null;
    try {
      // Primary: switch front <-> rear via facingMode (mobile phones)
      newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { exact: nextFacing },
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 30, min: 20 },
        },
        audio: false,
      });
    } catch {
      // Fallback for desktop / multi-webcam devices: cycle available videoinput devices
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      const cameras = devices.filter((d) => d.kind === "videoinput");
      const nextCam =
        cameras.find((c) => c.deviceId && c.deviceId !== currentDeviceId) || cameras[0];
      newStream = await navigator.mediaDevices.getUserMedia({
        video: hdVideoConstraints(nextFacing, nextCam?.deviceId),
        audio: false,
      });
    }

    const newVideoTrack = newStream.getVideoTracks()[0];
    if (!newVideoTrack) throw new Error("No video track from camera");
    newVideoTrack.enabled = !callState.cameraOff;

    // Seamlessly swap track on the active WebRTC peer connection without renegotiation
    if (pc) {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === "video" || s.track === null);
      if (videoSender) {
        await videoSender.replaceTrack(newVideoTrack);
        await applyHdSenderParameters(pc);
      }
    }

    const audioTracks = callState.localStream?.getAudioTracks() || [];
    const updatedLocalStream = new MediaStream([...audioTracks, newVideoTrack]);

    callState = {
      ...callState,
      localStream: updatedLocalStream,
      facingMode: nextFacing,
      switchingCamera: false,
    };
    emitCall();
  } catch {
    // Recover original camera if switch failed (e.g. single-camera laptop)
    try {
      const fallbackStream = await navigator.mediaDevices.getUserMedia({
        video: hdVideoConstraints(callState.facingMode),
        audio: false,
      });
      const recovered = fallbackStream.getVideoTracks()[0];
      if (recovered && pc) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === "video" || s.track === null);
        if (videoSender) await videoSender.replaceTrack(recovered);
      }
      const audioTracks = callState.localStream?.getAudioTracks() || [];
      callState = {
        ...callState,
        localStream: recovered ? new MediaStream([...audioTracks, recovered]) : callState.localStream,
        switchingCamera: false,
      };
    } catch {
      callState = { ...callState, switchingCamera: false };
    }
    emitCall();
  }
}

export function useCallState(): CallState {
  const [snap, setSnap] = useState<CallState>(callState);

  useEffect(() => {
    callListeners.add(setSnap);
    setSnap({ ...callState });
    return () => {
      callListeners.delete(setSnap);
    };
  }, []);

  return snap;
}
