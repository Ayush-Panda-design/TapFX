"use client";

import { useEffect, useRef, useState } from "react";

const TOPICS = ["Service", "Quality", "Price", "Staff", "Cleanliness", "Waiting time"];
const PICKS = [1, 0];
const DRAFT = "Really good coffee and quick service. We sat by the window and nobody rushed us. I'll come back with friends.";

/** Plays the review helper once it is in view: two topics are picked, a draft is written, the guest takes over. */
export function AiDemo() {
  const ref = useRef<HTMLDivElement>(null);
  // Starts finished, so that the example is complete without JavaScript or with "reduce motion" on.
  const [picked, setPicked] = useState(PICKS.length);
  const [typed, setTyped] = useState(DRAFT.length);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setPicked(0);
        setTyped(0);
        PICKS.forEach((_, i) => later(500 + i * 550, () => setPicked(i + 1)));
        for (let n = 1; n <= DRAFT.length; n++) later(2000 + n * 32, () => setTyped(n));
      },
      { threshold: 0.45 },
    );
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [run]);

  const done = typed === DRAFT.length;
  return (
    <div ref={ref} className="rounded-[2rem] border border-border bg-card p-5 shadow-2xl sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-xl">Help me write</p>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Example</span>
      </div>
      <p className="mt-4 text-sm font-semibold">What was good?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {TOPICS.map((t, i) => {
          const on = PICKS.indexOf(i) > -1 && PICKS.indexOf(i) < picked;
          return (
            <span key={t} className={`rounded-full border-2 border-primary px-4 py-1.5 text-sm font-medium transition duration-300 ${on ? "scale-105 bg-primary text-primary-foreground" : ""}`}>
              {on && "✓ "}
              {t}
            </span>
          );
        })}
      </div>
      <p className="mt-5 text-sm font-semibold">
        Your review <span className="font-normal text-muted-foreground">Edit it in your own words.</span>
      </p>
      {/* The full text is always there for screen readers, and keeps the box from growing. */}
      <div className="relative mt-2 rounded-2xl border-2 border-primary/40 bg-background p-4">
        <p className="opacity-0">{DRAFT}</p>
        <p aria-hidden className="absolute inset-0 p-4">
          {DRAFT.slice(0, typed)}
          {!done && <span className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[0.2em] animate-pulse bg-primary" />}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className={`rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition duration-500 ${done ? "" : "opacity-40"}`}>Copy and open Google</span>
        <button type="button" onClick={() => setRun((r) => r + 1)} className="press rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-muted">
          Play again
        </button>
      </div>
    </div>
  );
}
