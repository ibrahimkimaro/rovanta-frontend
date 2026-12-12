"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { applyAppearance, readAppearance } from "./appearance";

export type Theme = "light" | "dark";

interface ThemeCtx {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeCtx>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const a = readAppearance();
    applyAppearance(a);
    const isDark = document.documentElement.classList.contains("dark");
    setThemeState(isDark ? "dark" : "light");

    const onChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ dark?: boolean }>).detail;
      if (typeof detail?.dark === "boolean") {
        setThemeState(detail.dark ? "dark" : "light");
      }
    };
    window.addEventListener("rovanta-appearance-change", onChange);
    return () => window.removeEventListener("rovanta-appearance-change", onChange);
  }, []);

  const setTheme = (t: Theme) => {
    const current = readAppearance();
    applyAppearance({
      ...current,
      theme: t,
      tone: t === "dark" && (current.tone === "neutral" || current.tone === "warm-paper")
        ? "slate"
        : t === "light" && current.tone !== "neutral" && current.tone !== "warm-paper"
        ? "neutral"
        : current.tone,
    });
    setThemeState(t);
  };

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
