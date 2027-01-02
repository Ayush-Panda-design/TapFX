"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Brings its content in when it is reached, once. With `loop` it also pauses the animations inside while they are off
 * screen. The movement itself is in motion.css; without JavaScript the content is simply there.
 */
export function Reveal({
  as: Tag = "div",
  from = "up",
  delay = 0,
  loop,
  className,
  children,
}: {
  as?: "div" | "li" | "section";
  from?: "up" | "left" | "right" | "zoom" | "none";
  /** Milliseconds, to bring a group in one after the other. */
  delay?: number;
  loop?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        // Also when it was passed already, e.g. after a jump to a section further down.
        if (e.isIntersecting || e.boundingClientRect.top < 0) {
          el.dataset.seen = "";
          seen.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    seen.observe(el);
    const near = loop ? new IntersectionObserver(([e]) => el.toggleAttribute("data-away", !e.isIntersecting), { rootMargin: "80px" }) : null;
    near?.observe(el);
    return () => {
      seen.disconnect();
      near?.disconnect();
    };
  }, [loop]);
  return (
    <Tag
      ref={ref as never}
      data-reveal={from === "none" ? undefined : from}
      data-loop={loop ? "" : undefined}
      className={className}
      style={delay ? ({ "--delay": `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
