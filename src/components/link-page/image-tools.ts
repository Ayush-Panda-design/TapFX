/** Browser only. Pictures are turned into plain pixels here, so an SVG file never reaches the server as SVG. */

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That picture could not be opened."));
    img.src = src;
  });
}

/** An SVG without a size has no natural width in some browsers; draw it at a sensible size instead. */
export const naturalSize = (img: HTMLImageElement) => ({ w: img.naturalWidth || 512, h: img.naturalHeight || 512 });

export async function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const webp = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.92));
  if (webp && webp.type === "image/webp") return webp;
  const png = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!png) throw new Error("That picture could not be prepared.");
  return png;
}

/** The whole picture fitted inside w × h on a transparent square, for icons. */
export async function fitInside(file: File, w: number, h: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const n = naturalSize(img);
    const s = Math.min(w / n.w, h / n.h);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(img, (w - n.w * s) / 2, (h - n.h * s) / 2, n.w * s, n.h * s);
    return canvasBlob(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A logo picture made small enough to send with a form. It keeps a see-through background. */
export async function shrinkLogo(file: File, maxBytes: number): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const n = naturalSize(img);
    // 600 pixels are printed (lib/cards/assets.ts); some browsers can only write PNG, which is larger.
    for (const side of [1000, 700, 500, 350]) {
      const s = Math.min(1, side / Math.max(n.w, n.h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(n.w * s));
      canvas.height = Math.max(1, Math.round(n.h * s));
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await canvasBlob(canvas);
      if (blob.size <= maxBytes) return new File([blob], file.name.replace(/\.[^.]*$/, "") + (blob.type === "image/webp" ? ".webp" : ".png"), { type: blob.type });
    }
    throw new Error("That picture is too large. Try a smaller one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The same photo turned a quarter to the right. */
export async function rotateQuarter(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const n = naturalSize(img);
    // Turning is only for framing a photo: 2400 pixels are plenty, and a phone can hold them in memory.
    const s = Math.min(1, 2400 / Math.max(n.w, n.h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(n.h * s);
    canvas.height = Math.round(n.w * s);
    const ctx = canvas.getContext("2d")!;
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, 0, 0, n.w * s, n.h * s);
    const blob = await canvasBlob(canvas);
    return new File([blob], file.name, { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The pixels of a picture on this site, small, for finding its main colour. */
export async function samplePixels(src: string): Promise<Uint8ClampedArray> {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, 64, 64);
  return ctx.getImageData(0, 0, 64, 64).data;
}

export const PICTURE_TYPES = "image/png,image/jpeg,image/webp,image/svg+xml";
export const MAX_PICK_BYTES = 8_000_000;

/**
 * A phone photo (often 3 to 8 MB) made small enough to upload: at most `max` pixels on each side, as WebP or JPEG,
 * and under `maxBytes`. The server re-encodes it again, so this is only about size.
 */
export async function shrinkPhoto(file: File, max: { w: number; h: number }, maxBytes: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const n = naturalSize(img);
    for (const [scale, quality] of [[1, 0.85], [1, 0.72], [0.8, 0.7], [0.65, 0.65]] as const) {
      const s = Math.min(1, max.w / n.w, max.h / n.h) * scale;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(n.w * s);
      canvas.height = Math.round(n.h * s);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob =
        (await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality)).then((b) => (b?.type === "image/webp" ? b : null))) ??
        (await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality)));
      if (blob && blob.size <= maxBytes) return blob;
    }
    throw new Error("That photo is too large. Try a smaller one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
