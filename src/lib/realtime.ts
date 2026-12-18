"use client";

import { useEffect, useState } from "react";
import { Channel, Socket } from "phoenix";

export interface ChatAttachment {
  name?: string;
  url?: string;
  filename: string;
  content_type?: string;
  mime?: string;
  size?: number;
  kind?: "image" | "video" | "audio" | "file";
  duration_ms?: number;
}

export function resolveAttachmentUrl(att: ChatAttachment, apiBase: string): string {
  if (att.url) {
    if (att.url.startsWith("http://") || att.url.startsWith("https://") || att.url.startsWith("blob:")) {
      return att.url;
    }
    return `${apiBase}${att.url.startsWith("/") ? "" : "/"}${att.url}`;
  }
  if (att.name) {
    return `${apiBase}/uploads/chat/${encodeURIComponent(att.name)}`;
  }
  return "";
}

export function resolveAttachmentKind(att: ChatAttachment): "image" | "video" | "audio" | "file" {
  const mime = (att.content_type || att.mime || "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (att.kind) return att.kind;
  const target = (att.name || att.filename || att.url || "").toLowerCase().split("?")[0];
  if (/\.(jpe?g|png|webp|gif|heic|heif)$/.test(target)) return "image";
  if (/\.(mp4|mov|m4v)$/.test(target)) return "video";
  if (/\.(mp3|ogg|m4a|wav|aac|3gp|webm)$/.test(target)) return "audio";
  return "file";
}

export function toPhoenixAttachment(
  att?: ChatAttachment | null
): { name: string; filename: string; size?: number } | undefined {
  if (!att) return undefined;
  const derivedName =
    att.name ||
    (att.url ? decodeURIComponent(att.url.split("/").pop()?.split("?")[0] || "") : "");
  if (!derivedName) return undefined;
  const payload: { name: string; filename: string; size?: number } = {
    name: derivedName.slice(0, 64),
    filename: (att.filename || derivedName).slice(0, 200),
  };
  if (typeof att.size === "number" && att.size >= 0) {
    payload.size = att.size;
  }
  return payload;
}

export interface ReplyPreview {
  id: string;
  text: string;
  author_name: string;
  author_id?: string;
}

export interface ChatMessage {
  id: string;
  seq?: number;
  topic: string;
  author_id: string;
  author_name: string;
  author_username: string;
  text: string;
  inserted_at?: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  read_at?: string | null;
  reply_to?: ReplyPreview | null;
  attachment?: ChatAttachment | null;
  reactions?: Record<string, string[]>;
  pending?: boolean;
  failed?: boolean;
}

export interface ChatToast {
  id: string;
  topic: string;
  authorName: string;
  text: string;
  groupName?: string;
}

export interface IncomingCallEvent {
  call_id: string;
  media: "audio" | "video";
  caller: {
    id: string;
    name: string;
    username: string;
  };
}

export interface InboxState {
  connected: boolean;
  unread: Record<string, number>;
  onlineIds: string[];
  typingByTopic: Record<string, { user_id: string; author_name: string; activity: string }>;
  toasts: ChatToast[];
  incomingCall: IncomingCallEvent | null;
}

export function unreadTotal(inbox: Pick<InboxState, "unread">): number {
  return Object.values(inbox.unread).reduce((sum, n) => sum + (n > 0 ? n : 0), 0);
}

export function resolveSocketUrl(): string {
  const explicitWs = (process.env.NEXT_PUBLIC_CHAT_WS_URL || "").trim();
  if (typeof window !== "undefined") {
    // When deployed on Vercel + Render, connect directly to Render wss://.../socket
    if (explicitWs && explicitWs.startsWith("wss://")) {
      return explicitWs;
    }
    if (window.location.hostname.endsWith(".vercel.app")) {
      return "wss://revanta-backend.onrender.com/socket";
    }
    if (window.location.protocol === "https:") {
      return `wss://${window.location.host}/socket`;
    }
    // Behind Nginx on standard port 80, proxy WebSockets through same-origin /socket
    if (!window.location.port || window.location.port === "80") {
      return `ws://${window.location.host}/socket`;
    }
    return `ws://${window.location.hostname}:4000/socket`;
  }
  return explicitWs || "ws://localhost:4000/socket";
}

export function directTopic(userIdA: string, userIdB: string): string {
  const [a, b] = [userIdA, userIdB].sort();
  return `direct:${a}_${b}`;
}

export function playChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // Ignore autoplay restrictions
  }
}

