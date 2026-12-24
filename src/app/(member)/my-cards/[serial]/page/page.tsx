import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { schema } from "@/db";
import { EditPage } from "@/components/link-page/edit-route";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Edit multi-link page" };

/** www.tapfx.in/my-cards/TFX-M-000101/page (guide page 28). Only the card's owner gets here. */
export default async function OwnPageEditor({ params }: { params: Promise<{ serial: string }> }) {
  const user = await requireUser();
  const { serial } = await params;
  const c = schema.cards;
  return <EditPage user={user} where={and(eq(c.serial, serial.slice(0, 20)), eq(c.ownerUserId, user.id))!} back={{ href: `/my-cards/${serial}`, label: serial }} />;
}
