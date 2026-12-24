import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactButtons, hasContact } from "@/components/contact-buttons";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card, LinkButton } from "@/components/ui";

/**
 * Friendly pages for a card that cannot open its link (guide pages 9 and 23): never a blank error.
 * They are static, so they load instantly after a tap.
 */
const PAGES = {
  "not-activated": {
    title: "This card is not activated yet",
    text: "If this TapFX card is yours, log in with your email to activate it. Once it's active, every tap opens your link.",
    action: { href: "/login", label: "Log in to activate" },
  },
  stopped: {
    title: "This card is not active",
    text: "This TapFX card has been switched off. If it's yours, please contact TapFX support and we'll help you.",
    action: null,
  },
  "no-link": {
    title: "This card has no link yet",
    text: "The owner of this TapFX card hasn't chosen where it opens yet. Please try again later.",
    action: null,
  },
} as const;
type State = keyof typeof PAGES;

export const metadata: Metadata = { title: "TapFX card", robots: { index: false, follow: false } };

export function generateStaticParams() {
  return Object.keys(PAGES).map((state) => ({ state }));
}

export default async function CardStatusPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  if (!(state in PAGES)) notFound();
  const page = PAGES[state as State];
  return (
    <>
      <SiteHeader />
      <main className="grid flex-1 place-items-center px-4 py-16">
        <Card className="max-w-md p-8 text-center">
          <h1 className="text-2xl">{page.title}</h1>
          <p className="mt-2 text-muted-foreground">{page.text}</p>
          {page.action && (
            <div className="mt-6">
              <LinkButton href={page.action.href}>{page.action.label}</LinkButton>
            </div>
          )}
          {state === "stopped" &&
            (hasContact() ? (
              <ContactButtons center message="Hello TapFX, my card says it is not active. Can you help?" subject="My TapFX card is not active" />
            ) : (
              <div className="mt-6">
                <LinkButton href="/contact">Contact support</LinkButton>
              </div>
            ))}
          {state !== "stopped" && (
            <p className="mt-6 text-sm text-muted-foreground">
              Want a card like this? <a href="/cards" className="text-primary hover:underline">See TapFX cards</a>
            </p>
          )}
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
