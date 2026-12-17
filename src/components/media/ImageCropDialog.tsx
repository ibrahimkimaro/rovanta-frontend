"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Loader2, Move, RotateCcw, Sparkles, X, ZoomIn, ZoomOut } from "lucide-react";

interface ImageCropDialogProps {
  file: File | null;
  shape?: "circle" | "landscape";
  title?: string;
  onCancel: () => void;
  onConfirm: (optimizedFile: File) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Interactive Crop, Align & HD WebP Compression Dialog.
 * Turns 4-8 MB raw camera photos into razor-sharp ~120-240 KB WebP assets
 * for instant loading on mobile networks & minimal Cloudflare R2 storage usage.
 */
export function ImageCropDialog({
  file,
  shape = "landscape",
  title,
  onCancel,
  onConfirm,
}: ImageCropDialogProps) {
  const isCircle = shape === "circle";
  const outputWidth = isCircle ? 640 : 1600;
  const outputHeight = isCircle ? 640 : 1000;
  const aspect = outputWidth / outputHeight;

  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!file) {
      setImgSrc(null);
      setNaturalSize(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file || !imgSrc) return null;

  const clampOffset = (nx: number, ny: number, z: number) => {
    const frame = frameRef.current;
    if (!frame || !naturalSize) return { x: nx, y: ny };
    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    const imgAspect = naturalSize.w / naturalSize.h;
    let baseW = fw;
    let baseH = fh;
    if (imgAspect > aspect) {
      baseH = fh;
      baseW = fh * imgAspect;
    } else {
      baseW = fw;
      baseH = fw / imgAspect;
    }
    const maxX = Math.max(0, (baseW * z - fw) / 2);
    const maxY = Math.max(0, (baseH * z - fh) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const startDrag = (clientX: number, clientY: number) => {
    setDragging(true);
    dragStartRef.current = { x: clientX, y: clientY, ox: offset.x, oy: offset.y };
  };

  const moveDrag = (clientX: number, clientY: number) => {
    if (!dragging) return;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy, zoom));
  };

  const endDrag = () => setDragging(false);

  const handleZoomChange = (nextZoom: number) => {
    const z = Math.max(1, Math.min(3, nextZoom));
    setZoom(z);
    setOffset((prev) => clampOffset(prev.x, prev.y, z));
  };

  const handleExport = async () => {
    const img = imgRef.current;
    const frame = frameRef.current;
    if (!img || !frame || !naturalSize) return;
    setProcessing(true);
    try {
      const fw = frame.clientWidth;
      const fh = frame.clientHeight;
      const imgAspect = naturalSize.w / naturalSize.h;
      let baseW = fw;
      let baseH = fh;
      if (imgAspect > aspect) {
        baseH = fh;
        baseW = fh * imgAspect;
      } else {
        baseW = fw;
        baseH = fw / imgAspect;
      }

      const drawnW = baseW * zoom;
      const drawnH = baseH * zoom;
      const imgLeft = (fw - drawnW) / 2 + offset.x;
      const imgTop = (fh - drawnH) / 2 + offset.y;

      // Map visible crop frame back to source pixels
      const scaleX = naturalSize.w / drawnW;
      const scaleY = naturalSize.h / drawnH;
      const sx = Math.max(0, -imgLeft * scaleX);
      const sy = Math.max(0, -imgTop * scaleY);
      const sw = Math.min(naturalSize.w - sx, fw * scaleX);
      const sh = Math.min(naturalSize.h - sy, fh * scaleY);

      const canvas = document.createElement("canvas");
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outputWidth, outputHeight);

      // Export crisp HD WebP (falls back to JPEG if browser lacks WebP encoding)
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", isCircle ? 0.86 : 0.84)
      );
      const finalBlob =
        blob && blob.type === "image/webp"
          ? blob
          : await new Promise<Blob | null>((resolve) =>
              canvas.toBlob((b) => resolve(b), "image/jpeg", 0.86)
            );
      if (!finalBlob) throw new Error("Could not compress image");

      const ext = finalBlob.type === "image/webp" ? ".webp" : ".jpg";
      const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
      const outFile = new File([finalBlob], `${baseName}${ext}`, {
        type: finalBlob.type,
        lastModified: Date.now(),
      });
      onConfirm(outFile);
    } catch {
      onConfirm(file);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
      onTouchEnd={endDrag}
      onTouchMove={(e) => {
        if (e.touches[0]) moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0A0A0A] dark:text-white">
              {title || (isCircle ? "Align & Crop Profile Photo" : "Align & Optimize Vehicle Photo")}
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-zinc-400">
              <Sparkles className="h-3 w-3 text-emerald-600" />
              Original {formatBytes(file.size)} → auto-compressed to HD WebP (~120–240 KB)
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Crop Viewport */}
        <div className="flex flex-col items-center bg-neutral-950 px-5 py-6">
          <div
            ref={frameRef}
            onMouseDown={(e) => {
              e.preventDefault();
              startDrag(e.clientX, e.clientY);
            }}
            onTouchStart={(e) => {
              if (e.touches[0]) startDrag(e.touches[0].clientX, e.touches[0].clientY);
            }}
            className={`relative overflow-hidden border-2 border-white/85 bg-black shadow-2xl select-none ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            } ${
              isCircle
                ? "h-64 w-64 rounded-full"
                : "aspect-[16/10] w-full max-w-[440px] rounded-2xl"
            }`}
          >
            <img
              ref={imgRef}
              src={imgSrc}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className="pointer-events-none h-full w-full object-cover"
            />
            {/* Rule-of-thirds alignment grid */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/30" />
              ))}
            </div>
          </div>

          <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
            <Move className="h-3.5 w-3.5" /> Drag image to align · Pinch/slide below to zoom
          </p>
        </div>

        {/* Controls */}
        <div className="space-y-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <ZoomOut className="h-4 w-4 shrink-0 text-neutral-500" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              aria-label="Zoom level"
              className="h-1.5 flex-1 cursor-pointer accent-[#0A0A0A] dark:accent-white"
            />
            <ZoomIn className="h-4 w-4 shrink-0 text-neutral-500" />
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              title="Reset alignment"
              className="rounded-lg border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={onCancel}
              className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={processing || !naturalSize}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-white hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {processing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {processing ? "Optimizing HD WebP..." : "Crop & Upload HD"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
