"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Socket, type Channel } from "phoenix";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Headphones,
  LifeBuoy,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { playChime, resolveSocketUrl, type ChatMessage } from "@/lib/realtime";
import { A2uiSurfaceRenderer, type A2uiMessage } from "@/components/ai/A2uiSurfaceRenderer";
import {
  getOrCreateGuestAiId,
  readGuestAiHistory,
  readGuestAiProfile,
  saveGuestAiProfile,
  saveGuestAiHistory,
  type GuestAiProfile,
} from "@/lib/guest-ai-storage";

interface QuickLink {
  label: string;
  href: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  a2ui?: A2uiMessage[];
  quickLinks?: QuickLink[];
}

interface LiveSupportSession {
  chat_token: string;
  user_id: string;
  user_name: string;
  email: string;
  agent_id: string;
  agent_name: string;
  topic: string;
  expires_at: string;
}

const SUGGESTIONS = [
  "What vehicles are available in Dar es Salaam?",
  "How do I pay an owner via M-Pesa or Cash?",
  "How does Hire a Professional Driver work?",
  "How do I verify my NIDA number on ROVANTA?",
];

export function RovantaAiWidget() {
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm ROVANTA AI. Ask me in English or Kiswahili about available vehicles, hiring a verified Pro Driver",
    },
  ]);
  const [lastUserPrompt, setLastUserPrompt] = useState<string>("");
  const [guestAiId, setGuestAiId] = useState<string | null>(null);
  const [guestHistoryReady, setGuestHistoryReady] = useState(false);
  const [guestHistoryAvailable, setGuestHistoryAvailable] = useState(true);
  const [guestProfile, setGuestProfile] = useState<GuestAiProfile>({
    name: null,
    email: null,
  });
  const [guestNameInput, setGuestNameInput] = useState("");
  const [guestEmailInput, setGuestEmailInput] = useState("");
  const [showGuestProfile, setShowGuestProfile] = useState(false);
  const [guestProfileStatus, setGuestProfileStatus] = useState<
    "saved" | "cleared" | "error" | ""
  >("");
  const [supportMode, setSupportMode] = useState(false);
  const [supportEmail, setSupportEmail] = useState("");
  const [liveSession, setLiveSession] = useState<LiveSupportSession | null>(null);
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [liveInput, setLiveInput] = useState("");
  const [liveStatus, setLiveStatus] = useState<"idle" | "connecting" | "online" | "offline">("idle");
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveStarting, setLiveStarting] = useState(false);
  const [liveSending, setLiveSending] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const liveScrollRef = useRef<HTMLDivElement | null>(null);
  const liveSocketRef = useRef<Socket | null>(null);
  const liveChannelRef = useRef<Channel | null>(null);
  const sendMessageRef = useRef<(text?: string) => Promise<void>>(async () => {});
  const guestHistoryEnabledRef = useRef(false);
  const skipGuestHistoryWriteRef = useRef(false);

  useEffect(() => {
    if (user) {
      guestHistoryEnabledRef.current = false;
      skipGuestHistoryWriteRef.current = true;
      setGuestHistoryReady(false);
      return;
    }

    const id = getOrCreateGuestAiId();
    setGuestAiId(id);
    guestHistoryEnabledRef.current = Boolean(id);
    skipGuestHistoryWriteRef.current = true;
    if (id) {
      const profile = readGuestAiProfile(id);
      setGuestProfile(profile);
      setGuestNameInput(profile.name || "");
      setGuestEmailInput(profile.email || "");
      setMessages((current) => {
        const history = readGuestAiHistory(id);
        return history.length ? history : current;
      });
    } else {
      setGuestHistoryAvailable(false);
    }
    setGuestHistoryReady(true);
  }, [user]);

  useEffect(() => {
    if (!guestHistoryReady) return;
    if (skipGuestHistoryWriteRef.current) {
      skipGuestHistoryWriteRef.current = false;
      return;
    }
    if (user || !guestHistoryEnabledRef.current || !guestAiId) return;
    setGuestHistoryAvailable(saveGuestAiHistory(guestAiId, messages));
  }, [guestAiId, guestHistoryReady, messages, user]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, busy]);

  useEffect(() => {
    if (open && liveScrollRef.current) {
      liveScrollRef.current.scrollTop = liveScrollRef.current.scrollHeight;
    }
  }, [liveMessages, open, liveStatus]);

  useEffect(() => {
    return () => {
      try {
        liveChannelRef.current?.leave();
      } catch {
        // ignore
      }
      try {
        liveSocketRef.current?.disconnect();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    const onOpenSupport = (event: Event) => {
      const detail =
        ((event as CustomEvent<{ email?: string; message?: string }>).detail || {});
      setOpen(true);
      setSupportMode(true);
      setLiveError(null);
      const email = (detail.email || "").trim();
      if (email) {
        setSupportEmail(email);
        setGuestEmailInput(email);
        if (guestAiId) {
          const saved = saveGuestAiProfile(guestAiId, { ...guestProfile, email });
          if (saved) setGuestProfile((prev) => ({ ...prev, email }));
        }
      }
      const prompt = (detail.message || "").trim();
      if (prompt) {
        window.setTimeout(() => {
          void sendMessageRef.current(prompt);
        }, 150);
      }
    };
    window.addEventListener("rovanta:open-support-ai", onOpenSupport as EventListener);
    return () =>
      window.removeEventListener("rovanta:open-support-ai", onOpenSupport as EventListener);
  }, [guestAiId, guestProfile]);

  const handleConsentDecision = async (granted: boolean) => {
    if (!token) return;
    try {
      await apiFetch(
        "/api/ai/consent",
        {
          method: "POST",
          body: JSON.stringify({ granted }),
        },
        token
      );
      if (granted) {
        await sendMessage(lastUserPrompt || "Please show my profile details now.");
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `c_${Date.now()}`,
            role: "assistant",
            content:
              "Understood. Your private account details remain restricted. I can still help you search vehicles, drivers, routes, and pricing anytime.",
          },
        ]);
      }
    } catch {
      // non-fatal
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    setLastUserPrompt(text);

    const userMsg: ChatMsg = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setBusy(true);

    try {
      const historyPayload = nextHistory
        .filter((m) => m.id !== "welcome")
        .slice(-8, -1)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await apiFetch<{
        reply: string;
        a2ui?: A2uiMessage[];
        quick_links?: QuickLink[];
      }>(
        "/api/ai/chat",
        {
          method: "POST",
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            guest_profile: !user ? guestProfile : undefined,
          }),
        },
        token || undefined
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: res.reply,
          a2ui: res.a2ui || [],
          quickLinks: res.quick_links || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? `Could not reach ROVANTA AI right now (${err.message}). Please try again in a moment.`
              : "Could not reach ROVANTA AI right now. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };
  sendMessageRef.current = sendMessage;

  const closeLiveSupport = () => {
    try {
      liveChannelRef.current?.leave();
    } catch {
      // ignore
    }
    try {
      liveSocketRef.current?.disconnect();
    } catch {
      // ignore
    }
    liveChannelRef.current = null;
    liveSocketRef.current = null;
    setLiveSession(null);
    setLiveMessages([]);
    setLiveInput("");
    setLiveStatus("idle");
    setLiveError(null);
    setLiveSending(false);
  };

  const closeWidget = () => {
    setOpen(false);
    if (liveSession || liveChannelRef.current || liveSocketRef.current) {
      closeLiveSupport();
    }
    setSupportMode(false);
    setSupportEmail("");
  };

  const startLiveSupport = async () => {
    const email = supportEmail.trim().toLowerCase();
    if (!email) {
      setLiveError("Enter the email address of the suspended account.");
      return;
    }
    if (liveStarting) return;
    setLiveStarting(true);
    setLiveError(null);
    try {
      const session = await apiFetch<LiveSupportSession>("/api/support/live-session", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      try {
        liveChannelRef.current?.leave();
      } catch {
        // ignore
      }
      try {
        liveSocketRef.current?.disconnect();
      } catch {
        // ignore
      }
      setLiveSession(session);
      setLiveMessages([]);
      setLiveInput("");
      setLiveStatus("connecting");
      const socket = new Socket(resolveSocketUrl(), {
        params: { token: session.chat_token },
        reconnectAfterMs: (tries: number) =>
          [1000, 2000, 5000, 10000][Math.min(Math.max(tries - 1, 0), 3)] || 10000,
      });
      liveSocketRef.current = socket;
      socket.connect();
      const channel = socket.channel(session.topic, {});
      liveChannelRef.current = channel;
      channel
        .join()
        .receive("ok", (resp: { messages?: ChatMessage[] }) => {
          if (liveChannelRef.current !== channel) return;
          setLiveMessages(Array.isArray(resp?.messages) ? resp.messages : []);
          setLiveStatus("online");
        })
        .receive("error", (reason: { reason?: string } | string) => {
          if (liveChannelRef.current !== channel) return;
          setLiveStatus("offline");
          setLiveError(
            typeof reason === "string"
              ? reason
              : reason?.reason || "Could not connect to live support.",
          );
        })
        .receive("timeout", () => {
          if (liveChannelRef.current !== channel) return;
          setLiveStatus("offline");
          setLiveError("Live support connection timed out. Please try again.");
        });
      channel.on("new_msg", (msg: ChatMessage) => {
        if (liveChannelRef.current !== channel) return;
        setLiveMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
        );
        if (msg.author_id !== session.user_id) playChime();
      });
    } catch (err) {
      setLiveStatus("offline");
      setLiveError(
        err instanceof Error ? err.message : "Could not start live support chat.",
      );
    } finally {
      setLiveStarting(false);
    }
  };

  const sendLiveMessage = (event?: React.FormEvent) => {
    event?.preventDefault();
    const text = liveInput.trim();
    const channel = liveChannelRef.current;
    if (!text || !channel || liveStatus !== "online" || liveSending) return;
    const cid = `sup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setLiveSending(true);
    setLiveError(null);
    setLiveInput("");
    channel
      .push("new_msg", { id: cid, text })
      .receive("ok", (saved: ChatMessage) => {
        if (saved?.id) {
          setLiveMessages((prev) =>
            prev.some((m) => m.id === saved.id) ? prev : [...prev, saved],
          );
        }
        setLiveSending(false);
      })
      .receive("error", (err: { reason?: string } | string) => {
        setLiveError(
          typeof err === "string" ? err : err?.reason || "Message could not be sent.",
        );
        setLiveInput(text);
        setLiveSending(false);
      })
      .receive("timeout", () => {
        setLiveError("Message timed out. Check your connection and try again.");
        setLiveInput(text);
        setLiveSending(false);
      });
  };

  const handleSaveGuestProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!guestAiId) return;
    const profile = {
      name: guestNameInput.trim() || null,
      email: guestEmailInput.trim() || null,
    };
    const saved = saveGuestAiProfile(guestAiId, profile);
    setGuestProfileStatus(
      saved ? (profile.name || profile.email ? "saved" : "cleared") : "error",
    );
    if (saved) setGuestProfile(profile);
  };

  const handleClearGuestProfile = () => {
    if (!guestAiId) return;
    const profile = { name: null, email: null };
    const saved = saveGuestAiProfile(guestAiId, profile);
    setGuestProfileStatus(saved ? "cleared" : "error");
    if (saved) {
      setGuestProfile(profile);
      setGuestNameInput("");
      setGuestEmailInput("");
    }
  };

  return (
    <>
      {/* Floating Launcher Button */}
      <div className="fixed bottom-5 right-5 z-40">
        <button
          type="button"
          onClick={() => (open ? closeWidget() : setOpen(true))}
          aria-label="Open ROVANTA AI Assistant"
          className="group flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#0A0A0A] via-[#222226] to-[#0A0A0A] px-4 text-xs font-semibold text-white shadow-xl shadow-black/25 ring-1 ring-white/15 transition-all hover:scale-[1.03] active:scale-[0.98] dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A] cursor-pointer"
        >
          {liveSession ? (
            <Headphones className="h-4 w-4 text-amber-400 dark:text-amber-600" />
          ) : (
            <Sparkles className="h-4 w-4 text-amber-400 dark:text-amber-600" />
          )}
          <span className="hidden sm:inline">
            {liveSession ? "ROVANTA Live Support" : supportMode ? "Support AI" : "ROVANTA AI"}
          </span>
        </button>
      </div>

      {/* Chat Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed bottom-20 right-4 z-50 flex h-[540px] max-h-[78vh] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-neutral-200 bg-[#0A0A0A] px-4 py-3 text-white dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10">
                  {liveSession ? (
                    <Headphones className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Bot className="h-4 w-4 text-amber-400" />
                  )}
                </span>
                <div>
                  <p className="font-display text-xs font-bold tracking-tight">
                    {liveSession
                      ? "ROVANTA Live Support"
                      : supportMode
                        ? "ROVANTA Support AI"
                        : "ROVANTA AI"}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    {liveSession
                      ? `${liveSession.agent_name} · ${
                          liveStatus === "online"
                            ? "Online"
                            : liveStatus === "connecting"
                              ? "Connecting..."
                              : "Offline"
                        }`
                      : supportMode
                        ? `Verification help${supportEmail ? ` · ${supportEmail}` : ""}`
                        : user
                          ? `Signed in as ${user.full_name}`
                          : "Live Tanzania Mobility Assistant"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {!user && !supportMode && !liveSession && (
                  <button
                    type="button"
                    onClick={() => setShowGuestProfile((visible) => !visible)}
                    aria-label="Remember me: edit saved guest details"
                    title="Remember me"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <UserRound className="h-4 w-4" />
                  </button>
                )}
                {!liveSession && (
                  <button
                    type="button"
                    onClick={() =>
                      setMessages([
                        {
                          id: "welcome",
                          role: "assistant",
                          content:
                            "Chat cleared. Ask me anything about ROVANTA vehicles, Pro Drivers, payments, or verification!",
                        },
                      ])
                    }
                    title="Clear conversation"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeWidget}
                  aria-label="Close ROVANTA AI"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!user && !supportMode && !liveSession && showGuestProfile && (
              <form
                onSubmit={handleSaveGuestProfile}
                className="space-y-2 border-b border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <p className="text-[10px] leading-relaxed text-neutral-600 dark:text-zinc-400">
                  Save your details on this browser so ROVANTA AI can recognize you next time.
                  They are shared with the AI when you chat.
                </p>
                <label className="block text-[10px] font-medium text-neutral-700 dark:text-zinc-300">
                  Name (optional)
                  <input
                    autoComplete="name"
                    maxLength={80}
                    value={guestNameInput}
                    onChange={(event) => {
                      setGuestNameInput(event.target.value);
                      setGuestProfileStatus("");
                    }}
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-[#111113] dark:text-white"
                  />
                </label>
                <label className="block text-[10px] font-medium text-neutral-700 dark:text-zinc-300">
                  Email (optional)
                  <input
                    autoComplete="email"
                    maxLength={254}
                    type="email"
                    value={guestEmailInput}
                    onChange={(event) => {
                      setGuestEmailInput(event.target.value);
                      setGuestProfileStatus("");
                    }}
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-[#111113] dark:text-white"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleClearGuestProfile}
                    className="text-[10px] text-neutral-500 hover:text-neutral-900 dark:text-zinc-400 dark:hover:text-white"
                  >
                    Clear saved details
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[10px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                  >
                    <Check className="h-3 w-3" />
                    Save details
                  </button>
                </div>
                {guestProfileStatus === "saved" && (
                  <p role="status" className="text-[10px] text-green-700 dark:text-green-400">
                    Details saved on this browser.
                  </p>
                )}
                {guestProfileStatus === "cleared" && (
                  <p role="status" className="text-[10px] text-green-700 dark:text-green-400">
                    Saved details cleared.
                  </p>
                )}
                {guestProfileStatus === "error" && (
                  <p role="alert" className="text-[10px] text-red-700 dark:text-red-400">
                    This browser could not save your details.
                  </p>
                )}
              </form>
            )}

            {supportMode && !liveSession && !user && (
              <div className="border-b border-amber-200/80 bg-amber-50/90 p-3 text-[11px] text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                <div className="flex items-start gap-2">
                  <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">Need a human agent for your suspended account?</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed opacity-85">
                      ROVANTA AI can explain the steps. Confirm your suspended account email to
                      start a real-time chat with customer support.
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    value={supportEmail}
                    onChange={(event) => {
                      setSupportEmail(event.target.value);
                      setLiveError(null);
                    }}
                    placeholder="Suspended account email"
                    className="min-w-0 flex-1 rounded-lg border border-amber-300/80 bg-white px-2.5 py-1.5 text-xs text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-amber-900/60 dark:bg-zinc-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void startLiveSupport()}
                    disabled={liveStarting || !supportEmail.trim()}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {liveStarting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Headphones className="h-3.5 w-3.5" />
                    )}
                    {liveStarting ? "Connecting..." : "Start Live Chat"}
                  </button>
                </div>
                {liveError && (
                  <p role="alert" className="mt-2 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                    {liveError}
                  </p>
                )}
              </div>
            )}

            {liveSession ? (
              <>
                <div
                  ref={liveScrollRef}
                  className="flex-1 space-y-3 overflow-y-auto bg-neutral-50/60 p-4 text-xs dark:bg-[#0e0e11]"
                >
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                    <Headphones className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      You are connected directly to {liveSession.agent_name} from ROVANTA customer
                      support. Ask them to unsuspend your verification window so you can request a
                      new OTP code.
                    </span>
                  </div>
                  {liveStatus !== "online" && (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[11px] text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                      {liveStatus === "connecting" ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Connecting you to customer support...
                        </>
                      ) : (
                        <>
                          <WifiOff className="h-3.5 w-3.5 text-rose-500" />
                          Live chat is offline.
                        </>
                      )}
                    </div>
                  )}
                  {liveMessages.map((msg) => {
                    const mine = msg.author_id === liveSession.user_id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                      >
                        {!mine && (
                          <span className="mb-0.5 px-1 text-[9px] font-semibold text-neutral-500 dark:text-zinc-400">
                            {msg.author_name || liveSession.agent_name}
                          </span>
                        )}
                        <div
                          className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                            mine
                              ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border border-neutral-200 bg-white text-[#0A0A0A] shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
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
                  })}
                  {liveMessages.length === 0 && liveStatus === "online" && (
                    <p className="py-6 text-center text-[11px] text-neutral-500 dark:text-zinc-400">
                      Say hello — a support agent will reply here in real time.
                    </p>
                  )}
                </div>
                <div className="border-t border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#111113]">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                        liveStatus === "online"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : liveStatus === "connecting"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {liveStatus === "online" ? (
                        <Wifi className="h-3 w-3" />
                      ) : (
                        <WifiOff className="h-3 w-3" />
                      )}
                      {liveStatus === "online"
                        ? "Live · agent connected"
                        : liveStatus === "connecting"
                          ? "Connecting to agent..."
                          : "Live chat offline"}
                    </span>
                    <button
                      type="button"
                      onClick={closeLiveSupport}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      Back to AI
                    </button>
                  </div>
                  {liveError && (
                    <p role="alert" className="mb-2 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                      {liveError}
                    </p>
                  )}
                  <form onSubmit={sendLiveMessage} className="flex items-center gap-2">
                    <input
                      value={liveInput}
                      onChange={(event) => setLiveInput(event.target.value)}
                      disabled={liveStatus !== "online"}
                      placeholder="Type your message to support..."
                      className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-base text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white sm:text-xs"
                    />
                    <button
                      type="submit"
                      disabled={liveSending || liveStatus !== "online" || !liveInput.trim()}
                      aria-label="Send live support message"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white transition-opacity hover:opacity-85 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      {liveSending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <>
                {/* Messages */}
                <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed ${m.role === "user"
                          ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "border border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                          }`}
                      >
                        {m.content}
                      </div>

                      {m.a2ui && m.a2ui.length > 0 && (
                        <A2uiSurfaceRenderer
                          messages={m.a2ui}
                          onActionPrompt={(prompt) => sendMessage(prompt)}
                          onConsentDecision={handleConsentDecision}
                          onNavigate={() => setOpen(false)}
                        />
                      )}

                      {m.quickLinks && m.quickLinks.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.quickLinks.map((lk) => (
                            <Link
                              key={lk.href}
                              href={lk.href}
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-semibold text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-white dark:hover:text-[#0A0A0A] transition-colors"
                            >
                              {lk.label}
                              <ArrowRight className="h-2.5 w-2.5" />
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}

                  {busy && (
                    <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  )}
                </div>

                {!user && guestHistoryReady && !supportMode && (
                  <p className="border-t border-neutral-100 px-3 pt-2 text-[10px] text-neutral-500 dark:border-zinc-800">
                    {guestHistoryAvailable
                      ? "Your guest conversation is saved on this browser."
                      : "This browser could not save your guest conversation. It may be lost when you leave."}
                  </p>
                )}

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="flex items-center gap-2 border-t border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#111113]"
                >
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      supportMode
                        ? "Ask support AI about your suspended account..."
                        : "Ask ROVANTA AI (EN / SW)..."
                    }
                    className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-base text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white sm:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || !input.trim()}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white transition-opacity hover:opacity-85 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
