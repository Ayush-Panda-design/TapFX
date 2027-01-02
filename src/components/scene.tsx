import { useId, type CSSProperties, type ReactNode } from "react";
import { Reveal } from "./motion/reveal";

/**
 * The look of the public pages: soft cream shapes, a crimson circle, and the cards on a round stand. Everything here is
 * decoration in the colours of globals.css, so it changes with the light and dark theme.
 */

/** The edge between two sections: a soft wave in the colour of the next one (or, with `flip`, of the one before). */
export function Curve({ colour = "background", flip, className = "" }: { colour?: "background" | "sand"; flip?: boolean; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 90"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-x-0 -z-10 h-10 w-full sm:h-[4.5rem] print:hidden ${flip ? "-top-px rotate-180" : "-bottom-px"} ${className}`}
    >
      <path d="M0 62C240 96 470 20 760 26s420 62 680 18v46H0z" fill={`var(--${colour})`} />
    </svg>
  );
}

/** The shapes behind the top of a page. */
export function SceneShapes({ next = "background" }: { next?: "background" | "sand" }) {
  const id = useId();
  return (
    <Reveal from="none" loop className="pointer-events-none absolute inset-0 -z-10">
      <svg aria-hidden viewBox="0 0 1000 900" className="absolute bottom-0 right-0 h-full w-auto max-w-none">
        <defs>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--wave)" />
            <stop offset="1" stopColor="var(--wave)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}b`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="var(--wave)" stopOpacity="0.2" />
            <stop offset="1" stopColor="var(--wave)" />
          </linearGradient>
          <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--crimson)" />
            <stop offset="1" stopColor="var(--wine)" />
          </linearGradient>
        </defs>
        <path d="M420 0C400 110 330 190 300 420h700V0z" fill={`url(#${id}a)`} opacity="0.75" />
        <circle cx="1060" cy="400" r="290" fill={`url(#${id}b)`} opacity="0.85" className="sway" />
        <path d="M380 900c180-90 420-60 640-230v250H380z" fill={`url(#${id}b)`} className="sway-slow" />
        <path d="M660 905c90-90 190-130 360-142v160H660z" fill={`url(#${id}c)`} className="sway" />
        <path d="M812 540c70-44 104-70 200-106" pathLength={1} className="draw-once max-lg:hidden" stroke="var(--primary-ink)" strokeWidth="1.5" fill="none" opacity="0.7" />
      </svg>
      <svg aria-hidden viewBox="0 0 1000 900" className="absolute bottom-0 left-0 h-full w-auto max-w-none">
        <defs>
          <linearGradient id={`${id}d`}>
            <stop offset="0" stopColor="var(--wave)" />
            <stop offset="1" stopColor="var(--wave)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M-20 640c160 100 320 145 640 132v148H-20z" fill={`url(#${id}d)`} className="sway-slow" />
        <path d="M-10 500c76 52 124 120 129 206" pathLength={1} className="draw-once max-lg:hidden" stroke="var(--primary-ink)" strokeWidth="1.2" fill="none" opacity="0.55" />
        <path d="M119 700l2.6 7.4L129 710l-7.4 2.6L119 720l-2.6-7.4L109 710l7.4-2.6z" fill="var(--primary-ink)" className="twinkle max-lg:hidden" />
      </svg>
      <Curve colour={next} className="!z-0" />
    </Reveal>
  );
}

/** The round stand. Cards are placed on it with `absolute` and a bottom of about 16% of the scene. */
export function Stand() {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 730 170" className="absolute bottom-0 left-[1%] h-auto w-[98%] overflow-visible">
      <defs>
        <linearGradient id={`${id}s`}>
          <stop offset="0" stopColor="var(--stand-side)" />
          <stop offset="0.35" stopColor="var(--stand-top)" />
          <stop offset="0.7" stopColor="var(--stand-side)" />
          <stop offset="1" stopColor="var(--stand-side)" />
        </linearGradient>
        <radialGradient id={`${id}t`} cx="0.45" cy="0.3" r="0.8">
          <stop offset="0" stopColor="var(--stand-top)" />
          <stop offset="1" stopColor="var(--stand-side)" stopOpacity="0.75" />
        </radialGradient>
        <radialGradient id={`${id}u`}>
          <stop offset="0" stopColor="var(--warm-shadow)" />
          <stop offset="1" stopColor="var(--warm-shadow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="365" cy="134" rx="410" ry="36" fill={`url(#${id}u)`} />
      <path d="M5 46v44c0 30 160 52 360 52s360-22 360-52V46z" fill={`url(#${id}s)`} />
      <ellipse cx="365" cy="46" rx="360" ry="42" fill="var(--stand-top)" />
      <ellipse cx="365" cy="46" rx="360" ry="42" fill={`url(#${id}t)`} />
      <ellipse cx="365" cy="48" rx="300" ry="28" fill={`url(#${id}u)`} opacity="0.8" />
    </svg>
  );
}

/** The crimson circle, the thin orbit with its dot, and the floating NFC tile that sends out waves. */
export function Around({ tile }: { tile: string }) {
  return (
    <div aria-hidden>
      <div className="glow-disc absolute -right-[4%] top-[19%] aspect-square w-[46%] rounded-full" />
      <div className="orbit absolute -left-[3%] top-[6%] aspect-square w-[92%] rounded-full">
        <span className="orbit-dot absolute inset-0">
          <span className="absolute left-1/2 top-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-crimson" />
        </span>
      </div>
      <div className={`absolute aspect-square w-[13%] ${tile}`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="ring-out absolute inset-0 rounded-[26%] border border-crimson" style={{ "--i": i } as CSSProperties} />
        ))}
        <div className="float grid size-full place-items-center rounded-[26%] bg-card text-primary shadow-[0_18px_40px_-12px_var(--warm-shadow)]" style={{ "--r": "14deg" } as CSSProperties}>
          <WavesIcon className="w-[56%]" />
        </div>
      </div>
    </div>
  );
}

export function WavesIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden className={className}>
      <path d="M4.5 14.5a5 5 0 0 0 0-5" opacity="0.95" />
      <path d="M8.7 17.3a10 10 0 0 0 0-10.6" />
      <path d="M13 20a15 15 0 0 0 0-16" />
      <path d="M17.3 22.4a20 20 0 0 0 0-20.8" />
    </svg>
  );
}

/** A title with one part in crimson italics: "Talk to *TapFX*". */
export function Accent({ text }: { text: string }): ReactNode {
  return text.split("*").map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));
}
