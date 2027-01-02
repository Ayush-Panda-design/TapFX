"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/generate", label: "Generate cards" },
  { href: "/admin/cards", label: "All cards" },
  { href: "/admin/transfer", label: "Transfer cards" },
  { href: "/admin/users?role=client", label: "Clients" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/sales", label: "Sales and expenses" },
  { href: "/admin/platforms", label: "Link platforms" },
  { href: "/admin/ai", label: "AI" },
];

/** The admin menu (guide page 30). Only shown once the area's role check has passed. */
export function AdminNav() {
  const path = usePathname();
  const role = useSearchParams().get("role");
  const current = (href: string) => {
    const [p, q] = href.split("?");
    if (p === "/admin") return path === "/admin";
    if (p === "/admin/users") return path.startsWith(p) && (q ? role === "client" : role !== "client");
    return path.startsWith(p);
  };
  return (
    <nav aria-label="Admin" className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-[1.4rem] border border-border bg-card p-1 text-sm sm:w-fit sm:flex-wrap">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={current(l.href) ? "page" : undefined}
              className={`block rounded-full px-3.5 py-1.5 whitespace-nowrap ${current(l.href) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
