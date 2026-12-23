"use client";

import React, { useMemo } from "react";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isFinderCell(r: number, c: number, n: number): boolean | null {
  const checkBox = (or: number, oc: number): boolean | null => {
    const dr = r - or;
    const dc = c - oc;
    if (dr < -1 || dr > 7 || dc < -1 || dc > 7) return null;
    if (dr === -1 || dr === 7 || dc === -1 || dc === 7) return false;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  };
  return checkBox(0, 0) ?? checkBox(0, n - 7) ?? checkBox(n - 7, 0);
}

export function QrCodeSvg({ value, size = 96, className = "" }: QrCodeSvgProps) {
  const n = 25;

  const rects = useMemo(() => {
    const out: Array<{ x: number; y: number }> = [];
    let state = hashSeed(value || "MyRydeLink");
    const nextBit = () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) % 2 === 0;
    };

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const finder = isFinderCell(r, c, n);
        let filled = false;
        if (finder !== null) {
          filled = finder;
        } else if (r === 6 || c === 6) {
          filled = (r + c) % 2 === 0;
        } else if (r >= n - 9 && r <= n - 5 && c >= n - 9 && c <= n - 5) {
          const dr = r - (n - 7);
          const dc = c - (n - 7);
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          filled = dist === 0 || dist === 2;
        } else {
          filled = nextBit();
        }
        if (filled) out.push({ x: c, y: r });
      }
    }
    return out;
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      className={className}
      role="img"
      aria-label={`Verification QR code for ${value}`}
    >
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#FFFFFF" rx={2} />
      {rects.map((cell, idx) => (
        <rect key={idx} x={cell.x} y={cell.y} width={1} height={1} fill="#0A0A0A" />
      ))}
    </svg>
  );
}
