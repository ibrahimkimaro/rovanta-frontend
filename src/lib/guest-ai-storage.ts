export interface GuestAiLink {
  label: string;
  href: string;
}

export interface GuestAiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  quickLinks?: GuestAiLink[];
}

export interface GuestAiProfile {
  name: string | null;
  email: string | null;
}

const GUEST_ID_KEY = "rovanta_ai_guest_id";
const HISTORY_KEY_PREFIX = "rovanta_ai_guest_history_v1:";
const PROFILE_KEY_PREFIX = "rovanta_ai_guest_profile_v1:";
const MAX_SAVED_MESSAGES = 100;

export function getOrCreateGuestAiId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(GUEST_ID_KEY);
    if (saved && /^[a-zA-Z0-9-]{16,64}$/.test(saved)) return saved;
    const id = globalThis.crypto?.randomUUID?.() ??
      `guest-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
    window.localStorage.setItem(GUEST_ID_KEY, id);
    return id;
  } catch {
    return null;
  }
}

export function readGuestAiHistory(guestId: string): GuestAiMessage[] {
  try {
    const saved = window.localStorage.getItem(`${HISTORY_KEY_PREFIX}${guestId}`);
    const messages: unknown = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(messages)) return [];
    return messages
      .filter(
        (message): message is GuestAiMessage =>
          Boolean(message) &&
          typeof message === "object" &&
          typeof message.id === "string" &&
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string" &&
          message.content.length <= 4000,
      )
      .slice(-MAX_SAVED_MESSAGES)
      .map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        quickLinks: Array.isArray(message.quickLinks)
          ? message.quickLinks.filter(
              (link): link is GuestAiLink =>
                Boolean(link) &&
                typeof link.label === "string" &&
                typeof link.href === "string" &&
                link.href.startsWith("/") &&
                !link.href.startsWith("//"),
            )
          : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveGuestAiHistory(guestId: string, messages: GuestAiMessage[]): boolean {
  try {
    window.localStorage.setItem(
      `${HISTORY_KEY_PREFIX}${guestId}`,
      JSON.stringify(
        messages.slice(-MAX_SAVED_MESSAGES).map(({ id, role, content, quickLinks }) => ({
          id,
          role,
          content: content.slice(0, 4000),
          quickLinks,
        })),
      ),
    );
    return true;
  } catch {
    return false;
  }
}

export function readGuestAiProfile(guestId: string): GuestAiProfile {
  try {
    const saved = window.localStorage.getItem(`${PROFILE_KEY_PREFIX}${guestId}`);
    const profile: unknown = saved ? JSON.parse(saved) : null;
    if (!profile || typeof profile !== "object") {
      return { name: null, email: null };
    }
    const record = profile as Record<string, unknown>;
    return {
      name: typeof record.name === "string" ? record.name.slice(0, 80) : null,
      email: typeof record.email === "string" ? record.email.slice(0, 254) : null,
    };
  } catch {
    return { name: null, email: null };
  }
}

export function saveGuestAiProfile(guestId: string, profile: GuestAiProfile): boolean {
  try {
    if (!profile.name && !profile.email) {
      window.localStorage.removeItem(`${PROFILE_KEY_PREFIX}${guestId}`);
    } else {
      window.localStorage.setItem(
        `${PROFILE_KEY_PREFIX}${guestId}`,
        JSON.stringify(profile),
      );
    }
    return true;
  } catch {
    return false;
  }
}
