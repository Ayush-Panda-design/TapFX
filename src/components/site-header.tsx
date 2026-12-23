import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/(auth)/actions";
import { BRAND, LOGO } from "@/lib/brand";
import { getUser } from "@/lib/session";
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
        <Image src={full.onLight} alt="" width={full.width} height={full.height} loading="eager" className="logo-on-light h-10 w-auto" />
        <Image src={full.onDark} alt="" width={full.width} height={full.height} loading="eager" className="logo-on-dark h-10 w-auto" />
      </span>
      <span className="sm:hidden">
        <Image src={icon.onLight} alt="" width={icon.width} height={icon.height} loading="eager" className="logo-on-light h-9 w-auto" />
        <Image src={icon.onDark} alt="" width={icon.width} height={icon.height} loading="eager" className="logo-on-dark h-9 w-auto" />
      </span>
    </Link>
  );
}

/**
 * The header reads the session cookie (request-time data), so it renders inside <Suspense>.
 * The rest of every page can still be prerendered as a static shell.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Suspense fallback={<div className="h-10 w-48" aria-hidden />}>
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
    <nav className="flex items-center gap-2">
      {user ? (
        <>
          <LinkButton href="/dashboard" variant="ghost">
            Dashboard
          </LinkButton>
          <form action={logout}>
            <Button variant="secondary" type="submit">
              Sign out
            </Button>
          </form>
        </>
      ) : (
        <>
          <LinkButton href="/login" variant="ghost">
            Sign in
          </LinkButton>
          <LinkButton href="/signup">Get started free</LinkButton>
        </>
      )}
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © {BRAND.name}. QR Code is a registered trademark of DENSO WAVE INCORPORATED.
        </p>
        <nav className="flex gap-4">
          <Link href="/report" className="hover:text-foreground">
            Report abuse
          </Link>
        </nav>
      </div>
    </footer>
  );
}
