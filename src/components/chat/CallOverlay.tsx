"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  answerCall,
  hangupCall,
  switchCamera,
  toggleCamera,
  toggleMic,
  useCallState,
} from "@/lib/calls";
import { declineIncomingCall, useInbox } from "@/lib/realtime";

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function CallOverlay() {
  const { chatToken } = useAuth();
  const inbox = useInbox();
  const call = useCallState();
  const [expanded, setExpanded] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (remoteAudioRef.current && call.remoteStream) {
      remoteAudioRef.current.srcObject = call.remoteStream;
      remoteAudioRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current && call.remoteStream) {
      remoteVideoRef.current.srcObject = call.remoteStream;
      remoteVideoRef.current.play().catch(() => {});
    }
  }, [call.remoteStream, expanded, call.status]);

  useEffect(() => {
    if (localVideoRef.current && call.localStream) {
      localVideoRef.current.srcObject = call.localStream;
      localVideoRef.current.play().catch(() => {});
    }
  }, [call.localStream, expanded, call.status]);

  useEffect(() => {
    if (call.status !== "active" || !call.startedAt) {
      setElapsed(0);
      return;
    }
    const id = setInterval(() => {
      setElapsed(Date.now() - (call.startedAt || Date.now()));
    }, 1000);
    return () => clearInterval(id);
  }, [call.status, call.startedAt]);

  // Incoming call banner when idle
  if (call.status === "idle" && inbox.incomingCall && chatToken) {
    const inc = inbox.incomingCall;
    const caller = inc.caller || { id: "", name: "Incoming Caller", username: "" };
    const callerName = caller.name || caller.username || "Incoming Caller";
    return (
      <div className="fixed right-4 top-20 z-50 w-80 max-w-[92vw] rounded-2xl border border-neutral-200 bg-white/95 p-4 shadow-2xl backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
            {callerName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#0A0A0A] dark:text-white">
              {callerName}
            </p>
            <p className="text-xs text-neutral-500 dark:text-zinc-400">
              Incoming {inc.media === "video" ? "video" : "voice"} call…
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <button
            onClick={() => declineIncomingCall(inc.call_id, "declined")}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-neutral-200 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-zinc-800 dark:hover:bg-red-950/40 cursor-pointer"
          >
            <PhoneOff className="h-3.5 w-3.5" />
            Decline
          </button>
          <button
            onClick={() =>
              answerCall({
                callId: inc.call_id,
                caller,
                media: inc.media,
                chatToken,
              })
            }
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0A0A0A] py-2 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {inc.media === "video" ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
            Answer
          </button>
        </div>
      </div>
    );
  }

  if (call.status === "idle") return null;

  const hasLocalVideo = (call.localStream?.getVideoTracks().length || 0) > 0;
  const hasRemoteVideo = (call.remoteStream?.getVideoTracks().length || 0) > 0;
  const showVideoStage = call.media === "video" || hasRemoteVideo;

  return (
    <div
      className={
        expanded
          ? "fixed inset-4 z-50 flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-[#0A0A0A] text-white shadow-2xl dark:border-zinc-800"
          : "fixed bottom-4 right-4 z-50 w-80 max-w-[92vw] overflow-hidden rounded-2xl border border-neutral-200 bg-[#0A0A0A] text-white shadow-2xl dark:border-zinc-800 sm:bottom-5"
      }
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">{call.peer?.name || "Call"}</p>
          <p className="flex items-center gap-1.5 text-[11px] text-white/60">
            <span>
              {call.status === "outgoing" && "Ringing…"}
              {call.status === "connecting" && "Connecting…"}
              {call.status === "reconnecting" && "Reconnecting…"}
              {call.status === "active" && formatDuration(elapsed)}
              {call.status === "ended" && (call.error || "Call ended")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
              <Lock className="h-2.5 w-2.5" /> E2E
            </span>
          </p>
        </div>
        <button
          onClick={() => setExpanded((e) => !e)}
          className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label={expanded ? "Minimize call" : "Expand call"}
        >
          {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Video stage (HD WhatsApp/Instagram style) */}
      {showVideoStage && (
        <div className={`relative bg-zinc-950 ${expanded ? "flex-1" : "h-64 sm:h-72"}`}>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="h-full w-full object-cover"
          />
          {hasLocalVideo && !call.cameraOff && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={`absolute bottom-3 right-3 h-28 w-20 rounded-2xl border border-white/25 object-cover shadow-xl sm:h-32 sm:w-24 ${
                call.facingMode === "user" ? "-scale-x-100" : ""
              }`}
            />
          )}
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 px-4 py-3.5">
        <button
          onClick={toggleMic}
          className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
            call.micMuted ? "bg-white text-[#0A0A0A]" : "bg-white/15 text-white hover:bg-white/25"
          }`}
          title={call.micMuted ? "Unmute" : "Mute"}
          aria-label={call.micMuted ? "Unmute microphone" : "Mute microphone"}
        >
          {call.micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        {hasLocalVideo && (
          <>
            <button
              onClick={toggleCamera}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
                call.cameraOff ? "bg-white text-[#0A0A0A]" : "bg-white/15 text-white hover:bg-white/25"
              }`}
              title={call.cameraOff ? "Turn camera on" : "Turn camera off"}
              aria-label={call.cameraOff ? "Turn camera on" : "Turn camera off"}
            >
              {call.cameraOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
            </button>
            <button
              onClick={() => void switchCamera()}
              disabled={call.switchingCamera || call.cameraOff}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 disabled:opacity-40 cursor-pointer"
              title={call.facingMode === "user" ? "Switch to back camera" : "Switch to front camera"}
              aria-label="Switch camera"
            >
              <SwitchCamera className={`h-4 w-4 ${call.switchingCamera ? "animate-spin" : ""}`} />
            </button>
          </>
        )}

        <button
          onClick={hangupCall}
          className="flex h-10 w-12 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-500 cursor-pointer"
          title="End call"
          aria-label="End call"
        >
          <PhoneOff className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
