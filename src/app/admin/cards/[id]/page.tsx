import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardStatusBadge } from "@/components/card-view";
import { formatWhen } from "@/components/order-view";
import { Card } from "@/components/ui";
import { ACTIVATION_MAX_FAILS, formatActivationCode } from "@/lib/cards/activation";
import { formatRupees } from "@/lib/catalog";
import { CARD_TYPE_LABEL, cardLink, pageLink } from "@/lib/cards/meta";
import { LinkButton } from "@/components/ui";
import { OpenPageAgainForm } from "@/components/link-page/open-page-form";
import { hasLinkPage } from "@/lib/pages/doc";
import { hasPublishedPage } from "@/lib/pages/service";
import { loadCardForAdmin } from "@/lib/cards/queries";
import { orderNo } from "@/lib/orders/status";
import { renderSvg } from "@/lib/qr/render";
import { requireRole } from "@/lib/session";
import { scanRate } from "@/lib/reports/sales";
import { LinkForm, RenewCodeForm, StopForm } from "./forms";

export const metadata: Metadata = { title: "Card" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ACTION_LABEL: Record<string, string> = {
  created: "Created",
  link_changed: "Link changed",
  stopped: "Stopped",
  restarted: "Switched on again",
  activated: "Activated",
  transferred: "Transferred",
  new_activation_code: "New activation code",
  page_published: "Multi-link page published",
  opens_page: "Opens its multi-link page again",
};
const OUTCOME_LABEL: Record<string, string> = { opened: "Opened the link", not_activated: "Not activated page", stopped: "Not active page", no_link: "No link page" };

export default async function AdminCardPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const data = await loadCardForAdmin(id);
  if (!data) notFound();
  const { card, owner, client, transfer, order, events, scans, taps, stats } = data;
  const multi = hasLinkPage(card.type);
  const published = multi ? await hasPublishedPage(card.id) : false;
  const link = cardLink(card);
  // The QR only ever holds our own short link, never user text.
  const svg = renderSvg(link, { ecc: "M" });

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/cards" className="text-sm text-muted-foreground hover:text-foreground">
          ← Cards
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">{card.serial}</h1>
          <CardStatusBadge card={card} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {CARD_TYPE_LABEL[card.type]} · created {formatWhen(card.createdAt)}
          {order && (
            <>
              {" · "}
              <Link href={`/admin/orders/${order.id}`} className="text-primary hover:underline">
                order {orderNo(order.number)}
              </Link>
            </>
          )}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Card className="space-y-3 p-5 text-center">
          <div className="mx-auto w-48 rounded-xl bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="font-mono text-xs break-all">{link}</p>
          <a
            href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
            download={`${card.serial}.svg`}
            className="inline-block text-sm font-medium text-primary hover:underline"
          >
            Download QR (SVG)
          </a>
          <a href={`/admin/cards/${card.id}/pdf`} className="block text-sm font-medium text-primary hover:underline">
            Print PDF of this card
          </a>
          <p className="text-xs text-muted-foreground">The QR and the NFC chip hold this link. It never changes; only where it opens does.</p>
        </Card>

        <div className="space-y-4">
          <Card className="space-y-4 p-6">
            <h2 className="text-lg">Opens</h2>
            {multi && (
              <div className="space-y-3 rounded-xl bg-muted/60 p-4">
                <p className="text-sm">
                  {card.opens === "page" ? <span className="font-medium">Its multi-link page.</span> : published ? "One link (its multi-link page is kept)." : "One link. No multi-link page yet."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/admin/cards/${card.id}/page`}>{published ? "Edit multi-link page" : "Set up multi-link page"}</LinkButton>
                  {card.opens === "page" && card.state === "active" && (
                    <a href={pageLink(card)} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
                      View page ↗
                    </a>
                  )}
                </div>
                {card.opens !== "page" && published && <OpenPageAgainForm id={card.id} />}
              </div>
            )}
            {multi && <p className="text-sm font-medium">One link</p>}
            <LinkForm id={card.id} link={card.destination ?? ""} />
          </Card>
          <Card className="space-y-3 p-6">
            <h2 className="text-lg">On or off</h2>
            {card.stoppedAt ? (
              <p className="text-sm">
                Stopped {formatWhen(card.stoppedAt)}
                {card.stopReason && <> · reason: {card.stopReason}</>}. A tap shows &ldquo;This card is not active&rdquo; with a support contact.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Stopping a card makes every tap show &ldquo;This card is not active&rdquo;. You can switch it on again at any time.</p>
            )}
            <StopForm id={card.id} stopped={!!card.stoppedAt} />
          </Card>
          <Card className="p-6">
            <h2 className="text-lg">Owner</h2>
            <p className="mt-2 text-sm">
              {owner ? (
                <>
                  {owner.name || "No name"} · {owner.email}
                  {owner.contactNumber && <> · {owner.contactNumber}</>}
                  {card.activatedAt && <span className="text-muted-foreground"> · active since {formatWhen(card.activatedAt)}</span>}
                </>
              ) : (
                <span className="text-muted-foreground">Nobody yet. A tap shows &ldquo;Log in to activate&rdquo;.</span>
              )}
            </p>
            {client && (
              <p className="mt-1 text-sm">
                <span className="text-muted-foreground">{card.state === "with_client" ? "With client" : "Handed over by client"}:</span> {client.name || "No name"} · {client.email}
                {client.contactNumber && <> · {client.contactNumber}</>}
              </p>
            )}
            {transfer && (
              <p className="mt-1 text-sm text-muted-foreground">
                <Link href="/admin/transfer" className="text-primary hover:underline">
                  Transfer {transfer.number}
                </Link>{" "}
                to {transfer.toEmail} on {transfer.transferDate}
                {transfer.saleAmount !== null && <> · sold for {formatRupees(transfer.saleAmount)}</>}
              </p>
            )}
            {!card.ownerUserId && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                <p className="text-sm">
                  Activation code:{" "}
                  {card.activationCode ? <span className="font-mono font-semibold tracking-wider">{formatActivationCode(card.activationCode)}</span> : <span className="text-muted-foreground">none yet</span>}
                  {card.activationFails > 0 && (
                    <span className={card.activationFails >= ACTIVATION_MAX_FAILS ? "text-danger" : "text-muted-foreground"}>
                      {" "}
                      · {card.activationFails} wrong {card.activationFails === 1 ? "try" : "tries"}
                      {card.activationFails >= ACTIVATION_MAX_FAILS && ", locked until a new code is made"}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">Goes inside the card pack. The customer enters it once, after logging in, to make the card theirs.</p>
                <RenewCodeForm id={card.id} />
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg">Scans</h2>
          <p className="text-sm text-muted-foreground">
            {stats.opened} opened · {stats.today} today · {stats.last30} in the last 30 days (about {scanRate(stats.last30, 30)} a day)
            {stats.lastAt && <> · last {formatWhen(stats.lastAt)}</>}
          </p>
        </div>
        {taps.length > 0 && (
          <p className="mt-2 text-sm">
            <span className="text-muted-foreground">Most tapped on its page, 30 days:</span> {taps.map((t) => `${t.label} ${t.n}`).join(" · ")}
          </p>
        )}
        {scans.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No taps or scans yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  {["When", "Saw", "Device", "Country"].map((h) => (
                    <th key={h} className="py-1.5 pr-4 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {scans.map((s) => (
                  <tr key={s.id}>
                    <td className="py-1.5 pr-4 whitespace-nowrap tabular-nums">{formatWhen(s.ts)}</td>
                    <td className="py-1.5 pr-4">{OUTCOME_LABEL[s.outcome]}</td>
                    <td className="py-1.5 pr-4">
                      {s.device} · {s.os}
                      {s.isBot && " (bot)"}
                    </td>
                    <td className="py-1.5 pr-4">{s.country ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="text-lg">History</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {events.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-3">
              <span className="text-muted-foreground tabular-nums">{formatWhen(e.at)}</span>
              <span className="font-medium">{ACTION_LABEL[e.action]}</span>
              {e.action === "link_changed" && (
                <span className="break-all">
                  {e.detail.from ?? "no link"} → {e.detail.to}
                </span>
              )}
              {e.action === "created" && e.detail.link && <span className="break-all">opens {e.detail.link}</span>}
              {e.action === "page_published" && e.detail.links && <span>{e.detail.links} links</span>}
              {e.action === "stopped" && e.detail.reason && <span>{e.detail.reason}</span>}
              {e.action === "transferred" && (
                <span>
                  to {e.detail.to} ({e.detail.as}), transfer {e.detail.transfer}
                </span>
              )}
              {e.action === "activated" && e.detail.owner && <span>now owned by {e.detail.owner}</span>}
              {e.byEmail && <span className="text-muted-foreground">by {e.byEmail}</span>}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
