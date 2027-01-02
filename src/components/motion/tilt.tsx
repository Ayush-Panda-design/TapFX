"use client";

import type { PointerEvent, ReactNode } from "react";

/** Leans towards the mouse, like a card held in the hand. Touch screens are left alone: it would fight scrolling. */
export function Tilt({ max = 10, className = "", children }: { max?: number; className?: string; children: ReactNode }) {
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    const s = (e.currentTarget.firstElementChild as HTMLElement).style;
    s.setProperty("--ry", `${(x * 2 * max).toFixed(1)}deg`);
    s.setProperty("--rx", `${(-y * 2 * max).toFixed(1)}deg`);
  }
  function rest(e: PointerEvent<HTMLDivElement>) {
    const s = (e.currentTarget.firstElementChild as HTMLElement).style;
    s.removeProperty("--rx");
    s.removeProperty("--ry");
  }
  return (
    <div onPointerMove={move} onPointerLeave={rest} className={className}>
      <div className="tilt">{children}</div>
    </div>
  );
}
