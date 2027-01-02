"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * "How one tap works". On a computer the drawing stays in view and changes with the step being read; on a phone every
 * step has its own drawing.
 */
export function TapStory({ steps }: { steps: { title: string; text: string; scene: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(items.indexOf(e.target));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="lg:grid lg:grid-cols-2 lg:gap-16">
      <div aria-hidden className="hidden lg:block">
        <div className="sticky top-28 grid rounded-[2rem] border border-white/10 bg-white/5 p-8 backdrop-blur">
          {steps.map((s, i) => (
            <div key={s.title} data-loop data-away={i === active ? undefined : ""} className={`col-start-1 row-start-1 transition duration-500 ${i === active ? "opacity-100" : i < active ? "-translate-y-8 scale-95 opacity-0" : "translate-y-8 scale-95 opacity-0"}`}>
              {s.scene}
            </div>
          ))}
          <div className="mt-6 flex justify-center gap-2">
            {steps.map((s, i) => (
              <span key={s.title} className={`h-1.5 rounded-full transition-all duration-500 ${i === active ? "w-10 bg-sky-blue" : "w-3 bg-white/25"}`} />
            ))}
          </div>
        </div>
      </div>
      <ol ref={list} className="space-y-6 lg:space-y-0">
        {steps.map((s, i) => (
          <li key={s.title} className={`transition-opacity duration-500 lg:flex lg:min-h-[58vh] lg:flex-col lg:justify-center ${i === active ? "" : "story-dim"}`}>
            <div className="mb-5 rounded-3xl border border-white/10 bg-white/5 p-4 lg:hidden">{s.scene}</div>
            <p className="font-display text-6xl text-sky-blue lg:text-8xl">{i + 1}</p>
            <h3 className="mt-2 font-display text-3xl lg:text-4xl">{s.title}</h3>
            <p className="mt-3 max-w-md text-lg text-white/75">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
