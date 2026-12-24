import type { Metadata } from "next";
import Link from "next/link";
import { MenuManager } from "@/components/digital/menu-manager";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Make a free digital menu" };

/** "Free menu: from photo to QR" (guide page 14): log in, upload, put the pages in order, save, QR + link. */
export default async function NewMenuPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/my-cards" className="text-sm text-muted-foreground hover:text-foreground">
          ← My cards
        </Link>
        <h1 className="mt-2 text-3xl">Your digital menu</h1>
        <p className="mt-1 text-muted-foreground">Upload a photo of each menu page and get a QR code and link, free. Guests see the menu on their own phone, with no app.</p>
      </div>
      <MenuManager card={null} draft={null} version={0} />
    </div>
  );
}
