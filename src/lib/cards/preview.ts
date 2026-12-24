import type { CardLayout } from "./layout";

const f = (n: number) => String(Math.round(n * 1000) / 1000);
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/**
 * The card as an SVG (units: mm), for the on-screen preview. Text is escaped and colours are validated hex, so
 * nothing from a customer reaches the markup raw. `showTrim` draws the cut line.
 */
export function layoutToSvg(l: CardLayout, { showTrim = true, artHref }: { showTrim?: boolean; artHref?: (src: string) => string } = {}): string {
  let body = "";
  for (const it of l.items) {
    switch (it.t) {
      case "art": {
        const href = esc(artHref ? artHref(it.src) : it.src);
        const c = it.crop;
        // Under it, the artwork stretched over the bleed (the PDF mirrors the edges there instead; it is cut off).
        body += `<image href="${href}" x="0" y="0" width="${f(l.w)}" height="${f(l.h)}" preserveAspectRatio="xMidYMid slice"/>`;
        body += `<svg x="${f(it.x)}" y="${f(it.y)}" width="${f(it.w)}" height="${f(it.h)}" viewBox="${f(c.left)} ${f(c.top)} ${f(c.width)} ${f(c.height)}" preserveAspectRatio="none"><image href="${href}" width="${it.iw}" height="${it.ih}"/></svg>`;
        break;
      }
      case "rect":
        body += `<rect x="${f(it.x)}" y="${f(it.y)}" width="${f(it.w)}" height="${f(it.h)}" rx="${f(it.r)}" fill="${it.fill}"/>`;
        break;
      case "logo":
        body += `<image href="${esc(it.href)}" x="${f(it.x)}" y="${f(it.y)}" width="${f(it.w)}" height="${f(it.h)}" preserveAspectRatio="xMidYMid meet"/>`;
        break;
      case "text":
        body += `<text x="${f(it.x)}" y="${f(it.y)}" font-size="${f(it.size)}" font-family="Helvetica, Arial, sans-serif" font-weight="${it.bold ? 700 : 400}" text-anchor="${it.align ?? "middle"}" fill="${it.fill}">${esc(it.text)}</text>`;
        break;
      case "qr": {
        const q = it.parts;
        const k = it.size / q.total;
        const logo = q.logo
          ? `<rect x="${f(q.logo.x - 0.6)}" y="${f(q.logo.y - 0.6)}" width="${f(q.logo.side + 1.2)}" height="${f(q.logo.side + 1.2)}" rx="1" fill="${q.bg}"/>` +
            `<image href="${esc(q.logo.href)}" x="${f(q.logo.x)}" y="${f(q.logo.y)}" width="${f(q.logo.side)}" height="${f(q.logo.side)}" preserveAspectRatio="xMidYMid meet"/>`
          : "";
        body +=
          `<g transform="translate(${f(it.x)} ${f(it.y)}) scale(${k})">` +
          `<rect width="${q.total}" height="${q.total}" fill="${q.bg}"/>` +
          `<path d="${q.dots}" fill="${q.fg}"/>` +
          `<path d="${q.frames.map((e) => e.outer + e.inner).join("")}" fill="${q.eyeColor}" fill-rule="evenodd"/>` +
          `<path d="${q.balls}" fill="${q.eyeColor}"/>` +
          logo +
          `</g>`;
        break;
      }
    }
  }
  const t = l.trim;
  // The bleed, shaded, and the cut line (CR80 cards have 3.18 mm round corners).
  const trimLine = showTrim
    ? `<path d="M0 0H${f(l.w)}V${f(l.h)}H0Z M${f(t.x)} ${f(t.y)}V${f(t.y + t.h)}H${f(t.x + t.w)}V${f(t.y)}Z" fill="#ffffff" fill-opacity="0.55" fill-rule="evenodd"/>` +
      `<rect x="${f(t.x)}" y="${f(t.y)}" width="${f(t.w)}" height="${f(t.h)}" rx="${t.w < 60 ? 3.18 : 2}" fill="none" stroke="#ff2d55" stroke-width="0.25" stroke-dasharray="1 0.8"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(l.w)} ${f(l.h)}" shape-rendering="geometricPrecision">${body}${trimLine}</svg>`;
}
