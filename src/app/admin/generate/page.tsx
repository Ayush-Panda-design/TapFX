import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatWhen } from "@/components/order-view";
import { Card } from "@/components/ui";
import { normaliseLogo, tapfxLogoDataUri } from "@/lib/cards/assets";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { printDomainWarning } from "@/lib/cards/print-domain";
import { GENERATOR_TYPES, templateById } from "@/lib/cards/templates";
import { env } from "@/lib/env";
import { orderNo } from "@/lib/orders/status";
import { requireRole } from "@/lib/session";
import { GeneratorForm, type GeneratorDefaults } from "./generator-form";

export const metadata: Metadata = { title: "Generate cards" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Generate cards, single or bulk (guide page 24): type, count, card design, QR design, then the print PDF. */
export default async function GeneratePage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("admin");
  const sp = await searchParams;
  const orderId = typeof sp.order === "string" && UUID.test(sp.order) ? sp.order : "";

  let defaults: GeneratorDefaults = { type: "common", quantity: 1, link: "", orderId: "", magicName: "", colour1: "#0047ff", colour2: "#0b1f5c", orderLogo: null };
  let orderNote: string | null = null;
  if (orderId) {
    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
    const [{ n }] = order ? await db.select({ n: sql<number>`count(*)::int` }).from(schema.cards).where(eq(schema.cards.orderId, order.id)) : [{ n: 0 }];
    if (!order || ["pending_payment", "cancelled", "refunded"].includes(order.status)) orderNote = "That order is not paid, so it can't get cards.";
    else if (n > 0) orderNote = `Order ${orderNo(order.number)} already has its cards.`;
    else if (!(GENERATOR_TYPES as readonly string[]).includes(order.product)) orderNote = `${order.productName} cards aren't made in the generator.`;
    else {
      const d = order.details;
      const template = templateById(d.design ?? "")?.id ?? (order.product === "magic" ? "magic-custom" : undefined);
      defaults = {
        type: order.product as GeneratorDefaults["type"],
        quantity: order.quantity,
        template,
        link: d.link1 ?? "",
        orderId: order.id,
        orderLabel: `order ${orderNo(order.number)} (${order.productName} × ${order.quantity}, ${order.email})`,
        magicName: (d.name ?? "").slice(0, 40),
        colour1: /^#[0-9a-f]{6}$/i.test(d.colour1 ?? "") ? d.colour1 : "#0047ff",
        colour2: /^#[0-9a-f]{6}$/i.test(d.colour2 ?? "") ? d.colour2 : "#0b1f5c",
        orderLogo: d.logo ? await normaliseLogo(d.logo) : null,
      };
    }
  }

  const [[seq], batches, tapfxLogo] = await Promise.all([
    db.execute<{ last_value: string; is_called: boolean }>(sql`select last_value, is_called from card_number_seq`),
    db.select().from(schema.cardBatches).orderBy(desc(schema.cardBatches.number)).limit(20),
    tapfxLogoDataUri(),
  ]);
  const nextNumber = Number(seq.last_value) + (seq.is_called ? 1 : 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          ← Admin
        </Link>
        <h1 className="mt-2 text-3xl">Generate cards</h1>
        <p className="mt-1 text-muted-foreground">Choose the type, how many, the card design and the QR design. You get serial numbers, dynamic QR codes and a print-ready PDF.</p>
      </div>
      {orderNote && <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{orderNote}</p>}
      <GeneratorForm defaults={defaults} tapfxLogo={tapfxLogo} appUrl={env.APP_URL} nextNumber={nextNumber} domainWarning={printDomainWarning()} />

      <Card className="p-6">
        <h2 className="text-lg">Recent batches</h2>
        {batches.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nothing generated yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border text-sm">
            {batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <Link href={`/admin/generate/${b.id}`} className="font-semibold text-primary hover:underline">
                  Batch {b.number}
                </Link>
                <span>
                  {CARD_TYPE_LABEL[b.type]} × {b.count}
                </span>
                <span className="text-muted-foreground">
                  {b.firstSerial}
                  {b.count > 1 && <> to {b.lastSerial}</>}
                </span>
                <span className="text-muted-foreground">{templateById(b.design.template)?.label}</span>
                <span className="ml-auto text-muted-foreground">{formatWhen(b.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
