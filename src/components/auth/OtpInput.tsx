"use client";

import React, { useEffect, useRef } from "react";

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  ariaLabel?: string;
  shakeKey?: number;
}

export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  disabled = false,
  error = false,
  autoFocus = false,
  ariaLabel = "6-digit verification code",
  shakeKey = 0,
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const compact = value.replace(/\D/g, "").slice(0, length);

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(length - 1, index));
    const el = inputsRef.current[clamped];
    if (!el) return;
    el.focus();
    el.select();
  };

  useEffect(() => {
    if (!autoFocus || disabled) return;
    const id = window.setTimeout(() => focusBox(Math.min(compact.length, length - 1)), 90);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus, disabled]);

  const commit = (nextValue: string) => {
    const clean = nextValue.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    if (clean.length === length) {
      onComplete?.(clean);
    }
  };

  const handleChange = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, "");
    if (!typed) {
      // Allow clearing a box on mobile keyboards that emit empty onChange instead of Backspace
      if (index < compact.length) {
        const cells = compact.split("");
        cells.splice(index, 1);
        commit(cells.join(""));
      }
      return;
    }

    // If user typed into a box that already held a digit (e.g. "5" -> "58"), keep the newly entered digit(s)
    const existingDigit = compact[index] ?? "";
    const effective =
      typed.length === 2 && existingDigit && typed.startsWith(existingDigit)
        ? typed.slice(1)
        : typed;

    const cells = compact.split("");
    const start = Math.min(index, cells.length);
    const chars = effective.split("");
    for (let offset = 0; offset < chars.length; offset += 1) {
      const target = start + offset;
      if (target >= length) break;
      cells[target] = chars[offset];
    }
    const nextValue = cells.join("").slice(0, length);
    commit(nextValue);
    if (nextValue.length < length) {
      focusBox(nextValue.length);
    } else {
      inputsRef.current[length - 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      const cells = compact.split("");
      if (index < cells.length) {
        cells.splice(index, 1);
        commit(cells.join(""));
        focusBox(index);
      } else if (cells.length > 0) {
        cells.pop();
        commit(cells.join(""));
        focusBox(cells.length);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusBox(index + 1);
    } else if (e.key === "Delete") {
      e.preventDefault();
      if (index < compact.length) {
        const cells = compact.split("");
        cells.splice(index, 1);
        commit(cells.join(""));
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    const nextValue = pasted.slice(0, length);
    commit(nextValue);
    focusBox(Math.min(nextValue.length, length - 1));
  };

  return (
    <div
      key={shakeKey}
      role="group"
      aria-label={ariaLabel}
      className={`flex items-center justify-center gap-2 sm:gap-2.5 ${error ? "otp-shake" : ""}`}
    >
      {Array.from({ length }).map((_, index) => {
        const digit = compact[index] ?? "";
        return (
          <input
            key={index}
            ref={(el) => {
              inputsRef.current[index] = el;
            }}
            value={digit}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.currentTarget.select()}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={disabled}
            aria-label={`Digit ${index + 1} of ${length}`}
            className={`h-14 w-11 rounded-2xl border bg-white/90 text-center font-mono text-2xl font-semibold tracking-normal caret-transparent shadow-[0_1px_2px_rgba(0,0,0,0.04)] outline-none transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-900/80 sm:h-16 sm:w-[3.35rem] sm:text-[26px] ${
              error
                ? "border-rose-400 text-rose-600 ring-2 ring-rose-400/25 dark:border-rose-500 dark:text-rose-300"
                : digit
                ? "border-[#0A0A0A] text-[#0A0A0A] shadow-[0_6px_18px_rgba(0,0,0,0.08)] dark:border-white dark:text-white dark:shadow-[0_6px_18px_rgba(255,255,255,0.06)]"
                : "border-neutral-200 text-[#0A0A0A] dark:border-zinc-700 dark:text-white"
            } ${
              compact.length === length && !error
                ? "border-amber-500/80 ring-2 ring-amber-400/20 dark:border-amber-400/80"
                : ""
            } focus:border-[#0A0A0A] focus:ring-2 focus:ring-[#0A0A0A]/15 dark:focus:border-white dark:focus:ring-white/20`}
          />
        );
      })}
    </div>
  );
}
