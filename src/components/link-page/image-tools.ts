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
