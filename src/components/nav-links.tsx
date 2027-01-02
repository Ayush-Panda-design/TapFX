"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The main menu's links, with the page being read marked. */
export function CurrentNavLinks({ links }: { links: { href: string; label: string }[] }) {
  return <NavList links={links} current={usePathname()} />;
}

export function NavList({ links, current }: { links: { href: string; label: string }[]; current?: string }) {
  return (
    <ul className="flex items-center gap-0.5 text-sm font-medium">
      {links.map((l) => (
        <li key={l.href}>
          <Link
            href={l.href}
            aria-current={l.href === current ? "page" : undefined}
            className="nav-line block whitespace-nowrap rounded-lg px-2.5 py-2 text-foreground/80 hover:text-foreground"
          >
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
