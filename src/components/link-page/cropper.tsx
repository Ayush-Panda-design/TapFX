"use client";

/* eslint-disable @next/next/no-img-element -- a local file being cropped, never sent anywhere as it is */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui";
import { canvasBlob, loadImage, naturalSize } from "./image-tools";

/**
 * "Upload and crop" (guide page 27): drag to move the picture, slide to zoom, then the visible part is drawn at
 * `out` size. Zooming out below "fill" leaves transparent room around a wide logo instead of cutting it.
 */
export function Cropper({ file, aspect, out, round, onDone, onCancel }: { file: File; aspect: number; out: { w: number; h: number }; round?: boolean; onDone: (b: Blob) => void; onCancel: () => void }) {
  const [picture, setPicture] = useState<{ el: HTMLImageElement; url: string } | null>(null);
  const img = picture?.el ?? null;
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  // The address is made here, not once per component: React may run this twice, and each run needs its own.
  useEffect(() => {
    let live = true;
    const url = URL.createObjectURL(file);
    loadImage(url).then((el) => live && setPicture({ el, url }), () => live && setError("That picture could not be opened. Use a PNG, JPG or SVG file."));
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const n = img ? naturalSize(img) : { w: 1, h: 1 };
  // Sizes as fractions of the frame width, so the same numbers work for the preview and for the output.
  const frameH = 1 / aspect;
  const cover = Math.max(1 / n.w, frameH / n.h);
  const contain = Math.min(1 / n.w, frameH / n.h);
  const minZoom = contain / cover;
  const s = cover * zoom;
  const dispW = n.w * s;
  const dispH = n.h * s;

  const onDown = (e: PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    const fw = frame.current?.clientWidth ?? 1;
    if (!d) return;
    const lim = (v: number, room: number) => Math.max(-Math.abs(room) / 2, Math.min(Math.abs(room) / 2, v));
    setPos({ x: lim(d.px + (e.clientX - d.x) / fw, dispW - 1), y: lim(d.py + (e.clientY - d.y) / fw, dispH - frameH) });
  };

  const done = async () => {
    if (!img) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = out.w;
      canvas.height = out.h;
      const k = out.w; // output pixels per frame width
      const left = 0.5 + pos.x - dispW / 2;
      const top = frameH / 2 + pos.y - dispH / 2;
      canvas.getContext("2d")!.drawImage(img, left * k, top * k, dispW * k, dispH * k);
      onDone(await canvasBlob(canvas));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That picture could not be prepared.");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-border p-3">
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : (
        <>
          <div
            ref={frame}
            className="relative w-full cursor-grab touch-none overflow-hidden rounded-lg bg-[repeating-conic-gradient(#d4d4d8_0_25%,#fff_0_50%)] bg-[length:16px_16px] active:cursor-grabbing"
            style={{ aspectRatio: aspect }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            {picture && (
              <img
                src={picture.url}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none select-none"
                style={{ width: `${dispW * 100}%`, left: `${(0.5 + pos.x - dispW / 2) * 100}%`, top: `${((frameH / 2 + pos.y - dispH / 2) / frameH) * 100}%` }}
              />
            )}
            {round && <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" />}
          </div>
          <label className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">Zoom</span>
            <input type="range" min={Math.min(minZoom, 1)} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[var(--primary)]" aria-label="Zoom" />
          </label>
          <p className="text-xs text-muted-foreground">Drag the picture to move it.</p>
        </>
      )}
      <div className="flex gap-2">
        <Button type="button" onClick={done} disabled={!img || busy}>
          {busy ? "Saving…" : "Use this"}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
