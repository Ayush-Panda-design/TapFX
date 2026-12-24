import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { CardStatusBadge } from "@/components/card-view";
import { formatWhen } from "@/components/order-view";
import { Card } from "@/components/ui";
import { tapfxLogoDataUri } from "@/lib/cards/assets";
import { loadBatch } from "@/lib/cards/batch";
import { SMALL_QR_MM, cardLayout } from "@/lib/cards/layout";
import { CARD_TYPE_LABEL, cardLink } from "@/lib/cards/meta";
import { layoutToSvg } from "@/lib/cards/preview";
import { printDomainWarning } from "@/lib/cards/print-domain";
import { QR_COLOURS, QR_SHAPES } from "@/lib/cards/qr-style";
import { artworkCropped, templateById } from "@/lib/cards/templates";
import { orderNo } from "@/lib/orders/status";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Card batch" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const btn = "inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium";

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const data = await loadBatch(id);
  if (!data) notFound();
  const { batch, cards } = data;
  const tpl = templateById(batch.design.template);
  const order = batch.orderId ? (await db.select({ id: schema.orders.id, number: schema.orders.number, email: schema.orders.email }).from(schema.orders).where(eq(schema.orders.id, batch.orderId)).limit(1))[0] : null;
  const first = cards[0];
  const layout = tpl && first ? cardLayout(tpl, { link: cardLink(first), serial: first.serial, design: batch.design, logo: batch.logo, tapfxLogo: await tapfxLogoDataUri() }) : null;
  const svg = layout ? layoutToSvg(layout) : "";
  const warning = printDomainWarning();
  const q = batch.design.qr;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/generate" className="text-sm text-muted-foreground hover:text-foreground">
          ← Generate cards
        </Link>
        <h1 className="mt-2 text-3xl">Batch {batch.number}</h1>
        <p className="mt-1 text-muted-foreground">
          {CARD_TYPE_LABEL[batch.type]} × {batch.count} · {batch.firstSerial}
          {batch.count > 1 && <> to {batch.lastSerial}</>} · {formatWhen(batch.createdAt)}
          {order && (
            <>
              {" · for "}
              <Link href={`/admin/orders/${order.id}`} className="text-primary hover:underline">
                order {orderNo(order.number)}
              </Link>{" "}
              ({order.email})
            </>
          )}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <Card className="space-y-3 p-5">
          <div className="mx-auto max-w-60 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="text-center text-xs text-muted-foreground">First card. Dashed red line: where it is cut.</p>
        </Card>
        <Card className="space-y-4 p-6">
          <h2 className="text-lg">Download</h2>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">Card design</dt>
            <dd>{tpl?.label ?? batch.design.template}</dd>
            <dt className="text-muted-foreground">QR design</dt>
            <dd>
              {QR_SHAPES.find((s) => s.value === q.shape)?.label}, {QR_COLOURS.find((c) => c.value === q.color)?.label ?? q.color}
              {q.logo === "tapfx" ? ", TapFX logo" : q.logo === "custom" ? ", customer logo" : ""}
            </dd>
            <dt className="text-muted-foreground">Print size</dt>
            <dd>
              {tpl ? `${tpl.trim.w} × ${tpl.trim.h} mm` : "–"}, plus 3 mm bleed on every side. One card per page.
            </dd>
            <dt className="text-muted-foreground">QR size</dt>
            <dd className={layout && layout.qrSize < SMALL_QR_MM ? "text-danger" : undefined}>
              {layout ? `${layout.qrSize.toFixed(1)} mm` : "–"}
              {layout && layout.qrSize < SMALL_QR_MM && ": small, so scan a printed proof before a big print run"}
            </dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <a href={`/admin/generate/${batch.id}/pdf`} className={`${btn} bg-primary text-primary-foreground hover:bg-primary-hover`}>
              Download PDF
            </a>
            <a href={`/admin/generate/${batch.id}/csv`} className={`${btn} border border-border hover:bg-muted`}>
              NFC link list (CSV)
            </a>
            {!batch.orderId && (
              <>
                <a href={`/admin/generate/${batch.id}/codes`} className={`${btn} border border-border hover:bg-muted`}>
                  Activation codes (CSV)
                </a>
                <Link href={`/admin/transfer?serials=${encodeURIComponent(batch.count > 1 ? `${batch.firstSerial} to ${batch.lastSerial}` : batch.firstSerial)}`} className={`${btn} border border-border hover:bg-muted`}>
                  Transfer these cards
                </Link>
              </>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Before the PDF is made, every QR in it is decoded with a scanner; if one fails, the download stops. The NFC list gives each serial number with the link to write on its chip; the activation codes go inside the card packs.
          </p>
          {tpl && artworkCropped(tpl) && <p className="text-sm text-danger">This artwork is a different shape from the card, so some of it is trimmed. Use the original print file before printing.</p>}
          {warning && <p className="text-sm text-danger">{warning}</p>}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Serial no.", "Short link (QR and NFC)", "Opens", "Status"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {cards.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 font-semibold whitespace-nowrap">
                    <Link href={`/admin/cards/${c.id}`} className="text-primary hover:underline">
                      {c.serial}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{cardLink(c)}</td>
                  <td className="max-w-56 truncate px-4 py-2.5">{c.opens === "page" ? "Multi-link page" : (c.destination ?? <span className="text-muted-foreground">No link</span>)}</td>
                  <td className="px-4 py-2.5">
                    <CardStatusBadge card={c} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
