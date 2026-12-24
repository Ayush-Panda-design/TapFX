import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { schema } from "@/db";
import { EditPage } from "@/components/link-page/edit-route";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Edit multi-link page" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A client prepares the page of a card transferred to them, until their customer activates it (guide page 28). */
export default async function ClientPageEditor({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("client");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const c = schema.cards;
  return <EditPage user={user} where={and(eq(c.id, id), eq(c.clientUserId, user.id))!} back={{ href: `/client/cards/${id}`, label: "Card" }} />;
}