export async function showDesktopNotification(title: string, body: string, url: string): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, { body, data: { url }, tag: `rovanta-${url}` });
        return;
      }
    }
    const n = new Notification(title, { body });
    n.onclick = () => {
      window.focus();
      window.location.href = url;
    };
  } catch {
    // Ignore notification errors
  }
}

let sharedSocket: Socket | null = null;
let sharedToken: string | null = null;
let userChannel: Channel | null = null;
let activeUserId: string | null = null;
let currentOpenTopic: string | null = null;
let refCount = 0;

let state: InboxState = {
  connected: false,
  unread: {},
  onlineIds: [],
  typingByTopic: {},
  toasts: [],
  incomingCall: null,
};

export type InboxNoticeEvent = ChatMessage & {
  group_name?: string;
  is_group?: boolean;
};

const listeners = new Set<(s: InboxState) => void>();
const noticeListeners = new Set<(ev: InboxNoticeEvent) => void>();

export function onInboxNotice(cb: (ev: InboxNoticeEvent) => void): () => void {
  noticeListeners.add(cb);
  return () => {
    noticeListeners.delete(cb);
  };
}

function emitNotice(ev: InboxNoticeEvent) {
  noticeListeners.forEach((fn) => {
    try {
      fn(ev);
    } catch {
      // ignore listener errors
    }
  });
}

function emit() {
  const snapshot = { ...state };
  listeners.forEach((fn) => fn(snapshot));
}

export function setActiveChatTopic(topic: string | null): void {
  currentOpenTopic = topic;
  if (topic && state.unread[topic]) {
    const nextUnread = { ...state.unread };
    delete nextUnread[topic];
    state = {
      ...state,
      unread: nextUnread,
      toasts: state.toasts.filter((t) => t.topic !== topic),
    };
    emit();
  }
}

