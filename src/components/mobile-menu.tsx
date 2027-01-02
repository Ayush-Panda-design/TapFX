"use client";

import Link from "next/link";
import { useRef } from "react";

/**
 * Phone menu. A <details> element, so it opens even before JavaScript loads; the script only closes it
 * after a link is chosen (client-side navigation keeps the element on screen).
 */
export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");
  return (
    <details ref={ref} className="group lg:hidden">
      <summary
        aria-label="Menu"
        className="grid size-10 shrink-0 cursor-pointer list-none place-items-center rounded-full hover:bg-muted [&::-webkit-details-marker]:hidden"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="size-6">
          <path className="group-open:hidden" d="M4 7h16M4 12h16M4 17h16" />
          <path className="hidden group-open:block" d="M6 6l12 12M18 6L6 18" />
        </svg>
      </summary>
      <nav
        aria-label="Main"
        className="menu-drop absolute inset-x-0 top-[4.5rem] rounded-[1.75rem] border border-border bg-card p-3 shadow-[0_24px_60px_-20px_var(--warm-shadow)]"
      >
        <ul className="grid gap-1">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} onClick={close} className="block rounded-2xl px-4 py-3 font-medium hover:bg-muted">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
