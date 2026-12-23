"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Loader2,
  Send,
  Trash2,
  X,
} from "lucide-react";

/** Bespoke geometric MyRydeLink AI Assistant emblem (sleek mobility + neural pulse mark, no generic stars) */
function RovantaAiMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="2.5" y="4" width="23" height="17" rx="6" stroke="currentColor" strokeWidth="2.1" />
      <path d="M9.5 21L6.5 24.5V21" fill="currentColor" />
      <circle cx="10.2" cy="12.5" r="1.8" fill="currentColor" />
      <circle cx="17.8" cy="12.5" r="1.8" fill="currentColor" />
      <path d="M12 12.5H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14 2V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { A2uiSurfaceRenderer, type A2uiMessage } from "@/components/ai/A2uiSurfaceRenderer";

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

const SUGGESTIONS = [
  "What vehicles are available in Dar es Salaam?",
  "How do I pay an owner via M-Pesa or Cash?",
  "How does Hire a Professional Driver work?",
  "How do I verify my NIDA number on MyRydeLink?",
];

export function RovantaAiWidget() {
  const pathname = usePathname();
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm MyRydeLink AI. Ask me in English or Kiswahili about available vehicles, hiring a verified Pro Driver",
    },
  ]);
  const [lastUserPrompt, setLastUserPrompt] = useState<string>("");

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, busy]);

  // Keep auth page completely distraction-free
  if (pathname?.startsWith("/auth")) return null;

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
              ? `Could not reach MyRydeLink AI right now (${err.message}). Please try again in a moment.`
              : "Could not reach MyRydeLink AI right now. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Floating Launcher Button — Sleek MyRydeLink AI Emblem */}
      <div className="fixed bottom-5 right-5 z-40">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Open MyRydeLink AI Assistant"
          className="group relative flex h-12 items-center gap-2.5 rounded-full bg-[#0A0A0A] pl-3.5 pr-4 text-xs font-semibold text-white shadow-2xl shadow-black/30 ring-1 ring-white/15 transition-all hover:scale-[1.03] active:scale-[0.98] dark:bg-white dark:text-[#0A0A0A] dark:ring-black/10 cursor-pointer"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/12 dark:bg-black/10">
            <RovantaAiMark className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0A0A0A] dark:ring-white" />
          </span>
          <span className="hidden font-display tracking-tight sm:inline">MyRydeLink AI</span>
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
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/12 text-white">
                  <RovantaAiMark className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-xs font-bold tracking-tight">MyRydeLink AI</p>
                  <p className="text-[10px] text-zinc-400">
                    {user ? `Signed in as ${user.full_name}` : "Live Tanzania Mobility Assistant"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        id: "welcome",
                        role: "assistant",
                        content:
                          "Chat cleared. Ask me anything about MyRydeLink vehicles, Pro Drivers, payments, or verification!",
                      },
                    ])
                  }
                  title="Clear conversation"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close MyRydeLink AI"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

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
                placeholder="Ask MyRydeLink AI (EN / SW)..."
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
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
