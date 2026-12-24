import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { schema } from "@/db";
import { EditPage } from "@/components/link-page/edit-route";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Edit multi-link page" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The admin may edit any card's page, and switch "Powered by TapFX" off (guide pages 27 and 28). */
export default async function AdminPageEditor({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole("admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <EditPage user={admin} where={eq(schema.cards.id, id)} back={{ href: `/admin/cards/${id}`, label: "Card" }} />;
}
