"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Car, FileText, Loader2, Paperclip, Phone, Send, Shield, Video, X } from "lucide-react";
import type { Channel } from "phoenix";
import { apiFetch, getApiUrl, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { startCall } from "@/lib/calls";
import {
  ChatAttachment,
  ChatMessage,
  directTopic,
  getSharedSocket,
  resolveAttachmentKind,
  resolveAttachmentUrl,
  setActiveChatTopic,
  toPhoenixAttachment,
  useInbox,
} from "@/lib/realtime";

interface ChatDrawerProps {
  open: boolean;
  onClose: () => void;
  peerId: string;
  peerName: string;
  peerAvatar?: string | null;
  contextLabel?: string;
}

export function ChatDrawer({ open, onClose, peerId, peerName, peerAvatar, contextLabel }: ChatDrawerProps) {
  const { user, token, chatToken } = useAuth();
  const { t } = useI18n();
  const inbox = useInbox();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"connecting" | "online" | "offline">("connecting");
  const [peerTyping, setPeerTyping] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [fetchedAvatar, setFetchedAvatar] = useState<string | null>(null);

  useEffect(() => {
    if (!open || peerAvatar || !peerId || !token) return;
    let alive = true;
    apiFetch<{ peer_avatar?: string | null }>(`/api/chat/user/${encodeURIComponent(peerId)}`, {}, token)
      .then((res) => {
        if (alive && res.peer_avatar) setFetchedAvatar(res.peer_avatar);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, peerAvatar, peerId, token]);

  const resolvedPeerAvatar = resolveMediaUrl(peerAvatar || fetchedAvatar);

  const channelRef = useRef<Channel | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isPeerOnline = inbox.onlineIds.includes(peerId);

  useEffect(() => {
    if (!open || !user || !chatToken || !peerId || user.id === peerId) return;

    const topic = directTopic(user.id, peerId);
    setActiveChatTopic(topic);
    setStatus("connecting");
    setPeerTyping(false);

    const socket = getSharedSocket(chatToken);
    if (!socket) return;

    const channel = socket.channel(topic, {});
    channelRef.current = channel;

    channel
      .join()
      .receive("ok", (resp: { messages?: ChatMessage[] }) => {
        setStatus("online");
        if (Array.isArray(resp?.messages)) {
          setMessages(resp.messages);
          const lastSeq = resp.messages[resp.messages.length - 1]?.seq;
          if (lastSeq) channel.push("read_receipt", { up_to: lastSeq });
        }
      })
      .receive("error", () => setStatus("offline"));

    channel.on("new_msg", (msg: ChatMessage) => {
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id || (m.seq && m.seq === msg.seq)) ? prev : [...prev, msg]
      );
      if (msg.seq && msg.author_id !== user.id) {
        channel.push("read_receipt", { up_to: msg.seq });
      }
    });

    channel.on("user_typing", (ev: { user_id?: string; is_typing?: boolean }) => {
      if (ev.user_id !== user.id) setPeerTyping(Boolean(ev.is_typing));
    });

    return () => {
      setActiveChatTopic(null);
      channel.leave();
      channelRef.current = null;
    };
  }, [open, user, chatToken, peerId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, peerTyping]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sendTyping = (isTyping: boolean) => {
    channelRef.current?.push("typing", { is_typing: isTyping });
  };

  const handleInputChange = (val: string) => {
    setInput(val);
    sendTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => sendTyping(false), 1400);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !channelRef.current) return;

    setSendError(null);
    const cid = `rvt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    channelRef.current
      .push("new_msg", { id: cid, text })
      .receive("ok", (saved: ChatMessage) => {
        setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      })
      .receive("error", (err?: { reason?: string }) => {
        setSendError(err?.reason || "Message failed to send");
      });

    setInput("");
    sendTyping(false);
  };

  const handleAttachFile = async (file: File) => {
    if (!token || !channelRef.current || status !== "online") return;
    setUploading(true);
    setSendError(null);
    channelRef.current.push("typing", { is_typing: true, activity: "uploading" });
    try {
      const form = new FormData();
      form.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/chat-file`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(errData?.detail || `Upload failed (${res.status})`);
      }
      const uploaded = (await res.json()) as ChatAttachment;
      const cid = `rvt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      channelRef.current
        .push("new_msg", {
          id: cid,
          text: input.trim(),
          attachment: toPhoenixAttachment(uploaded),
        })
        .receive("ok", (saved: ChatMessage) => {
          setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
          setInput("");
        })
        .receive("error", (err?: { reason?: string }) => {
          setSendError(err?.reason || "Could not send attachment");
        });
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      channelRef.current?.push("typing", { is_typing: false });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
          />

          {/* Bottom-to-Top Sheet (Full-width mobile sheet, sleek floating bottom sheet on PC) */}
          <motion.section
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="rv-surface fixed bottom-0 left-0 right-0 z-50 mx-auto flex h-[74dvh] max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 shadow-2xl sm:left-auto sm:right-6 sm:h-[540px] sm:max-h-[85vh] sm:max-w-lg"
          >
            {/* Mobile drag handle pill */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-neutral-300 dark:bg-zinc-700" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  {resolvedPeerAvatar ? (
                    <img
                      src={resolvedPeerAvatar}
                      alt={peerName}
                      className="h-10 w-10 rounded-2xl object-cover border border-neutral-200 dark:border-zinc-700"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                      {peerName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  {isPeerOnline && (
                    <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-zinc-950" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-sm font-bold">{peerName}</h3>
                  <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                    {peerTyping
                      ? "Typing…"
                      : isPeerOnline
                      ? "Online now"
                      : status === "online"
                      ? "Direct masked chat"
                      : "Connecting…"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {chatToken && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        startCall({ toUserId: peerId, toName: peerName, media: "audio", chatToken })
                      }
                      aria-label="Voice call"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-white cursor-pointer"
                    >
                      <Phone className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startCall({ toUserId: peerId, toName: peerName, media: "video", chatToken })
                      }
                      aria-label="Video call"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-white cursor-pointer"
                    >
                      <Video className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close chat"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Vehicle Context Pill */}
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200/80 bg-neutral-50 px-4 py-2 text-[11px] text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 sm:px-5">
              <span className="flex items-center gap-1.5 truncate font-semibold">
                <Car className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{contextLabel || "Vehicle Inquiry"}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-neutral-400">
                <Shield className="h-3 w-3" /> Private
              </span>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4 sm:px-5">
              {messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <p className="text-xs font-semibold">Ask {peerName} about pickup, add-ons, or rates</p>
                  <p className="mt-1 max-w-xs text-[11px] text-neutral-500">
                    Your personal phone number stays private inside MyRydeLink real-time chat.
                  </p>
                </div>
              )}

              {messages.map((m) => {
                const mine = m.author_id === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs ${
                        mine
                          ? "rounded-br-sm bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "rounded-bl-sm border border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      }`}
                    >
                      {m.attachment && (() => {
                        const attUrl = resolveAttachmentUrl(m.attachment, getApiUrl());
                        const attKind = resolveAttachmentKind(m.attachment);
                        return (
                          <div className="mb-1.5">
                            {attKind === "image" ? (
                              <a href={attUrl} target="_blank" rel="noreferrer" className="block">
                                <img
                                  src={attUrl}
                                  alt={m.attachment.filename}
                                  className="max-h-48 w-auto max-w-full rounded-xl object-cover"
                                />
                              </a>
                            ) : attKind === "video" ? (
                              <video
                                controls
                                playsInline
                                preload="metadata"
                                src={attUrl}
                                className="max-h-48 w-full max-w-[230px] rounded-xl bg-black"
                              />
                            ) : attKind === "audio" ? (
                              <audio controls preload="metadata" src={attUrl} className="h-9 w-48 max-w-full" />
                            ) : (
                              <a
                                href={attUrl}
                                target="_blank"
                                rel="noreferrer"
                                download={m.attachment.filename}
                                className="inline-flex items-center gap-1.5 underline"
                              >
                                <FileText className="h-3.5 w-3.5 shrink-0" />
                                <span className="max-w-[160px] truncate">{m.attachment.filename}</span>
                              </a>
                            )}
                          </div>
                        );
                      })()}
                      {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                      {m.inserted_at && (
                        <p className={`mt-1 text-[9px] opacity-60 ${mine ? "text-right" : ""}`}>
                          {new Date(m.inserted_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {peerTyping && (
                <div className="text-[11px] italic text-neutral-400">{peerName} is typing…</div>
              )}
              <div ref={bottomRef} />
            </div>

            {sendError && (
              <div className="flex items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-4 py-1.5 text-[11px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
                <span className="truncate">{sendError}</span>
                <button type="button" onClick={() => setSendError(null)} className="shrink-0 p-0.5 cursor-pointer">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Bottom Composer */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-neutral-200 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 sm:px-5"
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/*,video/*,audio/*,.pdf,.txt,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAttachFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={status !== "online" || uploading}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach media"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-white cursor-pointer"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={uploading ? "Uploading…" : t.messages.placeholder}
                disabled={status !== "online"}
                className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs outline-none transition-colors focus:border-[#0A0A0A] disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
              />
              <button
                type="submit"
                disabled={status !== "online" || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white transition-opacity hover:opacity-90 disabled:opacity-35 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
