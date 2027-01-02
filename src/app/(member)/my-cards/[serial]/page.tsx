import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardStatusBadge } from "@/components/card-view";
import { OpenPageAgainForm } from "@/components/link-page/open-page-form";
import { formatWhen } from "@/components/order-view";
import { CopyLink } from "@/components/digital/copy-link";
import { Alert, Card, LinkButton } from "@/components/ui";
import { CARD_TYPE_LABEL, cardLink, opensLabel, pageLink, STATUS_LABEL, cardStatus } from "@/lib/cards/meta";
import { cardActivity, loadOwnCard } from "@/lib/cards/queries";
import { hasLinkPage } from "@/lib/pages/doc";
import { hasPublishedPage } from "@/lib/pages/service";
import { renderSvg } from "@/lib/qr/render";
import { requireUser } from "@/lib/session";
import { OwnLinkForm } from "../own-link-form";

export const metadata: Metadata = { title: "My card" };

const fmt = new Intl.NumberFormat("en-IN");

/** Everything for one card (guide page 26, "Card details" and "Activity"). Only the owner gets here. */
export default async function MyCardPage({ params, searchParams }: PageProps<"/my-cards/[serial]">) {
  const user = await requireUser();
  const [{ serial }, sp] = await Promise.all([params, searchParams]);
  const card = await loadOwnCard(user.id, serial.slice(0, 20));
  if (!card) notFound();
  const multi = hasLinkPage(card.type);
  // A free menu or business card (guide pages 14 and 18) is edited with its own simple form.
  const digital = card.type === "menu" || card.type === "business";
  const what = card.type === "menu" ? "menu" : "profile";
  const [activity, published] = await Promise.all([cardActivity(card.id, card.type === "menu"), multi ? hasPublishedPage(card.id) : false]);
  const link = cardLink(card);
  // The QR only ever holds our own short link, never user text.
  const svg = renderSvg(link, { ecc: "M" });
  const status = cardStatus(card);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/my-cards" className="text-sm text-muted-foreground hover:text-foreground">
          ← My cards
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">{card.serial}</h1>
          <CardStatusBadge card={card} />
        </div>
      </div>
      {sp.ready === "1" && digital && card.opens === "page" && (
        <Alert kind="success">Your {card.type === "menu" ? "menu" : "business card"} is ready. Download the QR or copy the link to share it. The same QR always shows your latest details.</Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        <Card className="space-y-5 p-6">
          <dl className="divide-y divide-border text-sm">
            {[
              ["Status", STATUS_LABEL[status]],
              ["Type", CARD_TYPE_LABEL[card.type]],
              ["Opens", opensLabel(card) ?? "Nothing yet"],
              ...(card.activatedAt ? [["Yours since", formatWhen(card.activatedAt)]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {card.stoppedAt ? (
            <p className="text-sm text-danger">TapFX has switched this card off. Please contact support.</p>
          ) : (
            <>
              {digital && (
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/my-cards/${card.serial}/edit`}>{card.type === "menu" ? "Edit menu" : "Edit details"}</LinkButton>
                  <LinkButton href={`/my-cards/${card.serial}/page`} variant="secondary">
                    Colours and buttons
                  </LinkButton>
                  {card.type === "menu" && (
                    <LinkButton href={`/my-cards/${card.serial}/menu-items`} variant="secondary">
                      Smart menu
                    </LinkButton>
                  )}
                  {card.opens === "page" && (
                    <a href={pageLink(card)} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
                      Open {what} ↗
                    </a>
                  )}
                  <LinkButton href={`/checkout?product=${card.type}&card=${card.serial}`} variant="secondary">
                    Order printed card
                  </LinkButton>
                </div>
              )}
              {multi && !digital && (
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/my-cards/${card.serial}/page`}>Edit multi-link page</LinkButton>
                  {(card.type === "master" || card.type === "magic") && (
                    <LinkButton href={`/my-cards/ai?card=${card.serial}`} variant="secondary">
                      AI tools
                    </LinkButton>
                  )}
                  {card.opens === "page" && (
                    <a href={pageLink(card)} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
                      View my page ↗
                    </a>
                  )}
                </div>
              )}
              {multi && card.opens !== "page" && published && <OpenPageAgainForm id={card.id} />}
              {digital && card.opens !== "page" && !published && <p className="text-sm text-muted-foreground">Not saved yet: finish your {card.type === "menu" ? "menu" : "business card"} to get it working.</p>}
              {!digital && <div className="space-y-2">
                <h2 className="text-base">{multi ? "Or open one link instead" : "Change link"}</h2>
                {multi && <p className="text-sm text-muted-foreground">Saving a link here makes every tap open that link instead of your page. Your page is kept, and you can switch back.</p>}
                <OwnLinkForm id={card.id} link={card.destination ?? ""} serial={card.serial} />
                {card.opens === "link" && card.destination && (
                  <a href={card.destination} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-primary hover:underline">
                    Test link
                  </a>
                )}
              </div>}
            </>
          )}
        </Card>
        <Card className="space-y-3 p-5 text-center">
          <div className="mx-auto w-44 rounded-xl bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="font-mono text-xs break-all">{link}</p>
          <div className="flex flex-col gap-2">
            <a href={`/my-cards/${card.serial}/qr`} download className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
              Download QR
            </a>
            <CopyLink link={link} />
            <a href={`/my-cards/${card.serial}/qr?format=svg`} download className="text-xs text-muted-foreground hover:text-foreground">
              SVG for printing
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            {digital ? "Print it, put it on your bills or share the link. It never changes when you edit." : "The same link is in the card's NFC chip. It never changes, whatever the card opens."}
          </p>
        </Card>
      </div>

      <section id="activity" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl">Activity</h2>
        <ul className="grid grid-cols-3 gap-3">
          {[
            ["Today", activity.today],
            ["7 days", activity.week],
            ["Month", activity.month],
          ].map(([label, n]) => (
            <li key={label}>
              <Card className="p-4 text-center">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">{fmt.format(Number(n))}</p>
              </Card>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">Taps and scans by people, {fmt.format(activity.total)} in all. Link previews and bots are not counted.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <h3 className="text-sm font-semibold">Recent scans</h3>
            {activity.recent.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No scans yet. Tap the card on a phone to see it here.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border text-sm">
                {activity.recent.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3 py-1.5">
                    <span className="tabular-nums">{formatWhen(s.ts)}</span>
                    <span className="text-muted-foreground">{s.os === "iOS" ? "iPhone" : s.os === "Other" ? s.device : s.os}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {activity.dishes.length > 0 && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold">Most opened dishes</h3>
              <p className="text-xs text-muted-foreground">On your smart menu, last 30 days</p>
              <ul className="mt-2 divide-y divide-border text-sm">
                {activity.dishes.map((d) => (
                  <li key={d.id} className="flex justify-between gap-3 py-1.5">
                    <span className="truncate">{d.label}</span>
                    <span className="tabular-nums">{fmt.format(d.n)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {multi && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold">Most tapped links</h3>
              <p className="text-xs text-muted-foreground">On your page, last 30 days</p>
              {activity.links.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">No taps on your page&apos;s buttons yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-border text-sm">
                  {activity.links.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3 py-1.5">
                      <span className="truncate">{l.label}</span>
                      <span className="tabular-nums">{fmt.format(l.n)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </section>
    </div>
  );
}
