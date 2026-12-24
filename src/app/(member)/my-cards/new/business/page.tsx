import type { Metadata } from "next";
import Link from "next/link";
import { BusinessForm } from "@/components/digital/business-form";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Make a free business card" };

/** "My business card: Create" (guide pages 18 and 19): a simple form, then the QR and link at once. */
export default async function NewBusinessCardPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/my-cards" className="text-sm text-muted-foreground hover:text-foreground">
          ← My cards
        </Link>
        <h1 className="mt-2 text-3xl">Your digital business card</h1>
        <p className="mt-1 text-muted-foreground">A profile page with its own QR and link. People who scan it can call you or save your contact in one tap.</p>
      </div>
      <BusinessForm card={null} draft={null} version={0} />
    </div>
  );
}
