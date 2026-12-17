"use client";

export interface CookiePreferences {
  essential: true;
  preferences: boolean; // language, currency, theme, last city, last portal role
  location_ai: boolean; // smart nearby drivers/vehicles, map centering & AI personalization
  updatedAt: string;
}

const PREFS_COOKIE = "rovanta_cookie_prefs";

export function setCookie(name: string, value: string, days = 180): void {
  if (typeof document === "undefined") return;
  const maxAge = Math.max(60, Math.floor(days * 86400));
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(";");
  for (const raw of parts) {
    const item = raw.trim();
    if (item.startsWith(prefix)) {
      try {
        return decodeURIComponent(item.slice(prefix.length));
      } catch {
        return item.slice(prefix.length);
      }
    }
  }
  return null;
}

export function deleteCookie(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function getCookiePreferences(): CookiePreferences | null {
  const raw = getCookie(PREFS_COOKIE);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    return {
      essential: true,
      preferences: Boolean(parsed.preferences),
      location_ai: Boolean(parsed.location_ai),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCookiePreferences(prefs: Omit<CookiePreferences, "essential" | "updatedAt">): CookiePreferences {
  const next: CookiePreferences = {
    essential: true,
    preferences: prefs.preferences,
    location_ai: prefs.location_ai,
    updatedAt: new Date().toISOString(),
  };
  setCookie(PREFS_COOKIE, JSON.stringify(next), 365);
  if (!next.preferences) {
    deleteCookie("rovanta_last_city");
    deleteCookie("rovanta_last_role");
  }
  if (!next.location_ai) {
    deleteCookie("rovanta_last_gps");
  }
  return next;
}

export function canUsePreferenceCookies(): boolean {
  const p = getCookiePreferences();
  return p ? p.preferences : true;
}

export function canUseLocationAiCookies(): boolean {
  const p = getCookiePreferences();
  return p ? p.location_ai : false;
}

export function rememberPreferredCity(city: string): void {
  if (!city || !canUsePreferenceCookies()) return;
  setCookie("rovanta_last_city", city, 90);
}

export function getRememberedCity(): string | null {
  return getCookie("rovanta_last_city");
}

export function rememberLastGps(lat: number, lng: number): void {
  if (!canUseLocationAiCookies()) return;
  setCookie("rovanta_last_gps", `${lat.toFixed(5)},${lng.toFixed(5)}`, 14);
}

export function getRememberedGps(): { lat: number; lng: number } | null {
  const raw = getCookie("rovanta_last_gps");
  if (!raw) return null;
  const [a, b] = raw.split(",").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lat: a, lng: b };
}
