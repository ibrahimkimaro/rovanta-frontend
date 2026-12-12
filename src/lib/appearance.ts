"use client";

export type ThemeChoice = "light" | "dark" | "system";
export type ToneId = "neutral" | "warm-paper" | "slate" | "olbongo" | "espresso" | "midnight";
export type AccentId =
  | "graphite"
  | "brass"
  | "emerald"
  | "berry"
  | "sky"
  | "ocean"
  | "forest"
  | "cocoa"
  | "plum"
  | "clay"
  | "custom";
export type GlassId = "clean" | "frosted" | "liquid";
export type TextSize = "small" | "default" | "large" | "xlarge";

const KEY = {
  theme: "rovanta-appearance-theme",
  tone: "rovanta-appearance-tone",
  accent: "rovanta-appearance-accent",
  custom: "rovanta-appearance-custom",
  glass: "rovanta-appearance-glass",
  text: "rovanta-appearance-text",
  motion: "rovanta-appearance-motion",
  contrast: "rovanta-appearance-contrast",
  sync: "rovanta-appearance-sync",
};

export const TEXT_SIZES: { id: TextSize; label: string; scale: number }[] = [
  { id: "small", label: "Small", scale: 0.92 },
  { id: "default", label: "Default", scale: 1 },
  { id: "large", label: "Large", scale: 1.08 },
  { id: "xlarge", label: "Extra large", scale: 1.16 },
];

export const TONES: {
  id: ToneId;
  label: string;
  hint: string;
  theme: "light" | "dark";
  page: string;
  card: string;
  line: string;
}[] = [
  { id: "neutral", label: "Neutral", hint: "Clean studio white", theme: "light", page: "#fafafa", card: "#ffffff", line: "#e5e7eb" },
  { id: "warm-paper", label: "Warm Sand", hint: "Soft reading light", theme: "light", page: "#f3eee4", card: "#fdfbf7", line: "#e2dccf" },
  { id: "slate", label: "Soft Slate", hint: "Eye-comfort dark", theme: "dark", page: "#121316", card: "#191b20", line: "#292a30" },
  { id: "olbongo", label: "Olbongo Dark", hint: "Emerald charcoal", theme: "dark", page: "#0a0f0d", card: "#111814", line: "#1c2720" },
  { id: "espresso", label: "Warm Espresso", hint: "Cozy warm dark", theme: "dark", page: "#161311", card: "#1f1a17", line: "#2f2723" },
  { id: "midnight", label: "Midnight Navy", hint: "Deep night blue", theme: "dark", page: "#0c1017", card: "#131822", line: "#212938" },
];

export const ACCENTS: { id: Exclude<AccentId, "custom">; label: string; ink: string }[] = [
  { id: "graphite", label: "Graphite", ink: "#0A0A0A" },
  { id: "emerald", label: "Emerald Trust", ink: "#0a7854" },
  { id: "brass", label: "Signature Gold", ink: "#836919" },
  { id: "sky", label: "Safari Sky", ink: "#0a73a3" },
  { id: "ocean", label: "Zanzibar Ocean", ink: "#0f3d5e" },
  { id: "forest", label: "Serengeti Forest", ink: "#1f4d36" },
  { id: "berry", label: "Electric Berry", ink: "#a8384a" },
  { id: "cocoa", label: "Kilimanjaro Cocoa", ink: "#4a3426" },
  { id: "plum", label: "Royal Plum", ink: "#4b2a5a" },
  { id: "clay", label: "Savanna Clay", ink: "#8a3b25" },
];

export const GLASS: { id: GlassId; label: string; hint: string }[] = [
  { id: "clean", label: "Clean solid", hint: "Matte card with a crisp hairline edge" },
  { id: "frosted", label: "Frosted glass", hint: "Translucent surface with soft blur" },
  { id: "liquid", label: "Liquid glass", hint: "Deep blur with luminous rim" },
];

export interface Appearance {
  theme: ThemeChoice;
  tone: ToneId;
  accent: AccentId;
  custom: string;
  glass: GlassId;
  text: TextSize;
  motion: "system" | "reduce";
  contrast: "default" | "more";
}

export const DEFAULT_APPEARANCE: Appearance = {
  theme: "light",
  tone: "neutral",
  accent: "graphite",
  custom: "#0a7854",
  glass: "clean",
  text: "default",
  motion: "system",
  contrast: "default",
};

