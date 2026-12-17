"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Clock, LogOut, ShieldCheck, ShieldAlert, X } from "lucide-react";
import {
  apiFetch,
  getApiUrl,
  registerUnauthorizedHandler,
  resolveMediaUrl,
  UserPublic,
  VerificationChallenge,
} from "./api";
import { useI18n } from "./i18n";
import { applyAppearance, DEFAULT_APPEARANCE, syncEnabled, type Appearance } from "./appearance";
import { disconnectRealtime, playChime } from "./realtime";
import { loginWithDevicePasskey } from "./passkey";

const SESSION_TIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 hours absolute session limit
const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15-minute inactivity limit before auto sign-out
const IDLE_PROMPT_MS = IDLE_TIMEOUT_MS - 60 * 1000; // Show the "Stay In" prompt 60 seconds before sign-out
const IDLE_GRACE_MS = 60 * 1000; // 60 seconds to click "Stay In" before auto-logout
const IDLE_TOTAL_MS = IDLE_PROMPT_MS + IDLE_GRACE_MS; // 15 minutes total idle -> auto-exit
const REFRESH_BEFORE_EXPIRY_MS = 30 * 60 * 1000; // refresh active session 30m before 24h JWT expiry

const KEY_TOKEN = "rovanta_token";
const KEY_CHAT_TOKEN = "rovanta_chat_token";
const KEY_EXPIRES_AT = "rovanta_session_expires_at";
const KEY_LAST_ACTIVITY = "rovanta_last_activity_at";

const PROTECTED_PREFIXES = ["/owner", "/renter", "/driver", "/admin", "/support", "/messages", "/settings", "/dashboard"];

interface AuthResponsePayload {
  access_token: string;
  chat_token: string;
  session_timeout_seconds?: number;
  expires_at?: number | null;
  user: UserPublic;
}

interface AuthCtx {
  user: UserPublic | null;
  token: string | null;
  chatToken: string | null;
  loading: boolean;
  sessionTimeoutMs: number;
  login: (
    email: string,
    password: string,
    rememberMe: boolean,
  ) => Promise<UserPublic | VerificationChallenge>;
  loginWithPasskey: (
    emailOrHint?: string,
    rememberMe?: boolean,
  ) => Promise<UserPublic>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    verification_channel: "email" | "phone";
    account_type: "individual" | "business" | "driver";
    business_name?: string;
    tin_number?: string;
    city: string;
    preferred_language: "en" | "sw";
  }) => Promise<VerificationChallenge>;
  verifyAccount: (
    email: string,
    code: string,
    rememberMe: boolean,
  ) => Promise<UserPublic>;
  verifyEmailToken: (
    token: string,
    rememberMe: boolean,
  ) => Promise<UserPublic>;
  logout: (immediate?: boolean) => void;
  updateLocalUser: (u: UserPublic) => void;
  refreshChatToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthCtx>({
  user: null,
  token: null,
  chatToken: null,
  loading: true,
  sessionTimeoutMs: SESSION_TIMEOUT_MS,
  login: async () => {
    throw new Error("AuthProvider missing");
  },
  loginWithPasskey: async () => {
    throw new Error("AuthProvider missing");
  },
  register: async () => {
    throw new Error("AuthProvider missing");
  },
  verifyAccount: async () => {
    throw new Error("AuthProvider missing");
  },
  verifyEmailToken: async () => {
    throw new Error("AuthProvider missing");
  },
  logout: () => {},
  updateLocalUser: () => {},
  refreshChatToken: async () => null,
});

function isProtectedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function decodeJwtExpMs(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function clearCachedAuthStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY_TOKEN);
    window.localStorage.removeItem(KEY_CHAT_TOKEN);
    window.localStorage.removeItem(KEY_EXPIRES_AT);
    window.localStorage.removeItem(KEY_LAST_ACTIVITY);
    window.sessionStorage.clear();
  } catch {
    // ignore storage errors
  }
}

