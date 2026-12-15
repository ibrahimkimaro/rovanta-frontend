"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Channel, Socket } from "phoenix";
import {
  Clock,
  Headphones,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  Wifi,
  WifiOff,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { createChatSocket } from "@/lib/phoenix";
import { playChime, type ChatMessage } from "@/lib/realtime";

interface LiveSupportRow {
  user_id: string;
  user_name: string;
  email: string;
  phone?: string | null;
  account_type: string;
  account_status: "SUSPENDED" | "ACTIVE";
  account_verified: boolean;
  expires_at?: string | null;
  window_expired: boolean;
  window_open: boolean;
  code_active: boolean;
  agent_id: string;
  agent_name: string;
  topic: string;
  requested_at?: string | null;
  requested: boolean;
}

interface LiveSupportPanelProps {
  token: string;
  chatToken: string | null;
  currentUserId: string;
}

export function LiveSupportPanel({ token, chatToken, currentUserId }: LiveSupportPanelProps) {
  const [sessions, setSessions] = useState<LiveSupportRow[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "connecting" | "online" | "offline">("idle");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const channelRef = useRef<Channel | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadSessions = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setLoading(true);
      try {
        const rows = await apiFetch<LiveSupportRow[]>("/api/support/live-sessions", {}, token);
        setSessions(rows);
        setListError(null);
        setSelectedUserId((prev) => {
          if (prev && rows.some((row) => row.user_id === prev)) return prev;
          return rows.find((row) => row.requested)?.user_id || rows[0]?.user_id || null;
        });
      } catch (e) {
        if (!silent) {
          setListError(e instanceof Error ? e.message : "Could not load live support sessions.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadSessions();
    const timer = window.setInterval(() => {
      void loadSessions(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadSessions]);

  const selectedRow = sessions.find((row) => row.user_id === selectedUserId) || null;
  const selectedTopic = selectedRow?.topic || null;
  const activeUserId = selectedRow?.user_id || null;

  useEffect(() => {
    try {
      channelRef.current?.leave();
    } catch {
      // ignore
    }
    try {
      socketRef.current?.disconnect();
    } catch {
      // ignore
    }
    channelRef.current = null;
    socketRef.current = null;
    setMessages([]);
    setInput("");
    setError(null);
    setSending(false);

    if (!activeUserId || !selectedTopic) {
      setStatus("idle");
      return;
    }
    if (!chatToken) {
      setStatus("offline");
      setError("Realtime chat session is still loading. Refresh in a moment to connect.");
      return;
    }

    setStatus("connecting");
    const socket = createChatSocket(chatToken);
    socketRef.current = socket;
    socket.onError(() => {
      if (socketRef.current === socket) setStatus("offline");
    });
    socket.onClose(() => {
      if (socketRef.current === socket) setStatus("offline");
    });

    const channel = socket.channel(selectedTopic, {});
    channelRef.current = channel;

    channel
      .join()
      .receive("ok", (resp: { messages?: ChatMessage[] }) => {
        if (channelRef.current !== channel) return;
        setMessages(Array.isArray(resp?.messages) ? resp.messages : []);
        setStatus("online");
        setError(null);
      })
      .receive("error", (reason: { reason?: string } | string) => {
        if (channelRef.current !== channel) return;
        setStatus("offline");
        setError(
          typeof reason === "string"
            ? reason
            : reason?.reason || "Could not join this live support conversation.",
        );
      })
      .receive("timeout", () => {
        if (channelRef.current !== channel) return;
        setStatus("offline");
        setError("Live support connection timed out. Please retry.");
      });

    channel.on("new_msg", (msg: ChatMessage) => {
      if (channelRef.current !== channel) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      if (msg.author_id !== currentUserId) playChime();
    });

    return () => {
      try {
        channel.leave();
      } catch {
        // ignore
      }
      try {
        socket.disconnect();
      } catch {
        // ignore
      }
      if (channelRef.current === channel) channelRef.current = null;
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [activeUserId, selectedTopic, chatToken, currentUserId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, activeUserId]);

  const sendMessage = (event?: React.FormEvent) => {
    event?.preventDefault();
    const text = input.trim();
    const channel = channelRef.current;
    if (!text || !channel || status !== "online" || sending) return;
    const cid = `sup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSending(true);
    setError(null);
    setInput("");
    channel
      .push("new_msg", { id: cid, text })
      .receive("ok", (saved: ChatMessage) => {
        if (saved?.id) {
          setMessages((prev) =>
            prev.some((m) => m.id === saved.id) ? prev : [...prev, saved],
          );
        }
        setSending(false);
      })
      .receive("error", (err: { reason?: string } | string) => {
        setError(
          typeof err === "string" ? err : err?.reason || "Message could not be sent.",
        );
        setInput(text);
        setSending(false);
      })
      .receive("timeout", () => {
        setError("Message timed out. Check your connection and try again.");
        setInput(text);
        setSending(false);
      });
  };

  const requestedCount = sessions.filter((row) => row.requested).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs dark:border-zinc-800 dark:bg-[#111113]">
        <div>
          <h2 className="font-display text-sm font-bold">Live Support · Suspended Accounts</h2>
          <p className="text-[11px] text-neutral-500">
            Real-time direct chat with suspended/unverified customers from their verification window.
            {requestedCount > 0 ? ` ${requestedCount} live request(s) waiting.` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSessions()}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {listError && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {listError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
            {loading && sessions.length === 0 ? (
              <div className="flex items-center justify-center rounded-2xl border border-neutral-200 bg-white p-8 text-neutral-400 dark:border-zinc-800 dark:bg-[#111113]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading suspended accounts…
              </div>
            ) : sessions.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
                No suspended verification accounts need live support right now.
              </div>
            ) : (
              sessions.map((row) => {
                const selected = row.user_id === selectedUserId;
                return (
                  <button
                    key={row.user_id}
                    type="button"
                    onClick={() => setSelectedUserId(row.user_id)}
                    className={`w-full rounded-2xl border p-3.5 text-left text-xs transition-all cursor-pointer ${
                      selected
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border-neutral-200 bg-white hover:border-neutral-400 dark:border-zinc-800 dark:bg-[#111113]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{row.user_name}</p>
                        <p className={`truncate text-[10px] ${selected ? "opacity-75" : "text-neutral-500"}`}>
                          {row.email}
                        </p>
                      </div>
                      {row.requested && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-300">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                          Live request
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9px] font-bold uppercase">
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-rose-700 dark:text-rose-300">
                        Account suspended
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                          row.window_open
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-neutral-500/15 text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        <Clock className="h-2.5 w-2.5" />
                        {row.window_open ? "Window open" : "Window expired"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          row.code_active
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-neutral-500/15 text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        {row.code_active ? "OTP active" : "No OTP"}
                      </span>
                    </div>
                    <p className={`mt-1.5 truncate text-[10px] ${selected ? "opacity-70" : "text-neutral-500"}`}>
                      Agent: {row.agent_name}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          {!selectedRow ? (
            <div className="flex h-96 flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
              <Headphones className="mb-3 h-8 w-8 text-neutral-300 dark:text-zinc-700" />
              Select a suspended account to open a real-time support chat.
            </div>
          ) : (
            <div className="flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
              <div className="space-y-2 border-b border-neutral-200 p-5 dark:border-zinc-800">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold">{selectedRow.user_name}</h3>
                      <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">
                        Account Suspended
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          selectedRow.window_open
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-neutral-500/15 text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        {selectedRow.window_open ? "Verification Window Open" : "Verification Window Expired"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-neutral-500">
                      {selectedRow.email}
                      {selectedRow.phone ? ` · ${selectedRow.phone}` : ""} ·{" "}
                      {selectedRow.account_type} · Agent: {selectedRow.agent_name}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      status === "online"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : status === "connecting"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {status === "online" ? (
                      <Wifi className="h-3 w-3" />
                    ) : (
                      <WifiOff className="h-3 w-3" />
                    )}
                    {status === "online"
                      ? "Live · Connected"
                      : status === "connecting"
                        ? "Connecting..."
                        : "Offline"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Ask the customer to request a new OTP from the sign-in screen after you unsuspend
                    their verification window from Admin → Users or the OTP Center.
                  </span>
                </div>
              </div>

              <div
                ref={scrollRef}
                className="max-h-[45vh] min-h-[260px] space-y-3 overflow-y-auto bg-neutral-50/50 p-5 dark:bg-zinc-950/30"
              >
                {messages.length === 0 && status === "online" ? (
                  <p className="py-8 text-center text-xs text-neutral-500">
                    No messages yet. Send a message to start the live chat with{" "}
                    {selectedRow.user_name}.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.author_id === currentUserId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                      >
                        <span className="mb-0.5 px-1 text-[9px] font-semibold text-neutral-500">
                          {mine ? "You" : msg.author_name || selectedRow.user_name}
                        </span>
                        <div
                          className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                            mine
                              ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                          }`}
                        >
                          {msg.text}
                        </div>
                        {msg.inserted_at && (
                          <span className="mt-0.5 px-1 text-[9px] text-neutral-400">
                            {new Date(msg.inserted_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={sendMessage}
                className="space-y-2 border-t border-neutral-200 p-4 dark:border-zinc-800"
              >
                {error && (
                  <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    disabled={status !== "online"}
                    placeholder={
                      status === "online"
                        ? `Reply to ${selectedRow.user_name}...`
                        : "Waiting for live connection..."
                    }
                    className="h-10 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={sending || status !== "online" || !input.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 text-xs font-bold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : status === "online" ? (
                      <Send className="h-3.5 w-3.5" />
                    ) : (
                      <MessageSquare className="h-3.5 w-3.5" />
                    )}
                    Send
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