function get(k: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
}

function put(k: string, v: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (v === null) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, v);
  } catch {
    // ignore
  }
}

export function readAppearance(): Appearance {
  const legacyTheme = get("rovanta_theme");
  const theme = get(KEY.theme) || legacyTheme;
  const tone = get(KEY.tone);
  const accent = get(KEY.accent);
  const glass = get(KEY.glass);
  const text = get(KEY.text);
  return {
    theme: theme === "dark" || theme === "system" ? theme : "light",
    tone: TONES.some((t) => t.id === tone) ? (tone as ToneId) : "neutral",
    accent: accent === "custom" || ACCENTS.some((a) => a.id === accent) ? (accent as AccentId) : "graphite",
    custom: /^#[0-9a-f]{6}$/i.test(get(KEY.custom) ?? "") ? get(KEY.custom)! : "#0a7854",
    glass: glass === "frosted" || glass === "liquid" ? glass : "clean",
    text: TEXT_SIZES.some((t) => t.id === text) ? (text as TextSize) : "default",
    motion: get(KEY.motion) === "reduce" ? "reduce" : "system",
    contrast: get(KEY.contrast) === "more" ? "more" : "default",
  };
}

export function applyAppearance(a: Appearance): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const dark =
    a.theme === "dark" ||
    (a.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  put(KEY.theme, a.theme);
  put("rovanta_theme", dark ? "dark" : "light");
  root.classList.toggle("dark", dark);

  const tone = a.tone === "neutral" ? null : a.tone;
  put(KEY.tone, tone);
  if (tone) root.setAttribute("data-palette", tone);
  else root.removeAttribute("data-palette");

  const accentHex =
    a.accent === "custom"
      ? readable(a.custom).color
      : ACCENTS.find((item) => item.id === a.accent)?.ink || "#0A0A0A";
  put(KEY.accent, a.accent === "graphite" ? null : a.accent);
  put(KEY.custom, a.custom);
  if (a.accent === "graphite") {
    root.removeAttribute("data-accent");
    root.style.removeProperty("--rv-accent");
  } else {
    root.setAttribute("data-accent", a.accent);
    root.style.setProperty("--rv-accent", accentHex);
  }

  put(KEY.glass, a.glass === "clean" ? null : a.glass);
  if (a.glass === "clean") root.removeAttribute("data-glass");
  else root.setAttribute("data-glass", a.glass);

  const flags: [keyof typeof KEY, string, string | null][] = [
    ["text", "data-text", a.text === "default" ? null : a.text],
    ["motion", "data-motion", a.motion === "reduce" ? "reduce" : null],
    ["contrast", "data-contrast", a.contrast === "more" ? "more" : null],
  ];
  for (const [k, attr, v] of flags) {
    put(KEY[k], v);
    if (v) root.setAttribute(attr, v);
    else root.removeAttribute(attr);
  }

  window.dispatchEvent(new CustomEvent("rovanta-appearance-change", { detail: { dark, appearance: a } }));
}

export function syncEnabled(): boolean {
  return get(KEY.sync) !== "off";
}

export function setSyncEnabled(on: boolean): void {
  put(KEY.sync, on ? null : "off");
}

// ---- WCAG contrast check for custom accent colors ----
export const MIN_CONTRAST = 4.5;
const LIGHT_SURFACES = ["#fafafa", "#f3eee4"];

function channels(hex: string): [number, number, number] {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#0a7854";
  const n = parseInt(clean.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function toHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function readable(hex: string): { color: string; ratio: number; adjusted: boolean } {
  const safe = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#0a7854";
  const minOnLight = (c: string) => Math.min(...LIGHT_SURFACES.map((bg) => contrastRatio(c, bg)));
  const startRatio = minOnLight(safe);
  if (startRatio >= MIN_CONTRAST) {
    return { color: safe, ratio: startRatio, adjusted: false };
  }
  const [r, g, b] = channels(safe);
  let factor = 0.92;
  let best = safe;
  for (let i = 0; i < 24; i++) {
    best = toHex(r * factor, g * factor, b * factor);
    const ratio = minOnLight(best);
    if (ratio >= MIN_CONTRAST) {
      return { color: best, ratio, adjusted: true };
    }
    factor *= 0.88;
  }
  return { color: best, ratio: minOnLight(best), adjusted: true };
}
