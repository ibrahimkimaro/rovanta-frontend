"use client";

import React from "react";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "👏", "🙏", "🚗", "✅", "⚡", "🎉", "😮", "🤝"];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  className?: string;
}

export function EmojiPicker({ onSelect, className = "" }: EmojiPickerProps) {
  return (
    <div
      className={`grid grid-cols-6 gap-1 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl dark:border-zinc-800 dark:bg-zinc-950 ${className}`}
      role="listbox"
      aria-label="Emoji picker"
    >
      {QUICK_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onSelect(emoji)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-base transition-transform hover:scale-110 hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
