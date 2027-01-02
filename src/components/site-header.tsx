import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/(auth)/actions";
import { BRAND, CONTACT, LOGO } from "@/lib/brand";
import { homeFor } from "@/lib/roles";
import { getUser } from "@/lib/session";
import { MobileMenu } from "./mobile-menu";
import { CurrentNavLinks, NavList } from "./nav-links";
import { Curve } from "./scene";
import { ThemeToggle } from "./theme-toggle";
import { Button, LinkButton } from "./ui";

/**
 * The supplied logo artwork, never retyped or recoloured. Full logo from the `sm` breakpoint up; the icon
 * alone on small screens (guide: "on small spaces use the icon only"). The CSS in globals.css shows the
 * on-light or on-dark file to match the theme.
 */
export function Logo() {
  const full = LOGO.full;
  const icon = LOGO.icon;
  return (
    <Link href="/" aria-label={`${BRAND.name} home`} className="flex shrink-0 items-center rounded-md py-1">
      <span className="hidden sm:block">
        <Image src={full.onLight} alt="" width={full.width} height={full.height} sizes="110px" loading="eager" className="logo-on-light h-10 w-auto" />
        <Image src={full.onDark} alt="" width={full.width} height={full.height} sizes="110px" loading="eager" className="logo-on-dark h-10 w-auto" />
      </span>
      <span className="sm:hidden">
        <Image src={icon.onLight} alt="" width={icon.width} height={icon.height} sizes="48px" loading="eager" className="logo-on-light h-9 w-auto" />
        <Image src={icon.onDark} alt="" width={icon.width} height={icon.height} sizes="48px" loading="eager" className="logo-on-dark h-9 w-auto" />
      </span>
    </Link>
  );
}

/** Main menu (guide page 7). Private areas (client tools, bulk cards) are never linked from public pages. */
export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/cards", label: "TapFX Cards" },
  { href: "/booklet", label: "Booklet" },
  { href: "/digital-menu", label: "Digital menu" },
  { href: "/business-card", label: "Business card" },
  { href: "/vehicle-card", label: "Vehicle card" },
];

/**
 * The account buttons read the session cookie (request-time data), so they render inside <Suspense>.
 * The rest of every page can still be prerendered as a static shell.
 */
export function SiteHeader() {
  return (
    // A floating bar: the page's background runs on behind it (see .scene and .stage-top in motion.css).
    <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-20 px-3 pt-3 sm:px-6">
      <div className="floating-bar relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-1 rounded-full px-2 sm:gap-2 sm:pl-7 sm:pr-3">
        <div className="flex items-center gap-1">
          <MobileMenu links={NAV_LINKS} />
          <Logo />
        </div>
        <nav aria-label="Main" className="hidden lg:block">
          <Suspense fallback={<NavList links={NAV_LINKS.slice(1)} />}>
            <CurrentNavLinks links={NAV_LINKS.slice(1)} />
          </Suspense>
        </nav>
        <div className="flex items-center sm:gap-1">
          <ThemeToggle />
          <Suspense fallback={<div className="h-10 w-36" aria-hidden />}>
            <HeaderNav />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function HeaderNav() {
  const user = await getUser();
  return (
    <div className="flex items-center gap-1.5">
      {user ? (
        <>
          <LinkButton href={homeFor(user.role)} variant="ghost" className="max-sm:px-2">
            My account
          </LinkButton>
          <form action={logout}>
            <Button variant="secondary" type="submit" className="max-sm:px-3">
              Sign out
            </Button>
          </form>
        </>
      ) : (
        <>
          <LinkButton href="/login" variant="ghost" className="max-sm:px-3">
            Login
          </LinkButton>
          <LinkButton href="/order" arrow className="h-11">
            Order
          </LinkButton>
        </>
      )}
    </div>
  );
}

const FOOTER_COLUMNS = [
  {
    title: "Products",
    links: [
      { href: "/cards", label: "TapFX Cards" },
      { href: "/digital-menu", label: "Digital menu" },
      { href: "/business-card", label: "Business card" },
      { href: "/vehicle-card", label: "Vehicle card" },
      { href: "/booklet", label: "TapFX Booklet" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/order", label: "Order" },
      { href: "/contact", label: "Contact us" },
      { href: "/qr-code-generator", label: "Free QR code generator" },
      { href: "/report", label: "Report abuse" },
    ],
  },
  {
    title: "Policies",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms and conditions" },
      { href: "/refund-policy", label: "Cancellation and refunds" },
      { href: "/shipping-policy", label: "Shipping and delivery" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative isolate mt-auto bg-sand pt-10 print:hidden sm:pt-[4.5rem]">
      <Curve flip />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="font-display text-lg">{BRAND.name}</p>
          <p className="mt-1 text-muted-foreground">{BRAND.tagline}</p>
          <p className="mt-3 text-muted-foreground">{BRAND.description}</p>
          {CONTACT.email && (
            <a href={`mailto:${CONTACT.email}`} className="mt-3 block text-primary hover:underline">
              {CONTACT.email}
            </a>
          )}
        </div>
        {FOOTER_COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="font-semibold">{col.title}</p>
            <ul className="mt-3 space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border/70">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-muted-foreground sm:px-6">
          © {BRAND.name}, {BRAND.domain}. QR Code is a registered trademark of DENSO WAVE INCORPORATED.
        </p>
      </div>
    </footer>
  );
}
