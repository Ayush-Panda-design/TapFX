import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { schema } from "@/db";
import { BusinessForm } from "@/components/digital/business-form";
import { MenuManager } from "@/components/digital/menu-manager";
import { loadPageForEdit } from "@/lib/pages/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Edit" };

/** The owner changes their menu or business card later (guide pages 14 and 18): same QR, new details. */
export default async function EditDigitalCard({ params }: { params: Promise<{ serial: string }> }) {
  const user = await requireUser();
  const serial = (await params).serial.slice(0, 20);
  const c = schema.cards;
  const data = await loadPageForEdit(user, and(eq(c.serial, serial), eq(c.ownerUserId, user.id))!);
  if (!data || (data.card.type !== "menu" && data.card.type !== "business") || data.card.stoppedAt) notFound();
  const card = { id: data.card.id, serial: data.card.serial };
  const menu = data.card.type === "menu";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/my-cards/${serial}`} className="text-sm text-muted-foreground hover:text-foreground">
          ← {serial}
        </Link>
        <h1 className="mt-2 text-3xl">{menu ? "Edit menu" : "Edit business card"}</h1>
        <p className="mt-1 text-muted-foreground">
          The same QR and link show the changes. For colours and more buttons, use the{" "}
          <Link href={`/my-cards/${serial}/page`} className="text-primary hover:underline">
            design editor
          </Link>
          .
        </p>
      </div>
      {menu ? <MenuManager card={card} draft={data.draft} version={data.version} /> : <BusinessForm card={card} draft={data.draft} version={data.version} />}
    </div>
  );
}
