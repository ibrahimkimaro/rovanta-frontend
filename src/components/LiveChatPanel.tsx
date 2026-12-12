"use client";

import React, { useEffect, useRef, useState } from "react";
import { Send, Circle, Shield } from "lucide-react";
import type { Channel, Socket } from "phoenix";
import { ConversationSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { createChatSocket, directTopic, PhoenixMessage } from "@/lib/phoenix";

interface LiveChatPanelProps {
  conversations: ConversationSummary[];
  suggestedPeers: ConversationSummary[];
  initialPeer?: ConversationSummary | null;
}

export function LiveChatPanel({
  conversations,
  suggestedPeers,
  initialPeer,
}: LiveChatPanelProps) {
  const { user, chatToken } = useAuth();
  const { t } = useI18n();

  const [activePeer, setActivePeer] = useState<ConversationSummary | null>(
    initialPeer || conversations[0] || suggestedPeers[0] || null
  );
  const [messages, setMessages] = useState<PhoenixMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"connecting" | "online" | "offline">("connecting");
  const [peerTyping, setPeerTyping] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const channelRef = useRef<Channel | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (initialPeer) setActivePeer(initialPeer);
  }, [initialPeer]);

  useEffect(() => {
    if (!activePeer && (conversations[0] || suggestedPeers[0])) {
      setActivePeer(conversations[0] || suggestedPeers[0]);
    }
  }, [activePeer, conversations, suggestedPeers]);

  useEffect(() => {
    if (!user || !chatToken || !activePeer || user.id === activePeer.peer_id) return;

    setStatus("connecting");
    setMessages([]);
    setPeerTyping(false);

    const socket = createChatSocket(chatToken);
    socketRef.current = socket;
    socket.onError(() => setStatus("offline"));
    socket.onClose(() => setStatus("offline"));

    const channel = socket.channel(directTopic(user.id, activePeer.peer_id), {});
    channelRef.current = channel;

    channel
      .join()
      .receive("ok", (resp: { messages?: PhoenixMessage[] }) => {
        setStatus("online");
        setMessages(Array.isArray(resp?.messages) ? resp.messages : []);
      })
      .receive("error", () => setStatus("offline"));

    channel.on("new_msg", (msg: PhoenixMessage) => {
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id || (m.seq && m.seq === msg.seq)) ? prev : [...prev, msg]
      );
    });

    channel.on("user_typing", (ev: { user_id?: string; is_typing?: boolean }) => {
      if (ev.user_id !== user.id) setPeerTyping(Boolean(ev.is_typing));
    });

    return () => {
      channel.leave();
      socket.disconnect();
      channelRef.current = null;
      socketRef.current = null;
    };
  }, [user, chatToken, activePeer]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, peerTyping]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !channelRef.current) return;
    const cid = `rvt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    channelRef.current
      .push("new_msg", { id: cid, text })
      .receive("ok", (saved: PhoenixMessage) => {
        setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      });
    setInput("");
    channelRef.current.push("typing", { is_typing: false });
  };

  return (
    <div className="grid h-[580px] grid-cols-1 overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113] md:grid-cols-12">
      {/* Threads */}
      <div className="overflow-y-auto border-b border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-[#09090B] md:col-span-4 md:border-b-0 md:border-r">
        {conversations.length > 0 && (
          <div className="mb-4">
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              {t.messages.conversations}
            </p>
            <div className="mt-1.5 space-y-1">
              {conversations.map((c) => (
                <button
                  key={c.peer_id}
                  onClick={() => setActivePeer(c)}
                  className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    activePeer?.peer_id === c.peer_id
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "hover:bg-neutral-200/60 dark:hover:bg-zinc-900"
                  }`}
                >
                  <p className="truncate text-xs font-semibold">{c.peer_name}</p>
                  {c.last_message && (
                    <p className="mt-0.5 truncate text-[11px] opacity-70">{c.last_message}</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {suggestedPeers.length > 0 && (
          <div>
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              {t.messages.verifiedHosts}
            </p>
            <div className="mt-1.5 space-y-1">
              {suggestedPeers.map((h) => (
                <button
                  key={h.peer_id}
                  onClick={() => setActivePeer(h)}
                  className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    activePeer?.peer_id === h.peer_id
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "hover:bg-neutral-200/60 dark:hover:bg-zinc-900"
                  }`}
                >
                  <p className="truncate text-xs font-semibold">{h.peer_name}</p>
                  <p className="text-[11px] opacity-65">{h.peer_city || "Tanzania"}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Thread */}
      <div className="flex flex-col md:col-span-8">
        {!activePeer ? (
          <div className="flex flex-1 items-center justify-center p-6 text-xs text-neutral-500">
            {t.messages.selectThread}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <div>
                <p className="text-sm font-semibold">{activePeer.peer_name}</p>
                <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <Circle
                    className={`h-2 w-2 fill-current ${
                      status === "online"
                        ? "text-emerald-500"
                        : status === "connecting"
                        ? "text-amber-500"
                        : "text-neutral-400"
                    }`}
                  />
                  <span>
                    {status === "online"
                      ? t.messages.online
                      : status === "connecting"
                      ? t.messages.connecting
                      : t.messages.offline}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-2.5 py-0.5 text-[10px] font-semibold text-neutral-500 dark:border-zinc-800">
                <Shield className="h-3 w-3" />
                Elixir Phoenix Live
              </span>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#FAFAFA] px-5 py-4 dark:bg-[#09090B]">
              {messages.length === 0 && (
                <p className="py-10 text-center text-xs text-neutral-400">
                  {t.messages.maskedNotice}
                </p>
              )}
              {messages.map((m) => {
                const mine = m.author_id === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                        mine
                          ? "rounded-br-sm bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "rounded-bl-sm border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                      }`}
                    >
                      <p>{m.text}</p>
                      <p className={`mt-1 text-[10px] opacity-60 ${mine ? "text-right" : ""}`}>
                        {m.timestamp
                          ? new Date(m.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </p>
                    </div>
                  </div>
                );
              })}
              {peerTyping && (
                <p className="text-xs italic text-neutral-400">
                  {activePeer.peer_name} {t.messages.typing}
                </p>
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-neutral-200 p-3 dark:border-zinc-800"
            >
              <input
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  channelRef.current?.push("typing", { is_typing: true });
                  if (typingTimer.current) clearTimeout(typingTimer.current);
                  typingTimer.current = setTimeout(
                    () => channelRef.current?.push("typing", { is_typing: false }),
                    1400
                  );
                }}
                disabled={status !== "online"}
                placeholder={t.messages.placeholder}
                className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm focus:border-[#0A0A0A] focus:outline-none disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
              />
              <button
                type="submit"
                disabled={status !== "online" || !input.trim()}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0A0A] text-white disabled:opacity-35 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