export function dismissToast(id: string): void {
  state = { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
  emit();
}

export function clearIncomingCall(): void {
  state = { ...state, incomingCall: null };
  emit();
}

export function declineIncomingCall(callId: string, reason: "declined" | "media_error" = "declined"): void {
  if (userChannel) {
    userChannel.push("decline_call", { call_id: callId, reason });
  }
  clearIncomingCall();
}

export function getSharedSocket(chatToken?: string): Socket | null {
  if (chatToken) {
    // Keep existing healthy socket alive when session refreshes chatToken (prevents chat flicker/reload!)
    if (sharedSocket) {
      sharedToken = chatToken;
      return sharedSocket;
    }
    sharedToken = chatToken;
    sharedSocket = new Socket(resolveSocketUrl(), {
      params: { token: chatToken },
      reconnectAfterMs: (tries: number) => [1000, 2000, 5000, 10000][tries - 1] || 10000,
    });
    sharedSocket.onOpen(() => {
      state = { ...state, connected: true };
      emit();
    });
    sharedSocket.onClose(() => {
      state = { ...state, connected: false };
      emit();
    });
    sharedSocket.onError(() => {
      state = { ...state, connected: false };
      emit();
    });
    sharedSocket.connect();
  }
  return sharedSocket;
}

export function subscribeInbox(userId: string, chatToken: string): () => void {
  refCount += 1;
  const socket = getSharedSocket(chatToken);

  if (socket && (!userChannel || activeUserId !== userId)) {
    if (userChannel) userChannel.leave();
    activeUserId = userId;
    const ch = socket.channel(`user:${userId}`, {});
    userChannel = ch;

    ch.join().receive("ok", (resp: { unread?: Record<string, number> }) => {
      state = {
        ...state,
        connected: true,
        unread: resp?.unread || {},
      };
      emit();
    });

    ch.on("online", (ev: { ids?: string[] }) => {
      state = { ...state, onlineIds: Array.isArray(ev?.ids) ? ev.ids : [] };
      emit();
    });

    ch.on("typing", (ev: { topic: string; user_id: string; author_name: string; activity?: string; is_typing?: boolean }) => {
      const next = { ...state.typingByTopic };
      if (ev.is_typing) {
        next[ev.topic] = { user_id: ev.user_id, author_name: ev.author_name, activity: ev.activity || "typing" };
      } else {
        delete next[ev.topic];
      }
      state = { ...state, typingByTopic: next };
      emit();
    });

    ch.on("notice", (msg: ChatMessage) => {
      emitNotice({ ...msg, is_group: false });
      if (msg.topic === currentOpenTopic) return;
      const nextUnread = {
        ...state.unread,
        [msg.topic]: (state.unread[msg.topic] || 0) + 1,
      };
      const preview = msg.text?.trim() || (msg.attachment ? `Sent ${msg.attachment.filename}` : "New message");
      const toast: ChatToast = {
        id: `${msg.id}-${Date.now()}`,
        topic: msg.topic,
        authorName: msg.author_name,
        text: preview,
      };
      state = {
        ...state,
        unread: nextUnread,
        toasts: [toast, ...state.toasts].slice(0, 4),
      };
      emit();

      if (typeof document !== "undefined" && document.hidden) {
        playChime();
        showDesktopNotification(msg.author_name, preview, `/messages?c=${encodeURIComponent(msg.topic)}`);
      } else {
        playChime();
      }

      setTimeout(() => dismissToast(toast.id), 5500);
    });

    ch.on("group_notice", (msg: ChatMessage & { group_name?: string }) => {
      emitNotice({ ...msg, is_group: true });
      if (msg.topic === currentOpenTopic) return;
      const preview = msg.text?.trim() || (msg.attachment ? `Sent ${msg.attachment.filename}` : "New message");
      const toast: ChatToast = {
        id: `${msg.id}-${Date.now()}`,
        topic: msg.topic,
        authorName: msg.author_name,
        groupName: msg.group_name,
        text: preview,
      };
      state = {
        ...state,
        toasts: [toast, ...state.toasts].slice(0, 4),
      };
      emit();
      playChime();
      if (typeof document !== "undefined" && document.hidden) {
        showDesktopNotification(
          msg.group_name || msg.author_name,
          `${msg.author_name}: ${preview}`,
          `/messages?c=${encodeURIComponent(msg.topic)}`
        );
      }
      setTimeout(() => dismissToast(toast.id), 5500);
    });

    ch.on("incoming_call", (ev: Partial<IncomingCallEvent> & { from?: IncomingCallEvent["caller"] }) => {
      const peer = ev.caller || ev.from;
      if (!ev.call_id) return;
      const normalized: IncomingCallEvent = {
        call_id: ev.call_id,
        media: ev.media === "video" ? "video" : "audio",
        caller: {
          id: peer?.id || "",
          name: peer?.name || peer?.username || "Incoming Caller",
          username: peer?.username || "",
        },
      };
      state = { ...state, incomingCall: normalized };
      emit();
      playChime();
    });

    ch.on("call_handled", (ev: { call_id: string }) => {
      if (state.incomingCall?.call_id === ev.call_id) {
        state = { ...state, incomingCall: null };
        emit();
      }
    });

    ch.on("call_ended", (ev: { call_id: string }) => {
      if (state.incomingCall?.call_id === ev.call_id) {
        state = { ...state, incomingCall: null };
        emit();
      }
    });
  }

  return () => {
    refCount = Math.max(0, refCount - 1);
    if (refCount === 0) {
      userChannel?.leave();
      userChannel = null;
      activeUserId = null;
      sharedSocket?.disconnect();
      sharedSocket = null;
      sharedToken = null;
    }
  };
}

export function disconnectRealtime(): void {
  refCount = 0;
  userChannel?.leave();
  userChannel = null;
  activeUserId = null;
  currentOpenTopic = null;
  sharedSocket?.disconnect();
  sharedSocket = null;
  sharedToken = null;
  state = {
    connected: false,
    unread: {},
    onlineIds: [],
    typingByTopic: {},
    toasts: [],
    incomingCall: null,
  };
  emit();
}

export function useInbox(): InboxState {
  const [snapshot, setSnapshot] = useState<InboxState>(state);

  useEffect(() => {
    listeners.add(setSnapshot);
    setSnapshot({ ...state });
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  return snapshot;
}
