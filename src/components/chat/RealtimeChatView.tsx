"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Car,
  Check,
  Copy,
  Download,
  FileText,
  Forward,
  Loader2,
  MessageSquare,
  Mic,
  MoreVertical,
  Paperclip,
  Pencil,
  Phone,
  PhoneMissed,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Shield,
  Smile,
  Square,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import type { Channel } from "phoenix";
import { apiFetch, ConversationSummary, getApiUrl, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { startCall } from "@/lib/calls";
import {
  ChatAttachment,
  ChatMessage,
  directTopic,
  getSharedSocket,
  onInboxNotice,
  resolveAttachmentKind,
  resolveAttachmentUrl,
  setActiveChatTopic,
  toPhoenixAttachment,
  useInbox,
} from "@/lib/realtime";
import { EmojiPicker } from "./EmojiPicker";

interface RealtimeChatViewProps {
  conversations: ConversationSummary[];
  suggestedPeers: ConversationSummary[];
  initialTopic?: string | null;
  initialPeer?: ConversationSummary | null;
}

type FilterTab = "all" | "direct" | "group" | "archived";

function outboxKey(topic: string): string {
  return `rovanta_outbox_${topic}`;
}

function pinsKey(topic: string): string {
  return `rovanta_pins_${topic}`;
}

function convPrefsKey(userId: string): string {
  return `rovanta_chat_prefs_${userId}`;
}

interface ConvPrefs {
  pinned: string[];
  archived: string[];
}

function loadConvPrefs(userId?: string): ConvPrefs {
  if (!userId || typeof window === "undefined") return { pinned: [], archived: [] };
  try {
    const raw = window.localStorage.getItem(convPrefsKey(userId));
    return raw ? (JSON.parse(raw) as ConvPrefs) : { pinned: [], archived: [] };
  } catch {
    return { pinned: [], archived: [] };
  }
}

function saveConvPrefs(userId: string, prefs: ConvPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(convPrefsKey(userId), JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function loadOutbox(topic: string): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(outboxKey(topic));
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveOutbox(topic: string, items: ChatMessage[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) window.localStorage.removeItem(outboxKey(topic));
    else window.localStorage.setItem(outboxKey(topic), JSON.stringify(items));
  } catch {
    // ignore
  }
}

function loadPins(topic: string): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(pinsKey(topic));
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function savePins(topic: string, items: ChatMessage[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) window.localStorage.removeItem(pinsKey(topic));
    else window.localStorage.setItem(pinsKey(topic), JSON.stringify(items));
  } catch {
    // ignore
  }
}

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg", "audio/mp4"];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

function parseCallLogText(text?: string | null): {
  kind: "completed" | "missed";
  media: "audio" | "video";
  meta: string;
} | null {
  if (!text) return null;
  const m = text.trim().match(/^\[\[CALL_LOG:(completed|missed):(audio|video):(.*)\]\]$/);
  if (!m) return null;
  return {
    kind: m[1] as "completed" | "missed",
    media: m[2] as "audio" | "video",
    meta: (m[3] || "").trim(),
  };
}

function formatPreviewText(text?: string | null): string {
  const callLog = parseCallLogText(text);
  if (!callLog) return text || "";
  if (callLog.kind === "completed") {
    return `${callLog.media === "video" ? "Video call" : "Voice call"} · ${callLog.meta}`;
  }
  return `Missed ${callLog.media === "video" ? "video" : "voice"} call`;
}

function formatChatTime(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function RealtimeChatView({
  conversations: propConversations,
  suggestedPeers,
  initialTopic,
  initialPeer,
}: RealtimeChatViewProps) {
  const { user, token, chatToken } = useAuth();
  const { t } = useI18n();
  const { formatPrice } = useCurrency();
  const inbox = useInbox();

  const [localList, setLocalList] = useState<ConversationSummary[]>(propConversations);
  const [prefs, setPrefs] = useState<ConvPrefs>({ pinned: [], archived: [] });
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [peerQuery, setPeerQuery] = useState("");
  const [activePeer, setActivePeer] = useState<ConversationSummary | null>(initialPeer || null);
  // Mobile view switch: false = contact list, true = full-screen thread
  const [showMobileChat, setShowMobileChat] = useState<boolean>(Boolean(initialPeer || initialTopic));

  // Action menus
  const [listMenuTopic, setListMenuTopic] = useState<string | null>(null);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);

  // Search Members (New DM) modal
  const [showNewDmModal, setShowNewDmModal] = useState(false);
  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<ConversationSummary[]>([]);
  const [searchingMembers, setSearchingMembers] = useState(false);

  // Create Group modal
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupTopicDesc, setGroupTopicDesc] = useState("");
  const [groupMemberQuery, setGroupMemberQuery] = useState("");
  const [groupSearchResults, setGroupSearchResults] = useState<ConversationSummary[]>([]);
  const [groupPicks, setGroupPicks] = useState<ConversationSummary[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupErr, setGroupErr] = useState<string | null>(null);

  // Active thread state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [outbox, setOutbox] = useState<ChatMessage[]>([]);
  const [pins, setPins] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [msgMenuMsg, setMsgMenuMsg] = useState<ChatMessage | null>(null);
  const [forwardMsg, setForwardMsg] = useState<ChatMessage | null>(null);
  const [forwardSearch, setForwardSearch] = useState("");
  const [forwardingTopic, setForwardingTopic] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [showComposerEmoji, setShowComposerEmoji] = useState(false);
  const [reactingToId, setReactingToId] = useState<string | null>(null);
  const [status, setStatus] = useState<"connecting" | "online" | "offline">("connecting");
  const [peerTyping, setPeerTyping] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [previewImage, setPreviewImage] = useState<{ url: string; filename: string } | null>(null);

  const chatTokenRef = useRef(chatToken);
  chatTokenRef.current = chatToken;
  const userId = user?.id || null;
  const hasChatToken = Boolean(chatToken);

  const channelRef = useRef<Channel | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setLocalList((prev) => {
      const map = new Map<string, ConversationSummary>();
      for (const c of propConversations) map.set(c.topic || c.peer_id, c);
      for (const existing of prev) {
        const key = existing.topic || existing.peer_id;
        if (!map.has(key)) map.set(key, existing);
      }
      return Array.from(map.values());
    });
  }, [propConversations]);

  useEffect(() => {
    if (user?.id) setPrefs(loadConvPrefs(user.id));
  }, [user?.id]);

  // Dismiss desktop 3-dots popover menu on outside click or Escape key
  useEffect(() => {
    if (!msgMenuMsg) return;
    const onDocClick = () => setMsgMenuMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMsgMenuMsg(null);
    };
    window.addEventListener("click", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [msgMenuMsg]);

  const topicOfPeer = useCallback(
    (c: ConversationSummary) => {
      if (c.topic) return c.topic;
      if (c.kind === "group" || c.peer_role === "group") return `room:${c.peer_username}`;
      return user ? directTopic(user.id, c.peer_id) : c.peer_id;
    },
    [user]
  );

  // Fetch fresh conversations from backend and merge into localList (enriches avatar/role for new senders)
  const refreshConversations = useCallback(() => {
    if (!token) return;
    apiFetch<{ conversations: ConversationSummary[] }>("/api/chat/conversations", {}, token)
      .then((res) => {
        const fresh = res?.conversations || [];
        if (fresh.length === 0) return;
        setLocalList((prev) => {
          const map = new Map<string, ConversationSummary>();
          for (const c of fresh) map.set(topicOfPeer(c), c);
          for (const existing of prev) {
            const key = topicOfPeer(existing);
            if (!map.has(key)) {
              map.set(key, existing);
            } else {
              const serverItem = map.get(key)!;
              const existingTs = existing.last_at ? new Date(existing.last_at).getTime() : 0;
              const serverTs = serverItem.last_at ? new Date(serverItem.last_at).getTime() : 0;
              if (existingTs > serverTs) {
                map.set(key, {
                  ...serverItem,
                  last_message: existing.last_message,
                  last_at: existing.last_at,
                });
              }
            }
          }
          return Array.from(map.values()).sort((a, b) => {
            const ta = a.last_at ? new Date(a.last_at).getTime() : 0;
            const tb = b.last_at ? new Date(b.last_at).getTime() : 0;
            return tb - ta;
          });
        });
      })
      .catch(() => {});
  }, [token, topicOfPeer]);

  // Refresh conversations silently when Messages view mounts (catches DMs received while on another tab)
  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  const knownTopicsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    knownTopicsRef.current = new Set(localList.map((c) => topicOfPeer(c)));
  }, [localList, topicOfPeer]);

  // Real-time inbox listener: when someone NOT in your list messages you, appear immediately without refresh
  useEffect(() => {
    return onInboxNotice((msg) => {
      if (!msg.topic) return;
      const preview = msg.text?.trim() || (msg.attachment ? `Sent ${msg.attachment.filename}` : "New message");
      const timestamp = msg.inserted_at || new Date().toISOString();
      const isGroup = Boolean(msg.is_group || msg.topic.startsWith("room:"));
      const wasNew = !knownTopicsRef.current.has(msg.topic);
      knownTopicsRef.current.add(msg.topic);

      setLocalList((prev) => {
        const idx = prev.findIndex((c) => topicOfPeer(c) === msg.topic);
        if (idx >= 0) {
          const updated: ConversationSummary = {
            ...prev[idx],
            last_message: isGroup ? `${msg.author_name}: ${preview}` : preview,
            last_at: timestamp,
          };
          const rest = prev.filter((_, i) => i !== idx);
          return [updated, ...rest];
        }
        const slug = msg.topic.replace(/^room:/, "");
        const newEntry: ConversationSummary = isGroup
          ? {
              topic: msg.topic,
              peer_id: msg.topic,
              peer_name: msg.group_name || slug,
              peer_username: slug,
              peer_role: "group",
              kind: "group",
              last_message: `${msg.author_name}: ${preview}`,
              last_at: timestamp,
            }
          : {
              topic: msg.topic,
              peer_id: msg.author_id,
              peer_name: msg.author_name || msg.author_username || "Member",
              peer_username: msg.author_username || "",
              peer_role: "member",
              kind: "direct",
              last_message: preview,
              last_at: timestamp,
            };
        return [newEntry, ...prev];
      });

      // Enrich brand-new room with full profile (avatar, role, etc.) in background
      if (wasNew) {
        refreshConversations();
      }
    });
  }, [topicOfPeer, refreshConversations]);

  // Sync initialPeer or initialTopic
  useEffect(() => {
    if (initialPeer) {
      setActivePeer(initialPeer);
      setShowMobileChat(true);
    } else if (initialTopic) {
      const match = [...localList, ...suggestedPeers].find((p) => topicOfPeer(p) === initialTopic);
      if (match) {
        setActivePeer(match);
        setShowMobileChat(true);
      }
    }
  }, [initialPeer, initialTopic, localList, suggestedPeers, topicOfPeer]);

  // On desktop, auto-select first active conversation if one exists (never inject un-messaged suggested peers)
  useEffect(() => {
    if (!activePeer && typeof window !== "undefined" && window.innerWidth >= 768) {
      const first = localList[0] || null;
      if (first) setActivePeer(first);
    }
  }, [activePeer, localList]);

  // Search members for New DM modal
  useEffect(() => {
    if (!showNewDmModal || !token) return;
    let alive = true;
    setSearchingMembers(true);
    const id = setTimeout(() => {
      apiFetch<{ members: ConversationSummary[] }>(
        `/api/chat/members?q=${encodeURIComponent(memberQuery)}`,
        {},
        token
      )
        .then((res) => {
          if (alive) setMemberResults(res.members || []);
        })
        .catch(() => {})
        .finally(() => {
          if (alive) setSearchingMembers(false);
        });
    }, 200);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [showNewDmModal, memberQuery, token]);

  // Search members for Create Group modal
  useEffect(() => {
    if (!showNewGroupModal || !token) return;
    let alive = true;
    const id = setTimeout(() => {
      apiFetch<{ members: ConversationSummary[] }>(
        `/api/chat/members?q=${encodeURIComponent(groupMemberQuery)}`,
        {},
        token
      )
        .then((res) => {
          if (alive) setGroupSearchResults(res.members || []);
        })
        .catch(() => {});
    }, 200);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [showNewGroupModal, groupMemberQuery, token]);

  const activeTopic = useMemo(() => {
    if (!activePeer) return null;
    return topicOfPeer(activePeer);
  }, [activePeer, topicOfPeer]);

  const sendOverChannel = useCallback((ch: Channel, msg: ChatMessage, topic: string) => {
    const phoenixAtt = toPhoenixAttachment(msg.attachment);
    ch.push("new_msg", {
      id: msg.id,
      text: msg.text ?? "",
      reply_to: msg.reply_to || undefined,
      attachment: phoenixAtt,
    })
      .receive("ok", (saved: ChatMessage) => {
        setChatError(null);
        setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
        setOutbox((prev) => {
          const next = prev.filter((o) => o.id !== msg.id);
          saveOutbox(topic, next);
          return next;
        });
        // Ensure this conversation appears at the top of the real chat list once a message is sent
        const preview = saved.text?.trim() || (saved.attachment ? `Sent ${saved.attachment.filename}` : "Attachment");
        setLocalList((prev) => {
          const exists = prev.some((c) => topicOfPeer(c) === topic);
          if (exists) {
            return prev.map((c) =>
              topicOfPeer(c) === topic
                ? { ...c, last_message: preview, last_at: saved.inserted_at || new Date().toISOString() }
                : c
            );
          }
          if (activePeer && topicOfPeer(activePeer) === topic) {
            return [{ ...activePeer, last_message: preview, last_at: saved.inserted_at || new Date().toISOString() }, ...prev];
          }
          return prev;
        });
      })
      .receive("error", (err?: { reason?: string }) => {
        setChatError(err?.reason || "Could not send message. Please try again.");
        setOutbox((prev) => {
          const next = prev.map((o) => (o.id === msg.id ? { ...o, pending: false, failed: true } : o));
          saveOutbox(topic, next);
          return next;
        });
      })
      .receive("timeout", () => {
        setChatError("Send timed out — check your connection and tap Retry.");
        setOutbox((prev) => {
          const next = prev.map((o) => (o.id === msg.id ? { ...o, pending: false, failed: true } : o));
          saveOutbox(topic, next);
          return next;
        });
      });
  }, []);

  const removeOutboxItem = useCallback((msgId: string, topic: string) => {
    setOutbox((prev) => {
      const next = prev.filter((o) => o.id !== msgId);
      saveOutbox(topic, next);
      return next;
    });
  }, []);

  useEffect(() => {
    const activeChatTok = chatTokenRef.current;
    if (!userId || !hasChatToken || !activeChatTok || !activeTopic) {
      setActiveChatTopic(null);
      return;
    }

    setActiveChatTopic(activeTopic);
    setStatus("connecting");
    setMessages([]);
    setPeerTyping(null);
    setShowHeaderMenu(false);
    const savedOutbox = loadOutbox(activeTopic);
    setOutbox(savedOutbox);
    setPins(loadPins(activeTopic));

    const socket = getSharedSocket(activeChatTok);
    if (!socket) return;

    const channel = socket.channel(activeTopic, {});
    channelRef.current = channel;

    channel
      .join()
      .receive("ok", (resp: { messages?: ChatMessage[] }) => {
        setStatus("online");
        const initial = Array.isArray(resp?.messages) ? resp.messages : [];
        setMessages(initial);
        const lastSeq = initial[initial.length - 1]?.seq;
        if (lastSeq && activeTopic.startsWith("direct:")) {
          channel.push("read_receipt", { up_to: lastSeq });
        }
        savedOutbox.forEach((queued) => sendOverChannel(channel, queued, activeTopic));
      })
      .receive("error", () => setStatus("offline"));

    channel.on("new_msg", (msg: ChatMessage) => {
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id || (m.seq && m.seq === msg.seq)) ? prev : [...prev, msg]
      );
      const preview = msg.text?.trim() || (msg.attachment ? `Sent ${msg.attachment.filename}` : "New message");
      const ts = msg.inserted_at || new Date().toISOString();
      setLocalList((prev) => {
        const idx = prev.findIndex((c) => topicOfPeer(c) === activeTopic);
        if (idx >= 0) {
          const updated = { ...prev[idx], last_message: preview, last_at: ts };
          return [updated, ...prev.filter((_, i) => i !== idx)];
        }
        if (activePeer && topicOfPeer(activePeer) === activeTopic) {
          return [{ ...activePeer, last_message: preview, last_at: ts }, ...prev];
        }
        return prev;
      });
      if (msg.seq && msg.author_id !== userId && activeTopic.startsWith("direct:")) {
        channel.push("read_receipt", { up_to: msg.seq });
      }
    });

    channel.on("user_typing", (ev: { user_id?: string; activity?: string; is_typing?: boolean }) => {
      if (ev.user_id !== userId) {
        setPeerTyping(ev.is_typing ? ev.activity || "typing" : null);
      }
    });

    channel.on("msg_reaction", (ev: { message_id: string; emoji: string; user_id: string }) => {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== ev.message_id) return m;
          const reactions = { ...(m.reactions || {}) };
          const list = new Set(reactions[ev.emoji] || []);
          if (list.has(ev.user_id)) list.delete(ev.user_id);
          else list.add(ev.user_id);
          reactions[ev.emoji] = Array.from(list);
          return { ...m, reactions };
        })
      );
    });

    channel.on("msg_edited", (ev: { id?: string; seq?: number; text?: string; edited_at?: string }) => {
      setMessages((prev) =>
        prev.map((m) =>
          (ev.seq && m.seq === ev.seq) || (ev.id && (m.id === ev.id || String(m.seq) === String(ev.id)))
            ? { ...m, text: ev.text ?? m.text, edited_at: ev.edited_at || new Date().toISOString() }
            : m
        )
      );
    });

    channel.on("msg_deleted", (ev: { id?: string; seq?: number; deleted_at?: string }) => {
      setMessages((prev) =>
        prev.map((m) =>
          (ev.seq && m.seq === ev.seq) || (ev.id && (m.id === ev.id || String(m.seq) === String(ev.id)))
            ? { ...m, text: "", attachment: null, deleted_at: ev.deleted_at || new Date().toISOString() }
            : m
        )
      );
    });

    return () => {
      setActiveChatTopic(null);
      channel.leave();
      channelRef.current = null;
    };
  }, [userId, hasChatToken, activeTopic, sendOverChannel]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, outbox, peerTyping]);

  const selectConversation = (c: ConversationSummary) => {
    setLocalList((prev) => {
      const tKey = topicOfPeer(c);
      if (prev.some((item) => topicOfPeer(item) === tKey)) return prev;
      return [c, ...prev];
    });
    setActivePeer(c);
    setShowMobileChat(true);
    setListMenuTopic(null);
  };

  const togglePinConv = (topic: string) => {
    if (!user) return;
    setPrefs((prev) => {
      const has = prev.pinned.includes(topic);
      const next: ConvPrefs = {
        ...prev,
        pinned: has ? prev.pinned.filter((x) => x !== topic) : [topic, ...prev.pinned],
      };
      saveConvPrefs(user.id, next);
      return next;
    });
    setListMenuTopic(null);
    setShowHeaderMenu(false);
  };

  const toggleArchiveConv = (topic: string) => {
    if (!user) return;
    setPrefs((prev) => {
      const has = prev.archived.includes(topic);
      const next: ConvPrefs = {
        ...prev,
        archived: has ? prev.archived.filter((x) => x !== topic) : [topic, ...prev.archived],
      };
      saveConvPrefs(user.id, next);
      return next;
    });
    setListMenuTopic(null);
    setShowHeaderMenu(false);
  };

  const handleDeleteChat = async (c: ConversationSummary) => {
    const topic = topicOfPeer(c);
    const label = c.kind === "group" || c.peer_role === "group" ? `Leave & remove group "${c.peer_name}"?` : `Delete chat history with "${c.peer_name}"?`;
    if (!token || !window.confirm(label)) return;
    try {
      await apiFetch(`/api/chat/conversations?topic=${encodeURIComponent(topic)}`, { method: "DELETE" }, token);
      saveOutbox(topic, []);
      savePins(topic, []);
      setLocalList((prev) => prev.filter((item) => topicOfPeer(item) !== topic));
      if (activeTopic === topic) {
        setMessages([]);
        setOutbox([]);
        setActivePeer(null);
        setShowMobileChat(false);
      }
    } catch {
      // ignore
    } finally {
      setListMenuTopic(null);
      setShowHeaderMenu(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || groupName.trim().length < 2) return;
    setCreatingGroup(true);
    setGroupErr(null);
    try {
      const created = await apiFetch<ConversationSummary>(
        "/api/chat/groups",
        {
          method: "POST",
          body: JSON.stringify({
            name: groupName.trim(),
            topic: groupTopicDesc.trim(),
            member_ids: groupPicks.map((m) => m.peer_id),
          }),
        },
        token
      );
      setLocalList((prev) => [created, ...prev]);
      setActivePeer(created);
      setShowMobileChat(true);
      setShowNewGroupModal(false);
      setGroupName("");
      setGroupTopicDesc("");
      setGroupPicks([]);
    } catch (err) {
      setGroupErr(err instanceof Error ? err.message : "Could not create group");
    } finally {
      setCreatingGroup(false);
    }
  };

  const queueAndSend = (text: string, attachment?: ChatAttachment | null) => {
    if (!user || !activeTopic) return;
    const cid = `rvt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic: ChatMessage = {
      id: cid,
      topic: activeTopic,
      author_id: user.id,
      author_name: user.business_name || user.full_name,
      author_username: user.username,
      text,
      inserted_at: new Date().toISOString(),
      reply_to: replyTo
        ? { id: replyTo.id, text: replyTo.text, author_name: replyTo.author_name, author_id: replyTo.author_id }
        : null,
      attachment: attachment || null,
      pending: true,
    };

    setOutbox((prev) => {
      const next = [...prev, optimistic];
      saveOutbox(activeTopic, next);
      return next;
    });
    setReplyTo(null);

    if (channelRef.current && status === "online") {
      sendOverChannel(channelRef.current, optimistic, activeTopic);
    } else {
      setOutbox((prev) => {
        const next = prev.map((o) => (o.id === cid ? { ...o, pending: false, failed: true } : o));
        saveOutbox(activeTopic, next);
        return next;
      });
    }
  };

  const flashToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => setActionToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const startReply = (m: ChatMessage) => {
    setEditingMsg(null);
    setReplyTo(m);
    setMsgMenuMsg(null);
    window.setTimeout(() => composerInputRef.current?.focus(), 40);
  };

  const startEdit = (m: ChatMessage) => {
    if (!m.text || m.deleted_at) return;
    setReplyTo(null);
    setEditingMsg(m);
    setInput(m.text);
    setMsgMenuMsg(null);
    window.setTimeout(() => composerInputRef.current?.focus(), 40);
  };

  const handleCopyMessage = async (m: ChatMessage) => {
    const text = formatPreviewText(m.text) || m.attachment?.filename || "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      flashToast("Copied to clipboard");
    } catch {
      flashToast("Could not copy");
    } finally {
      setMsgMenuMsg(null);
    }
  };

  const handleDeleteMessage = (m: ChatMessage) => {
    setMsgMenuMsg(null);
    const targetId = m.seq ?? m.id;
    if (!channelRef.current || !targetId) return;
    if (!window.confirm("Delete this message for everyone?")) return;
    channelRef.current
      .push("delete_msg", { id: targetId })
      .receive("ok", () => {
        setMessages((prev) =>
          prev.map((item) =>
            item.id === m.id ? { ...item, text: "", attachment: null, deleted_at: new Date().toISOString() } : item
          )
        );
        flashToast("Message deleted");
      })
      .receive("error", (err: { reason?: string }) => {
        setChatError(err?.reason || "Could not delete message");
      });
  };

  const handleForwardTo = (target: ConversationSummary) => {
    if (!forwardMsg || !user) return;
    const targetTopic = topicOfPeer(target);
    const activeChatTok = chatTokenRef.current;
    if (!activeChatTok) return;
    const socket = getSharedSocket(activeChatTok);
    if (!socket) return;

    setForwardingTopic(targetTopic);
    const cid = `fwd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const payload: Record<string, unknown> = {
      id: cid,
      text: forwardMsg.text || (forwardMsg.attachment ? `Forwarded: ${forwardMsg.attachment.filename}` : ""),
    };
    if (forwardMsg.attachment) {
      const phxAtt = toPhoenixAttachment(forwardMsg.attachment);
      if (phxAtt) payload.attachment = phxAtt;
    }

    if (targetTopic === activeTopic && channelRef.current) {
      channelRef.current
        .push("new_msg", payload)
        .receive("ok", () => {
          setForwardingTopic(null);
          setForwardMsg(null);
          setForwardSearch("");
          flashToast(`Forwarded to ${target.peer_name}`);
        })
        .receive("error", () => {
          setForwardingTopic(null);
          setChatError("Could not forward message");
        });
      return;
    }

    const tempCh = socket.channel(targetTopic, {});
    tempCh
      .join()
      .receive("ok", () => {
        tempCh
          .push("new_msg", payload)
          .receive("ok", () => {
            tempCh.leave();
            setForwardingTopic(null);
            setForwardMsg(null);
            setForwardSearch("");
            flashToast(`Forwarded to ${target.peer_name}`);
          })
          .receive("error", () => {
            tempCh.leave();
            setForwardingTopic(null);
            setChatError("Could not forward message");
          });
      })
      .receive("error", () => {
        tempCh.leave();
        setForwardingTopic(null);
        setChatError("Could not connect to target chat");
      });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    if (editingMsg && channelRef.current) {
      const targetId = editingMsg.seq ?? editingMsg.id;
      channelRef.current
        .push("edit_msg", { id: targetId, text })
        .receive("ok", () => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === editingMsg.id ? { ...m, text, edited_at: new Date().toISOString() } : m
            )
          );
          setEditingMsg(null);
          setInput("");
          flashToast("Message updated");
        })
        .receive("error", (err: { reason?: string }) => {
          setChatError(err?.reason || "Could not edit message");
        });
      return;
    }

    queueAndSend(text);
    setInput("");
    setShowComposerEmoji(false);
    channelRef.current?.push("typing", { is_typing: false });
  };

  const uploadChatFile = async (file: File | Blob, filename: string, mime?: string) => {
    if (!token || !activeTopic) return;
    setUploading(true);
    setChatError(null);
    channelRef.current?.push("typing", { is_typing: true, activity: "uploading" });
    try {
      const form = new FormData();
      form.append("file", file, filename);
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
      const att: ChatAttachment = {
        ...uploaded,
        name: uploaded.name,
        filename: uploaded.filename || filename,
        content_type: uploaded.content_type || uploaded.mime || mime,
        mime: uploaded.mime || uploaded.content_type || mime,
        url: resolveAttachmentUrl(uploaded, getApiUrl()),
        size: uploaded.size,
        kind: resolveAttachmentKind(uploaded),
      };
      queueAndSend(input.trim(), att);
      setInput("");
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Could not upload media file");
    } finally {
      setUploading(false);
      channelRef.current?.push("typing", { is_typing: false });
    }
  };

  const startVoiceNote = async () => {
    if (recording || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickRecorderMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordChunksRef.current.length > 0) {
          const finalMime = recorder.mimeType || mimeType || "audio/webm";
          const ext = finalMime.includes("ogg") ? "ogg" : finalMime.includes("mp4") ? "m4a" : "webm";
          const blob = new Blob(recordChunksRef.current, { type: finalMime });
          uploadChatFile(blob, `voice-note-${Date.now()}.${ext}`, finalMime);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSec(0);
      recordTimerRef.current = setInterval(() => setRecordSec((s) => s + 1), 1000);
    } catch {
      setRecording(false);
    }
  };

  const stopVoiceNote = (discard = false) => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (discard) recordChunksRef.current = [];
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    setRecording(false);
    setRecordSec(0);
  };

  const toggleReaction = (msgId: string, emoji: string) => {
    if (!user || !channelRef.current) return;
    channelRef.current.push("reaction", { message_id: msgId, emoji });
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const reactions = { ...(m.reactions || {}) };
        const list = new Set(reactions[emoji] || []);
        if (list.has(user.id)) list.delete(user.id);
        else list.add(user.id);
        reactions[emoji] = Array.from(list);
        return { ...m, reactions };
      })
    );
    setReactingToId(null);
  };

  const togglePinMsg = (msg: ChatMessage) => {
    if (!activeTopic) return;
    setPins((prev) => {
      const exists = prev.some((p) => p.id === msg.id);
      const next = exists ? prev.filter((p) => p.id !== msg.id) : [msg, ...prev];
      savePins(activeTopic, next);
      return next;
    });
  };

  // Filtered & sorted sidebar contacts
  const visibleConversations = useMemo(() => {
    const q = peerQuery.trim().toLowerCase();
    return localList
      .filter((c) => {
        const topic = topicOfPeer(c);
        const isArch = prefs.archived.includes(topic);
        const isGroup = c.kind === "group" || c.peer_role === "group" || topic.startsWith("room:");
        if (activeTab === "archived" && !isArch) return false;
        if (activeTab !== "archived" && isArch) return false;
        if (activeTab === "direct" && isGroup) return false;
        if (activeTab === "group" && !isGroup) return false;
        if (q) {
          const hay = `${c.peer_name} ${c.peer_username} ${c.vehicle_title || ""} ${c.booking_ref || ""} ${c.peer_city || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ta = topicOfPeer(a);
        const tb = topicOfPeer(b);
        const pinDiff = Number(prefs.pinned.includes(tb)) - Number(prefs.pinned.includes(ta));
        if (pinDiff !== 0) return pinDiff;
        const bookDiff = Number(Boolean(b.booking_ref)) - Number(Boolean(a.booking_ref));
        if (bookDiff !== 0) return bookDiff;
        return (b.last_at || "").localeCompare(a.last_at || "");
      });
  }, [localList, prefs, activeTab, peerQuery, topicOfPeer]);

  const combinedMessages = [...messages, ...outbox];
  const isActiveGroup = Boolean(
    activePeer && (activePeer.kind === "group" || activePeer.peer_role === "group" || activeTopic?.startsWith("room:"))
  );
  const isPeerOnline = activePeer && !isActiveGroup ? inbox.onlineIds.includes(activePeer.peer_id) : false;

  return (
    <>
      <div className="rv-surface flex h-[calc(100dvh-96px)] min-h-[480px] w-full overflow-hidden rounded-2xl border shadow-sm sm:h-[calc(100vh-140px)] sm:rounded-3xl">
        {/* ======================================================
            LEFT PANE: Conversation Sidebar
            ====================================================== */}
        <div
          className={`w-full shrink-0 flex-col border-r border-neutral-200 dark:border-zinc-800 md:w-80 lg:w-96 ${
            showMobileChat ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Sidebar Top Profile + New DM + Create Group */}
          <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50/70 px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                {resolveMediaUrl(user?.avatar_url) ? (
                  <img
                    src={resolveMediaUrl(user?.avatar_url)!}
                    alt={user?.full_name || "You"}
                    className="h-10 w-10 rounded-full object-cover border border-neutral-200 dark:border-zinc-700"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                    {(user?.business_name || user?.full_name || "R").charAt(0).toUpperCase()}
                  </span>
                )}
                <span
                  className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white dark:border-zinc-950 ${
                    inbox.connected ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold leading-tight">
                  {user?.business_name || user?.full_name || "Messages"}
                </h2>
                <p className="mt-0.5 text-[11px] font-medium text-neutral-500">
                  {inbox.connected ? "Online · Real-time" : "Connecting…"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowNewDmModal(true)}
                title="Search users & start new chat"
                aria-label="New Direct Message"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowNewGroupModal(true)}
                title="Create group chat"
                aria-label="Create Group Chat"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <Users className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Search & Filter Pills */}
          <div className="border-b border-neutral-200/80 p-3 dark:border-zinc-800">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={peerQuery}
                onChange={(e) => setPeerQuery(e.target.value)}
                placeholder="Search chats, bookings, groups..."
                className="h-9 w-full rounded-xl bg-neutral-100 pl-9 pr-3 text-xs outline-none focus:ring-1 focus:ring-[#0A0A0A] dark:bg-zinc-900 dark:focus:ring-white"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All Chats" },
                  { id: "direct", label: "Direct" },
                  { id: "group", label: "Groups" },
                  { id: "archived", label: "Archived" },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActiveTab(pill.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    activeTab === pill.id
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "bg-neutral-100 text-neutral-500 hover:text-[#0A0A0A] dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 divide-y divide-neutral-100 overflow-y-auto dark:divide-zinc-800/70">
            {visibleConversations.length === 0 ? (
              <div className="p-8 text-center">
                <MessageSquare className="mx-auto h-8 w-8 opacity-25" />
                <p className="mt-2 text-xs font-bold">
                  {activeTab === "archived"
                    ? "No archived chats"
                    : activeTab === "group"
                    ? "No group chats yet"
                    : "No matching conversations"}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Search verified members or create a group for fleet &amp; trip coordination.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewDmModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Find User
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewGroupModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" /> New Group
                  </button>
                </div>
              </div>
            ) : (
              visibleConversations.map((c) => {
                const topic = topicOfPeer(c);
                const isSelected = activeTopic === topic;
                const isGroup = c.kind === "group" || c.peer_role === "group" || topic.startsWith("room:");
                const isPinned = prefs.pinned.includes(topic);
                const isArchived = prefs.archived.includes(topic);
                const unread = inbox.unread[topic] || 0;
                const online = !isGroup && inbox.onlineIds.includes(c.peer_id);
                const typing = inbox.typingByTopic[topic];

                return (
                  <div key={topic} className="relative">
                    <button
                      type="button"
                      onClick={() => selectConversation(c)}
                      className={`flex w-full items-start gap-3 p-3.5 pr-11 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "border-l-4 border-[#0A0A0A] bg-neutral-100/90 dark:border-white dark:bg-zinc-900"
                          : "hover:bg-neutral-50 dark:hover:bg-zinc-900/50"
                      }`}
                    >
                      <div className="relative shrink-0">
                        {isGroup ? (
                          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-100 text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-800 dark:text-white">
                            <Users className="h-5 w-5" />
                          </div>
                        ) : resolveMediaUrl(c.peer_avatar) ? (
                          <img
                            src={resolveMediaUrl(c.peer_avatar)!}
                            alt={c.peer_name}
                            className="h-11 w-11 rounded-2xl object-cover border border-neutral-200 dark:border-zinc-700"
                          />
                        ) : (
                          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                            {c.peer_name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        {online && (
                          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-zinc-950" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="flex min-w-0 items-center gap-1.5 truncate text-[13px] font-bold">
                            <span className="truncate">{c.peer_name}</span>
                            {isPinned && <Pin className="h-3 w-3 shrink-0 text-emerald-600" />}
                            {isArchived && <Archive className="h-3 w-3 shrink-0 text-neutral-400" />}
                          </span>
                          <span className="shrink-0 text-[10px] text-neutral-400">
                            {formatChatTime(c.last_at)}
                          </span>
                        </div>

                        <p className="mt-0.5 truncate text-[11px] text-neutral-500 dark:text-zinc-400">
                          {typing ? (
                            <span className="font-semibold text-emerald-600">typing…</span>
                          ) : c.last_message ? (
                            formatPreviewText(c.last_message)
                          ) : isGroup ? (
                            "Group chat"
                          ) : online ? (
                            <span className="text-emerald-600 dark:text-emerald-400">Online</span>
                          ) : (
                            "Offline"
                          )}
                        </p>
                      </div>

                      {unread > 0 && (
                        <span className="mt-1 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      )}
                    </button>

                    {/* 3-Dot Conversation Actions Menu */}
                    <button
                      type="button"
                      onClick={() => setListMenuTopic((cur) => (cur === topic ? null : topic))}
                      aria-label={`Actions for ${c.peer_name}`}
                      className="absolute right-2 top-2.5 z-10 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-200/70 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>

                    {listMenuTopic === topic && (
                      <>
                        <button
                          type="button"
                          aria-label="Close menu"
                          className="fixed inset-0 z-30 cursor-default"
                          onClick={() => setListMenuTopic(null)}
                        />
                        <div className="rv-surface absolute right-2 top-10 z-40 w-44 rounded-xl border p-1 shadow-xl">
                          <button
                            type="button"
                            onClick={() => togglePinConv(topic)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                          >
                            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            {isPinned ? "Unpin chat" : "Pin chat"}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleArchiveConv(topic)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            {isArchived ? "Unarchive" : "Archive chat"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteChat(c)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete chat
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ======================================================
            RIGHT PANE: Full-Screen Mobile / Split Desktop Thread
            ====================================================== */}
        <div
          className={`rv-surface flex-col ${
            showMobileChat
              ? "fixed inset-0 z-50 flex h-[100dvh] md:relative md:inset-auto md:z-auto md:h-auto md:flex-1 md:flex"
              : "hidden md:flex md:flex-1"
          } overflow-hidden`}
        >
          {activePeer ? (
            <>
              {/* Active Thread Header */}
              <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-neutral-200 px-3.5 dark:border-zinc-800 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowMobileChat(false)}
                    aria-label="Back to chats"
                    className="-ml-1 rounded-xl p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-900 md:hidden cursor-pointer"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>

                  {isActiveGroup ? (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-zinc-700 dark:bg-zinc-800">
                      <Users className="h-5 w-5" />
                    </div>
                  ) : resolveMediaUrl(activePeer.peer_avatar) ? (
                    <img
                      src={resolveMediaUrl(activePeer.peer_avatar)!}
                      alt={activePeer.peer_name}
                      className="h-10 w-10 shrink-0 rounded-2xl object-cover border border-neutral-200 dark:border-zinc-700"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                      {activePeer.peer_name.charAt(0).toUpperCase()}
                    </span>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{activePeer.peer_name}</p>
                    <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isActiveGroup
                              ? "bg-emerald-500"
                              : isPeerOnline
                              ? "bg-emerald-500"
                              : status === "online"
                              ? "bg-neutral-400"
                              : "bg-amber-500"
                          }`}
                        />
                        {isActiveGroup
                          ? activePeer.peer_city || "Group Room"
                          : isPeerOnline
                          ? "Online"
                          : status === "online"
                          ? "Offline"
                          : status}
                      </span>
                      {activePeer.verification_status === "VERIFIED" && !isActiveGroup && (
                        <span className="inline-flex items-center gap-1 font-medium text-[#0A0A0A] dark:text-white">
                          <Shield className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="relative flex items-center gap-1.5">
                  {chatToken && !isActiveGroup && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          startCall({
                            toUserId: activePeer.peer_id,
                            toName: activePeer.peer_name,
                            toUsername: activePeer.peer_username,
                            media: "audio",
                            chatToken,
                          })
                        }
                        aria-label="Voice call"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startCall({
                            toUserId: activePeer.peer_id,
                            toName: activePeer.peer_name,
                            toUsername: activePeer.peer_username,
                            media: "video",
                            chatToken,
                          })
                        }
                        aria-label="Video call"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                      >
                        <Video className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowHeaderMenu((v) => !v)}
                    aria-label="Chat options"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>

                  {showHeaderMenu && activeTopic && (
                    <>
                      <button
                        type="button"
                        aria-label="Close options"
                        className="fixed inset-0 z-30 cursor-default"
                        onClick={() => setShowHeaderMenu(false)}
                      />
                      <div className="rv-surface absolute right-0 top-10 z-40 w-44 rounded-xl border p-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => togglePinConv(activeTopic)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          <Pin className="h-3.5 w-3.5" />
                          {prefs.pinned.includes(activeTopic) ? "Unpin chat" : "Pin chat"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleArchiveConv(activeTopic)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          {prefs.archived.includes(activeTopic) ? "Unarchive" : "Archive chat"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteChat(activePeer)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete chat
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Pinned Messages Banner */}
              {pins.length > 0 && (
                <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex min-w-0 items-center gap-2">
                    <Pin className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                    <span className="truncate font-medium">
                      Pinned: {pins[0].text || pins[0].attachment?.filename || "Attachment"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePinMsg(pins[0])}
                    className="text-[11px] text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                  >
                    Unpin
                  </button>
                </div>
              )}

              {/* Messages Stream */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {combinedMessages.length === 0 && (
                  <p className="py-12 text-center text-xs text-neutral-400">
                    Start a conversation with {activePeer.peer_name}
                  </p>
                )}

                {combinedMessages.map((m) => {
                  const mine = m.author_id === user?.id;
                  const isPinned = pins.some((p) => p.id === m.id);
                  const isDeleted = Boolean(m.deleted_at);
                  const isCallLog = Boolean(parseCallLogText(m.text));
                  const canEdit = mine && !isDeleted && !isCallLog && Boolean(m.text) && Boolean(m.seq);
                  const canDelete = mine && !isDeleted && Boolean(m.seq);
                  const menuOpen = msgMenuMsg?.id === m.id;
                  const reactionEntries = Object.entries(m.reactions || {}).filter(([, ids]) => ids.length > 0);
                  return (
                    <div key={m.id} className={`group flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      {isActiveGroup && !mine && (
                        <span className="mb-0.5 px-1 text-[10px] font-semibold text-neutral-500">
                          {m.author_name}
                        </span>
                      )}
                      <div className="relative flex max-w-[88%] items-end gap-1 sm:max-w-[75%]">
                        {/* Quick Reply + React + 3-Dots Action Trigger (always reachable on phone & hover on desktop) */}
                        {!isDeleted && (
                          <div
                            className={`flex items-center gap-0.5 pb-1 transition-opacity ${
                              mine ? "" : "order-last"
                            } ${menuOpen ? "opacity-100" : "opacity-80 sm:opacity-0 sm:group-hover:opacity-100"}`}
                          >
                            <button
                              type="button"
                              onClick={() => startReply(m)}
                              className="hidden rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white sm:inline-flex cursor-pointer"
                              title="Reply"
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setReactingToId(reactingToId === m.id ? null : m.id)}
                              className="hidden rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white sm:inline-flex cursor-pointer"
                              title="React"
                            >
                              <Smile className="h-3.5 w-3.5" />
                            </button>
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMsgMenuMsg(menuOpen ? null : m);
                                }}
                                aria-label="Message actions"
                                title="More actions"
                                className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                              >
                                <MoreVertical className="h-3.5 w-3.5" />
                              </button>

                              {/* Desktop Popover Menu (sm+ screens) */}
                              {menuOpen && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className={`rv-surface absolute bottom-full z-40 mb-1.5 hidden w-44 overflow-hidden rounded-2xl border p-1.5 text-xs shadow-2xl sm:block ${
                                    mine ? "right-0" : "left-0"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => startReply(m)}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Reply className="h-3.5 w-3.5" /> Reply
                                  </button>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => startEdit(m)}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                                    >
                                      <Pencil className="h-3.5 w-3.5" /> Edit
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setForwardMsg(m);
                                      setMsgMenuMsg(null);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Forward className="h-3.5 w-3.5" /> Forward
                                  </button>
                                  {(m.text || m.attachment) && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopyMessage(m)}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                                    >
                                      <Copy className="h-3.5 w-3.5" /> Copy
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      togglePinMsg(m);
                                      setMsgMenuMsg(null);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                                    {isPinned ? "Unpin" : "Pin"}
                                  </button>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMessage(m)}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" /> Delete
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <div
                          className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            isDeleted
                              ? "border border-dashed border-neutral-300 bg-neutral-100/70 italic text-neutral-500 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-400"
                              : mine
                              ? "rounded-br-sm bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                              : "rounded-bl-sm border border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                          }`}
                        >
                          {isDeleted ? (
                            <p className="text-[11px]">This message was deleted</p>
                          ) : (
                            <>
                          {m.reply_to && (
                            <div className="mb-1.5 border-l-2 border-current/30 pl-2 text-[10px] opacity-75">
                              <p className="font-semibold">{m.reply_to.author_name}</p>
                              <p className="truncate">{m.reply_to.text}</p>
                            </div>
                          )}

                          {m.attachment && (() => {
                            const attUrl = resolveAttachmentUrl(m.attachment, getApiUrl());
                            const attKind = resolveAttachmentKind(m.attachment);
                            return (
                              <div className="mb-1.5">
                                {attKind === "image" ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImage({ url: attUrl, filename: m.attachment!.filename })}
                                    className="block cursor-zoom-in text-left"
                                  >
                                    <img
                                      src={attUrl}
                                      alt={m.attachment.filename}
                                      className="max-h-56 w-auto max-w-full rounded-xl object-cover transition-opacity hover:opacity-90"
                                    />
                                  </button>
                                ) : attKind === "video" ? (
                                  <video
                                    controls
                                    playsInline
                                    preload="metadata"
                                    src={attUrl}
                                    className="max-h-56 w-full max-w-[260px] rounded-xl bg-black"
                                  />
                                ) : attKind === "audio" ? (
                                  <audio controls preload="metadata" src={attUrl} className="h-9 w-52 max-w-full" />
                                ) : (
                                  <a
                                    href={attUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    download={m.attachment.filename}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-current/20 px-2.5 py-1.5 font-medium underline"
                                  >
                                    <FileText className="h-3.5 w-3.5 shrink-0" />
                                    <span className="max-w-[180px] truncate">{m.attachment.filename}</span>
                                  </a>
                                )}
                              </div>
                            );
                          })()}

                          {m.text && (() => {
                            const callLog = parseCallLogText(m.text);
                            if (!callLog) {
                              return <p className="whitespace-pre-wrap break-words">{m.text}</p>;
                            }
                            const isMissed = callLog.kind === "missed";
                            const mediaLabel = callLog.media === "video" ? "Video call" : "Voice call";
                            const subLabel = isMissed
                              ? callLog.meta.toLowerCase().includes("declined")
                                ? "Declined"
                                : callLog.meta.toLowerCase().includes("offline")
                                ? "Recipient offline"
                                : callLog.meta.toLowerCase().includes("busy")
                                ? "Line busy"
                                : mine
                                ? "No answer"
                                : "Tap to call back"
                              : `Duration ${callLog.meta}`;
                            return (
                              <div className="flex items-center gap-2.5 py-0.5">
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                    isMissed
                                      ? "bg-red-500/20 text-red-400"
                                      : "bg-emerald-500/20 text-emerald-400"
                                  }`}
                                >
                                  {isMissed ? (
                                    <PhoneMissed className="h-4 w-4" />
                                  ) : callLog.media === "video" ? (
                                    <Video className="h-4 w-4" />
                                  ) : (
                                    <Phone className="h-4 w-4" />
                                  )}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold leading-tight">
                                    {isMissed ? `Missed ${mediaLabel.toLowerCase()}` : mediaLabel}
                                  </p>
                                  <p className="mt-0.5 text-[10px] opacity-75">{subLabel}</p>
                                </div>
                                {chatToken && activePeer && !isActiveGroup && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startCall({
                                        toUserId: activePeer.peer_id,
                                        toName: activePeer.peer_name,
                                        toUsername: activePeer.peer_username,
                                        media: callLog.media,
                                        chatToken,
                                      })
                                    }
                                    className="rounded-full border border-current/25 px-2.5 py-1 text-[10px] font-semibold hover:bg-current/10 cursor-pointer"
                                  >
                                    Call back
                                  </button>
                                )}
                              </div>
                            );
                          })()}

                          {m.edited_at && (
                            <p className="mt-1 text-right text-[9px] opacity-60">edited</p>
                          )}

                          {m.pending && (
                            <p className="mt-1 text-[10px] opacity-65">Sending…</p>
                          )}

                          {m.failed && activeTopic && (
                            <div className="mt-1.5 flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => channelRef.current && sendOverChannel(channelRef.current, m, activeTopic)}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-400 underline cursor-pointer"
                              >
                                <RefreshCw className="h-2.5 w-2.5" /> Retry
                              </button>
                              <button
                                type="button"
                                onClick={() => removeOutboxItem(m.id, activeTopic)}
                                className="text-[10px] opacity-65 hover:opacity-100 underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                            </>
                          )}
                        </div>

                        {reactingToId === m.id && (
                          <div className={`absolute bottom-full z-30 mb-1 ${mine ? "right-0" : "left-0"}`}>
                            <EmojiPicker onSelect={(emoji) => toggleReaction(m.id, emoji)} />
                          </div>
                        )}
                      </div>

                      {reactionEntries.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {reactionEntries.map(([emoji, ids]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => toggleReaction(m.id, emoji)}
                              className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer"
                            >
                              <span>{emoji}</span>
                              <span className="text-[10px] text-neutral-500">{ids.length}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {peerTyping && (
                  <div className="text-[11px] italic text-neutral-400">
                    {activePeer.peer_name} {peerTyping === "uploading" ? "is sending a file…" : t.messages.typing}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Error Banner */}
              {chatError && (
                <div className="flex items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-4 py-1.5 text-[11px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
                  <span className="truncate">{chatError}</span>
                  <button type="button" onClick={() => setChatError(null)} className="shrink-0 p-0.5 cursor-pointer">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Editing Message Preview */}
              {editingMsg && (
                <div className="flex items-center justify-between border-t border-amber-300/60 bg-amber-50/90 px-4 py-1.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                  <div className="flex min-w-0 items-center gap-2">
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-semibold shrink-0">Editing message:</span>
                    <span className="truncate opacity-80">{editingMsg.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMsg(null);
                      setInput("");
                    }}
                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Reply Preview */}
              {replyTo && !editingMsg && (
                <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-4 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="min-w-0">
                    <span className="font-semibold">Replying to {replyTo.author_name}: </span>
                    <span className="truncate opacity-70">{replyTo.text}</span>
                  </div>
                  <button type="button" onClick={() => setReplyTo(null)} className="p-1 text-neutral-400 hover:text-[#0A0A0A] cursor-pointer">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="relative flex shrink-0 items-center gap-2 border-t border-neutral-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,video/*,audio/*,.pdf,.txt,.csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadChatFile(file, file.name, file.type);
                    e.target.value = "";
                  }}
                />

                <button
                  type="button"
                  disabled={uploading || recording}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white cursor-pointer"
                  title="Attach file or image"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                {recording ? (
                  <div className="flex flex-1 items-center justify-between rounded-full border border-red-300 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                      Recording… {recordSec}s
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => stopVoiceNote(true)} className="rounded-full p-1 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stopVoiceNote(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Square className="h-2.5 w-2.5 fill-current" /> Send
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={startVoiceNote}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white cursor-pointer"
                      title="Record voice note"
                    >
                      <Mic className="h-4 w-4" />
                    </button>

                    <div className="relative flex-1">
                      <input
                        ref={composerInputRef}
                        value={input}
                        onChange={(e) => {
                          setInput(e.target.value);
                          if (channelRef.current) {
                            channelRef.current.push("typing", { is_typing: true });
                            if (typingTimer.current) clearTimeout(typingTimer.current);
                            typingTimer.current = setTimeout(() => {
                              channelRef.current?.push("typing", { is_typing: false });
                            }, 1200);
                          }
                        }}
                        placeholder={uploading ? "Uploading…" : t.messages.placeholder}
                        className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-2 pl-4 pr-10 text-xs focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowComposerEmoji((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                        aria-label="Emoji"
                      >
                        <Smile className="h-4 w-4" />
                      </button>

                      {showComposerEmoji && (
                        <div className="absolute bottom-full right-0 z-30 mb-2">
                          <EmojiPicker
                            onSelect={(emoji) => {
                              setInput((prev) => prev + emoji);
                              setShowComposerEmoji(false);
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={!input.trim()}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      aria-label="Send message"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-3xl bg-neutral-100 dark:bg-zinc-900">
                <MessageSquare className="h-7 w-7 text-neutral-500" />
              </div>
              <h3 className="font-display text-base font-bold">Your Direct &amp; Group Messages</h3>
              <p className="mt-1 max-w-xs text-xs text-neutral-500">
                Select a booking chat, search a member, or create a group room for trip coordination.
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewDmModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Search Users
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewGroupModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5" /> Create Group
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================
          MODAL 1: Search Users / New Direct Message
          ====================================================== */}
      {showNewDmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-sm sm:p-4">
          <div className="rv-surface flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[82vh] sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
              <h3 className="font-display text-base font-bold">New Direct Message</h3>
              <button type="button" onClick={() => setShowNewDmModal(false)} className="rounded-full p-1 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  autoFocus
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Search by name, fleet, username, or city..."
                  className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                />
              </div>
            </div>
            <div className="min-h-0 flex-1 divide-y divide-neutral-100 overflow-y-auto overscroll-contain px-4 pb-4 dark:divide-zinc-800">
              {searchingMembers ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </div>
              ) : memberResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-neutral-400">No users found.</p>
              ) : (
                memberResults.map((m) => (
                  <button
                    key={m.peer_id}
                    type="button"
                    onClick={() => {
                      selectConversation(m);
                      setShowNewDmModal(false);
                      setMemberQuery("");
                    }}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left hover:opacity-80 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {resolveMediaUrl(m.peer_avatar) ? (
                        <img
                          src={resolveMediaUrl(m.peer_avatar)!}
                          alt={m.peer_name}
                          className="h-9 w-9 shrink-0 rounded-xl object-cover border border-neutral-200 dark:border-zinc-700"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                          {m.peer_name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{m.peer_name}</p>
                        <p className="truncate text-[11px] text-neutral-500">
                          @{m.peer_username} · {m.peer_city || "Tanzania"}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] font-bold uppercase dark:border-zinc-700">
                      {m.peer_role}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================
          MODAL 2: Create Group Chat
          ====================================================== */}
      {showNewGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-sm sm:p-4">
          <form
            onSubmit={handleCreateGroup}
            className="rv-surface flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[86vh] sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
              <h3 className="font-display text-base font-bold">Create Group Chat</h3>
              <button type="button" onClick={() => setShowNewGroupModal(false)} className="rounded-full p-1 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5">
              <label className="block text-xs font-semibold text-neutral-500">
                Group Name *
                <input
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g., Serengeti Safari Trip / Fleet Dispatch"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>
              <label className="block text-xs font-semibold text-neutral-500">
                Description / Purpose
                <input
                  value={groupTopicDesc}
                  onChange={(e) => setGroupTopicDesc(e.target.value)}
                  placeholder="Driver, owner & renter coordination"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>

              {groupPicks.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {groupPicks.map((p) => (
                    <span
                      key={p.peer_id}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                    >
                      {p.peer_name}
                      <button
                        type="button"
                        onClick={() => setGroupPicks((prev) => prev.filter((x) => x.peer_id !== p.peer_id))}
                        className="cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  value={groupMemberQuery}
                  onChange={(e) => setGroupMemberQuery(e.target.value)}
                  placeholder="Add members by name or city..."
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-8 pr-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>

              <div className="max-h-40 divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200 px-3 dark:divide-zinc-800 dark:border-zinc-800">
                {groupSearchResults.map((m) => {
                  const picked = groupPicks.some((p) => p.peer_id === m.peer_id);
                  return (
                    <button
                      key={m.peer_id}
                      type="button"
                      onClick={() =>
                        setGroupPicks((prev) =>
                          picked ? prev.filter((x) => x.peer_id !== m.peer_id) : [...prev, m]
                        )
                      }
                      className="flex w-full items-center justify-between py-2.5 text-left text-xs cursor-pointer"
                    >
                      <span className="truncate font-medium">{m.peer_name}</span>
                      {picked && <Check className="h-4 w-4 text-emerald-600" />}
                    </button>
                  );
                })}
              </div>
              {groupErr && <p className="text-xs text-red-500">{groupErr}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowNewGroupModal(false)}
                className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingGroup || groupName.trim().length < 2}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {creatingGroup && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mobile Bottom Action Sheet for 3-Dots Message Menu (< sm screens) */}
      {msgMenuMsg && (
        <div
          className="fixed inset-0 z-[65] flex items-end bg-black/50 backdrop-blur-xs sm:hidden"
          onClick={() => setMsgMenuMsg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl border-t border-neutral-200 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-zinc-700" />
            {/* Quick Emoji Reaction Bar */}
            <div className="mb-3 flex items-center justify-around rounded-2xl bg-neutral-100 py-2 dark:bg-zinc-900">
              {["👍", "❤️", "😂", "🔥", "🙏", "🚗"].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    toggleReaction(msgMenuMsg.id, em);
                    setMsgMenuMsg(null);
                  }}
                  className="text-xl transition-transform active:scale-125 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="space-y-1 text-sm">
              <button
                type="button"
                onClick={() => startReply(msgMenuMsg)}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-semibold hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <Reply className="h-4 w-4" /> Reply
              </button>
              {msgMenuMsg.author_id === user?.id && !msgMenuMsg.deleted_at && !parseCallLogText(msgMenuMsg.text) && Boolean(msgMenuMsg.text) && Boolean(msgMenuMsg.seq) && (
                <button
                  type="button"
                  onClick={() => startEdit(msgMenuMsg)}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-semibold hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                >
                  <Pencil className="h-4 w-4" /> Edit
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setForwardMsg(msgMenuMsg);
                  setMsgMenuMsg(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-semibold hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <Forward className="h-4 w-4" /> Forward
              </button>
              {(msgMenuMsg.text || msgMenuMsg.attachment) && (
                <button
                  type="button"
                  onClick={() => handleCopyMessage(msgMenuMsg)}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-semibold hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                >
                  <Copy className="h-4 w-4" /> Copy
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  togglePinMsg(msgMenuMsg);
                  setMsgMenuMsg(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-semibold hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                {pins.some((p) => p.id === msgMenuMsg.id) ? (
                  <PinOff className="h-4 w-4" />
                ) : (
                  <Pin className="h-4 w-4" />
                )}
                {pins.some((p) => p.id === msgMenuMsg.id) ? "Unpin Message" : "Pin Message"}
              </button>
              {msgMenuMsg.author_id === user?.id && !msgMenuMsg.deleted_at && Boolean(msgMenuMsg.seq) && (
                <button
                  type="button"
                  onClick={() => handleDeleteMessage(msgMenuMsg)}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardMsg && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => {
            setForwardMsg(null);
            setForwardSearch("");
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="rv-surface w-full max-w-md overflow-hidden rounded-3xl border shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Forward className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold">Forward Message</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setForwardMsg(null);
                  setForwardSearch("");
                }}
                className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-neutral-100 bg-neutral-50 px-5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="truncate text-neutral-600 dark:text-zinc-300">
                {formatPreviewText(forwardMsg.text) || forwardMsg.attachment?.filename || "Attachment"}
              </p>
            </div>

            <div className="p-4">
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  value={forwardSearch}
                  onChange={(e) => setForwardSearch(e.target.value)}
                  placeholder="Search conversation or group..."
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                />
              </div>

              <div className="max-h-64 divide-y divide-neutral-100 overflow-y-auto dark:divide-zinc-800">
                {[...localList, ...suggestedPeers]
                  .filter((item, idx, arr) => arr.findIndex((x) => topicOfPeer(x) === topicOfPeer(item)) === idx)
                  .filter((c) =>
                    !forwardSearch.trim() ||
                    c.peer_name.toLowerCase().includes(forwardSearch.trim().toLowerCase())
                  )
                  .map((c) => {
                    const tKey = topicOfPeer(c);
                    const busy = forwardingTopic === tKey;
                    return (
                      <div key={tKey} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0A0A0A] text-[11px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                            {resolveMediaUrl(c.peer_avatar) ? (
                              <img
                                src={resolveMediaUrl(c.peer_avatar) || ""}
                                alt={c.peer_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              c.peer_name.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold">{c.peer_name}</p>
                            <p className="truncate text-[10px] text-neutral-500">
                              {c.kind === "group" ? "Group" : "Direct chat"}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(forwardingTopic)}
                          onClick={() => handleForwardTo(c)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-85 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                        >
                          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                          Send
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Brief Action Confirmation Toast */}
      {actionToast && (
        <div className="fixed bottom-20 left-1/2 z-[75] -translate-x-1/2 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white shadow-xl dark:bg-white dark:text-[#0A0A0A]">
          {actionToast}
        </div>
      )}

      {/* In-App Image Lightbox Viewer (opens inside website, never in a new tab) */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="mb-3 flex w-full max-w-4xl items-center justify-between gap-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="truncate text-xs font-semibold opacity-90">{previewImage.filename}</p>
            <div className="flex items-center gap-2">
              <a
                href={previewImage.url}
                download={previewImage.filename}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
              >
                <Download className="h-3.5 w-3.5" /> Save
              </a>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Close image preview"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <img
            src={previewImage.url}
            alt={previewImage.filename}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