function syncSavedAppearance(u: UserPublic) {
  const saved = (u.preferences as { appearance?: Partial<Appearance> } | undefined)?.appearance;
  if (saved && syncEnabled()) {
    applyAppearance({ ...DEFAULT_APPEARANCE, ...saved });
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang } = useI18n();

  const [user, setUser] = useState<UserPublic | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [chatToken, setChatToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [warningSecondsLeft, setWarningSecondsLeft] = useState<number | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [kycBanner, setKycBanner] = useState<{
    status: string;
    note?: string | null;
    reviewedBy?: string | null;
  } | null>(null);

  const tokenRef = useRef<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const expiresAtRef = useRef<number>(0);
  const timeoutMsRef = useRef<number>(SESSION_TIMEOUT_MS);
  const refreshingRef = useRef<boolean>(false);
  const exitingRef = useRef<boolean>(false);

  const persistSession = useCallback((res: AuthResponsePayload) => {
    const now = Date.now();
    const timeoutMs =
      res.session_timeout_seconds && res.session_timeout_seconds >= 60
        ? res.session_timeout_seconds * 1000
        : SESSION_TIMEOUT_MS;
    const jwtExpMs = decodeJwtExpMs(res.access_token);
    const expMs = res.expires_at ? res.expires_at * 1000 : jwtExpMs || now + timeoutMs;

    timeoutMsRef.current = timeoutMs;
    lastActivityRef.current = now;
    expiresAtRef.current = expMs;
    tokenRef.current = res.access_token;
    exitingRef.current = false;

    setToken(res.access_token);
    setChatToken(res.chat_token);
    setUser((prev) => {
      if (prev && JSON.stringify(prev) === JSON.stringify(res.user)) {
        return prev;
      }
      syncSavedAppearance(res.user);
      return res.user;
    });
    setWarningSecondsLeft(null);

    try {
      window.localStorage.setItem(KEY_TOKEN, res.access_token);
      window.localStorage.setItem(KEY_CHAT_TOKEN, res.chat_token);
      window.localStorage.setItem(KEY_EXPIRES_AT, String(expMs));
      window.localStorage.setItem(KEY_LAST_ACTIVITY, String(now));
    } catch {
      // ignore storage errors
    }
  }, []);

  const performExit = useCallback(
    (timedOut: boolean) => {
      if (exitingRef.current) return;
      exitingRef.current = true;

      const activeToken = tokenRef.current;
      if (activeToken) {
        // Best-effort server-side session revocation in Redis
        fetch(`${window.location.origin}/api/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${activeToken}` },
          credentials: "include",
          keepalive: true,
        }).catch(() => {});
      }

      tokenRef.current = null;
      expiresAtRef.current = 0;
      setToken(null);
      setChatToken(null);
      setUser(null);
      setWarningSecondsLeft(null);
      clearCachedAuthStorage();
      disconnectRealtime();

      if (timedOut) {
        const current = typeof window !== "undefined" ? window.location.pathname : pathname || "";
        if (current !== "/auth") {
          const nextParam = isProtectedPath(current) ? `&next=${encodeURIComponent(current)}` : "";
          router.replace(`/auth?reason=session_timeout${nextParam}`);
        }
      }

      setTimeout(() => {
        exitingRef.current = false;
      }, 600);
    },
    [pathname, router]
  );

  // Global 401 handler: any expired/revoked token triggers immediate auto-exit + login redirect
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      if (tokenRef.current) {
        performExit(true);
      }
    });
    return () => registerUnauthorizedHandler(null);
  }, [performExit]);

  // Restore remembered sessions before falling back to the short-lived browser cache.
  useEffect(() => {
    const savedToken = window.localStorage.getItem(KEY_TOKEN);
    const savedChat = window.localStorage.getItem(KEY_CHAT_TOKEN);
    const savedLastAct = Number(window.localStorage.getItem(KEY_LAST_ACTIVITY) || "0");
    const savedExpires = Number(window.localStorage.getItem(KEY_EXPIRES_AT) || "0");
    const now = Date.now();
    const jwtExpMs = savedToken ? decodeJwtExpMs(savedToken) : null;
    const effectiveExp = savedExpires || jwtExpMs || 0;
    const isCacheExpired =
      !savedToken ||
      (effectiveExp > 0 && now >= effectiveExp) ||
      (savedLastAct > 0 && now - savedLastAct >= IDLE_TOTAL_MS) ||
      (jwtExpMs !== null && now >= jwtExpMs);

    let cancelled = false;
    const restoreSession = async () => {
      try {
        const remembered = await apiFetch<AuthResponsePayload>(
          "/api/auth/refresh",
          { method: "POST" },
        );
        if (!cancelled) persistSession(remembered);
        return true;
      } catch {
        return false;
      }
    };
    const redirectToLogin = () => {
      clearCachedAuthStorage();
      disconnectRealtime();
      tokenRef.current = null;
      expiresAtRef.current = 0;
      setToken(null);
      setChatToken(null);
      setUser(null);
      if (isProtectedPath(window.location.pathname)) {
        router.replace(`/auth?reason=session_timeout&next=${encodeURIComponent(window.location.pathname)}`);
      }
    };
    const hydrate = async () => {
      const restored = await restoreSession();
      if (cancelled) return;
      if (restored) {
        setLoading(false);
        return;
      }
      if (isCacheExpired || !savedToken) {
        redirectToLogin();
        setLoading(false);
        return;
      }

      tokenRef.current = savedToken;
      lastActivityRef.current = savedLastAct || now;
      expiresAtRef.current = effectiveExp || now + SESSION_TIMEOUT_MS;
      setToken(savedToken);
      if (savedChat) setChatToken(savedChat);

      try {
        const u = await apiFetch<UserPublic>("/api/auth/me", {}, savedToken);
        if (cancelled) return;
        setUser(u);
        syncSavedAppearance(u);
        const refreshed = await apiFetch<AuthResponsePayload>(
          "/api/auth/refresh",
          { method: "POST" },
          savedToken,
        );
        if (!cancelled) persistSession(refreshed);
      } catch {
        if (!cancelled) redirectToLogin();
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [persistSession, router]);

  const extendActiveSession = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken || refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      const res = await apiFetch<AuthResponsePayload>("/api/auth/refresh", { method: "POST" }, activeToken);
      persistSession(res);
    } catch {
      performExit(true);
    } finally {
      refreshingRef.current = false;
    }
  }, [persistSession, performExit]);

  // Real user activity listeners + wake/focus + cross-tab sync + 1s timeout countdown
  useEffect(() => {
    if (!user || !token) return;

    let lastWrite = 0;
    const recordActivity = () => {
      const now = Date.now();
      // If absolute 24h expired OR total idle expired while tab slept, exit immediately
      if (
        now - lastActivityRef.current >= IDLE_TOTAL_MS ||
        (expiresAtRef.current > 0 && now >= expiresAtRef.current)
      ) {
        performExit(true);
        return;
      }
      // Once the 10-minute inactivity dialog is showing, require explicit click on "Stay In"
      if (now - lastActivityRef.current >= IDLE_PROMPT_MS) {
        return;
      }
      lastActivityRef.current = now;
      if (now - lastWrite >= 1000) {
        lastWrite = now;
        try {
          window.localStorage.setItem(KEY_LAST_ACTIVITY, String(now));
        } catch {
          // ignore
        }
      }
    };

    const checkSessionNow = () => {
      const now = Date.now();
      const storedAct = Number(window.localStorage.getItem(KEY_LAST_ACTIVITY) || "0");
      if (storedAct > lastActivityRef.current) {
        lastActivityRef.current = storedAct;
      }
      const storedExp = Number(window.localStorage.getItem(KEY_EXPIRES_AT) || "0");
      if (storedExp > expiresAtRef.current) {
        expiresAtRef.current = storedExp;
      }

      const idleElapsed = now - lastActivityRef.current;
      const idleRemaining = IDLE_TOTAL_MS - idleElapsed;
      const tokenRemaining = expiresAtRef.current > 0 ? expiresAtRef.current - now : timeoutMsRef.current;

      // Hard exit if the absolute 24h session expired OR the 10-minute inactivity window elapsed
      if (tokenRemaining <= 0 || idleRemaining <= 0) {
        performExit(true);
        return;
      }

      if (idleElapsed >= IDLE_PROMPT_MS) {
        setWarningSecondsLeft(Math.max(1, Math.ceil(idleRemaining / 1000)));
      } else {
        setWarningSecondsLeft(null);
        if (tokenRemaining <= REFRESH_BEFORE_EXPIRY_MS && !refreshingRef.current) {
          extendActiveSession();
        }
      }
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkSessionNow();
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY_TOKEN && !e.newValue) {
        // Signed out or timed out in another tab
        performExit(true);
      } else if (e.key === KEY_LAST_ACTIVITY && e.newValue) {
        const ts = Number(e.newValue);
        if (ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
          setWarningSecondsLeft(null);
        }
      } else if (e.key === KEY_EXPIRES_AT && e.newValue) {
        const ts = Number(e.newValue);
        if (ts > expiresAtRef.current) expiresAtRef.current = ts;
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "mousedown",
      "keydown",
      "touchstart",
      "scroll",
      "mousemove",
    ];
    events.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);
    window.addEventListener("storage", onStorage);

    const intervalId = setInterval(checkSessionNow, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
      window.removeEventListener("storage", onStorage);
      clearInterval(intervalId);
    };
  }, [user, token, performExit, extendActiveSession]);

  // Real-time KYC Verification SSE Stream: uses short-lived ephemeral ticket (no JWT in URL)
  useEffect(() => {
    if (!user || !token) return;
    let cancelled = false;
    let es: EventSource | null = null;

    (async () => {
      try {
        const t = await apiFetch<{ ticket: string }>(
          "/api/auth/realtime-ticket",
          { method: "POST", body: JSON.stringify({ scope: "user_stream" }) },
          token
        );
        if (cancelled) return;
        const url = `${getApiUrl()}/api/auth/kyc-stream?ticket=${encodeURIComponent(t.ticket)}`;
        es = new EventSource(url);

        es.addEventListener("kyc_status_changed", (ev: MessageEvent) => {
          try {
            const parsed = JSON.parse(ev.data) as {
              data?: {
                verification_status?: string;
                previous_status?: string;
                doc_type?: string;
                doc_label?: string;
                doc_status?: string;
                kyc_review_note?: string | null;
                kyc_reviewed_at?: string | null;
                kyc_submitted_at?: string | null;
                reviewed_by?: string | null;
                user?: UserPublic;
              };
            };
            const d = parsed?.data;
            if (!d) return;

            setUser((prev) => {
              if (!prev) return prev;
              if (d.user) return { ...prev, ...d.user };
              return {
                ...prev,
                verification_status: d.verification_status || prev.verification_status,
                kyc_review_note:
                  d.kyc_review_note !== undefined ? d.kyc_review_note : prev.kyc_review_note,
                kyc_reviewed_at:
                  d.kyc_reviewed_at !== undefined ? d.kyc_reviewed_at : prev.kyc_reviewed_at,
                kyc_submitted_at:
                  d.kyc_submitted_at !== undefined ? d.kyc_submitted_at : prev.kyc_submitted_at,
              };
            });

            // Notify DocumentVerificationCard & any open KYC listeners to refresh in real time
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("rovanta:kyc-sync", { detail: d }));
            }

            // Pop live notification banner when an Admin reviews the user's NIDA / Licence / Insurance / LATRA
            if (d.reviewed_by && (d.doc_status || d.verification_status)) {
              playChime();
              setKycBanner({
                status: d.doc_status || d.verification_status || "VERIFIED",
                note: d.kyc_review_note,
                reviewedBy: d.reviewed_by,
              });
            }
          } catch {
            // ignore parse errors
          }
        });
      } catch {
        // ignore ticket/SSE connection errors on transient network glitches
      }
    })();

    return () => {
      cancelled = true;
      es?.close();
    };
  }, [user?.id, token]);

  const login = useCallback(async (
    email: string,
    password: string,
    rememberMe: boolean,
  ): Promise<UserPublic | VerificationChallenge> => {
    const res = await apiFetch<AuthResponsePayload | VerificationChallenge>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, remember_me: rememberMe }),
    });
    if ("verification_required" in res) return res;
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const register = useCallback(async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    verification_channel: "email" | "phone";
    account_type: "individual" | "business" | "driver";
    business_name?: string;
    tin_number?: string;
    city: string;
    preferred_language: "en" | "sw";
  }): Promise<VerificationChallenge> => {
    return await apiFetch<VerificationChallenge>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }, []);

  const verifyAccount = useCallback(async (
    email: string,
    code: string,
    rememberMe: boolean,
  ): Promise<UserPublic> => {
    const res = await apiFetch<AuthResponsePayload>("/api/auth/verify-account", {
      method: "POST",
      body: JSON.stringify({ email, code, remember_me: rememberMe }),
    });
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const verifyEmailToken = useCallback(async (
    token: string,
    rememberMe: boolean,
  ): Promise<UserPublic> => {
    const res = await apiFetch<AuthResponsePayload>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token, remember_me: rememberMe }),
    });
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const loginWithPasskey = useCallback(async (
    emailOrHint?: string,
    rememberMe = true,
  ): Promise<UserPublic> => {
    const res = await loginWithDevicePasskey(emailOrHint, rememberMe);
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const logout = useCallback((immediate = false) => {
    if (immediate) {
      setLogoutConfirmOpen(false);
      performExit(false);
      return;
    }
    setLogoutConfirmOpen(true);
  }, [performExit]);

  const updateLocalUser = useCallback((u: UserPublic) => {
    setUser(u);
  }, []);

  const refreshChatToken = useCallback(async () => {
    if (!tokenRef.current) return null;
    try {
      const res = await apiFetch<{ token: string }>("/api/auth/chat-token", {}, tokenRef.current);
      setChatToken(res.token);
      window.localStorage.setItem(KEY_CHAT_TOKEN, res.token);
      return res.token;
    } catch {
      return null;
    }
  }, []);

  const contextValue = useMemo<AuthCtx>(
    () => ({
      user,
      token,
      chatToken,
      loading,
      sessionTimeoutMs: SESSION_TIMEOUT_MS,
      login,
      loginWithPasskey,
      register,
      verifyAccount,
      verifyEmailToken,
      logout,
      updateLocalUser,
      refreshChatToken,
    }),
    [user, token, chatToken, loading, login, loginWithPasskey, register, verifyAccount, verifyEmailToken, logout, updateLocalUser, refreshChatToken]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}

      {/* Real-Time Admin KYC Verification Decision Toast */}
      {user && kycBanner && (
        <div
          className={`fixed bottom-5 right-5 z-[65] flex w-[calc(100%-2.5rem)] max-w-sm items-start gap-3 rounded-2xl border p-4 text-xs shadow-2xl backdrop-blur-md ${
            kycBanner.status === "VERIFIED"
              ? "border-emerald-400/60 bg-emerald-950/95 text-emerald-50"
              : kycBanner.status === "REJECTED" || kycBanner.status === "SUSPENDED"
              ? "border-rose-400/60 bg-rose-950/95 text-rose-50"
              : "border-amber-400/60 bg-[#0A0A0A]/95 text-white"
          }`}
        >
          {kycBanner.status === "VERIFIED" ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-display text-xs font-bold">
              {kycBanner.status === "VERIFIED"
                ? "Identity Verified by Admin ✓"
                : `Verification Update: ${kycBanner.status.replace(/_/g, " ")}`}
            </p>
            <p className="mt-0.5 text-[11px] opacity-85">
              {kycBanner.note ||
                (kycBanner.status === "VERIFIED"
                  ? "Your NIDA / Driving Licence has been approved in real time."
                  : "Please check your Account Settings to review your KYC details.")}
            </p>
            {kycBanner.reviewedBy && (
              <p className="mt-1 text-[10px] opacity-65">Reviewed live by {kycBanner.reviewedBy}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setKycBanner(null)}
            aria-label="Dismiss KYC notification"
            className="rounded-full p-1 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Logout Confirmation Preview Modal */}
      {user && logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <LogOut className="h-4 w-4" />
                </div>
                <h3 className="font-display text-sm font-bold text-[#0A0A0A] dark:text-white">
                  {lang === "sw" ? "Thibitisha Kuondoka" : "Confirm Sign Out"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                aria-label="Close"
                className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {/* Account Preview Card */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-neutral-200/90 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                {resolveMediaUrl(user.avatar_url) ? (
                  <img
                    src={resolveMediaUrl(user.avatar_url) || ""}
                    alt={user.full_name}
                    className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-zinc-800"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                    {(user.full_name || "U").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#0A0A0A] dark:text-white">
                    {user.full_name}
                  </p>
                  <p className="truncate text-xs text-neutral-500 dark:text-zinc-400">{user.email}</p>
                  <span className="mt-1 inline-block rounded-full bg-neutral-200/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {user.is_admin
                      ? "Admin"
                      : user.account_type === "business"
                      ? lang === "sw"
                        ? "Mmiliki wa Magari"
                        : "Fleet Owner"
                      : user.account_type === "driver"
                      ? lang === "sw"
                        ? "Dereva Mtaalamu"
                        : "Pro Driver"
                      : lang === "sw"
                      ? "Mteja / Mkodishaji"
                      : "Renter"}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                {lang === "sw"
                  ? "Una uhakika unataka kuondoka kwenye akaunti hii? Kikao chako cha sasa kitafungwa kwa usalama kwenye kifaa hiki."
                  : "Are you sure you want to sign out of this account? Your active session will be securely closed on this device."}
              </p>

              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="flex-1 rounded-xl border border-neutral-200 bg-white py-2.5 text-xs font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {lang === "sw" ? "Endelea Kubaki" : "Stay Signed In"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    performExit(false);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {lang === "sw" ? "Ndio, Ondoka" : "Yes, Sign Out"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unobtrusive 60-Second Session Timeout Countdown Banner */}
      {user && warningSecondsLeft !== null && (
        <div className="fixed left-1/2 top-4 z-[60] flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-[#0A0A0A]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <Clock className="h-4 w-4 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <p className="font-semibold">
                Session expiring in <span className="font-mono text-amber-400">{warningSecondsLeft}s</span>
              </p>
              <p className="text-[11px] text-zinc-400">
                {lang === "sw"
                  ? "Utaondolewa kiotomatiki baada ya dakika 15 bila shughuli."
                  : "Auto-sign out after 15 minutes of inactivity."}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                lastActivityRef.current = Date.now();
                window.localStorage.setItem(KEY_LAST_ACTIVITY, String(lastActivityRef.current));
                setWarningSecondsLeft(null);
                extendActiveSession();
              }}
              className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#0A0A0A] hover:opacity-90 cursor-pointer"
            >
              Stay In
            </button>
            <button
              type="button"
              onClick={() => performExit(true)}
              aria-label="Sign out now"
              className="rounded-full border border-white/20 p-1.5 text-zinc-300 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
