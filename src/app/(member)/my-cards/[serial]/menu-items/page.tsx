import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { schema } from "@/db";
import { SmartMenuEditor } from "@/components/ai/smart-menu-editor";
import { Card, LinkButton } from "@/components/ui";
import { daysLeft } from "@/lib/ai/plan";
import { aiMode } from "@/lib/ai/provider";
import { cardAiStatus, loadAiSettings } from "@/lib/ai/service";
import { loadPageForEdit } from "@/lib/pages/service";
import { requestTime } from "@/lib/reports/now";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Smart menu" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** The smart menu (guide page 16): menu items from the photos, with prices, veg marks, sold out and Hindi. Owners only. */
export default async function SmartMenuPage({ params }: PageProps<"/my-cards/[serial]/menu-items">) {
  const user = await requireUser();
  const serial = (await params).serial.slice(0, 20);
  const c = schema.cards;
  const [now, data] = await Promise.all([requestTime(), loadPageForEdit(user, and(eq(c.serial, serial), eq(c.ownerUserId, user.id))!)]);
  if (!data || data.card.type !== "menu" || data.card.stoppedAt) notFound();
  const [status, settings] = await Promise.all([cardAiStatus(data.card, now), loadAiSettings()]);
  const open = status.state === "subscribed";
  const ai = !!aiMode() && open;
  const flags = { read: ai && settings.menu_read.enabled, describe: ai && settings.menu_describe.enabled, translate: ai && settings.menu_translate.enabled, pairs: ai && settings.menu_pairs.enabled };

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/my-cards/${serial}`} className="text-sm text-muted-foreground hover:text-foreground">
          ← {serial}
        </Link>
        <h1 className="mt-2 text-3xl">Smart menu</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          Turn your menu photos into a list guests can search, filter by veg and read in Hindi. The same QR shows it. When the plan ends, the QR shows your photo menu again.
        </p>
      </div>
      {open ? (
        <>
          <p className={`text-sm ${status.until && daysLeft(status.until, now) <= 14 ? "text-danger" : "text-success"}`}>
            Smart menu plan active until {status.until ? day.format(status.until) : ""}.{" "}
            <Link href="/my-cards/subscription" className="text-primary hover:underline">
              Subscription
            </Link>
          </p>
          <SmartMenuEditor card={{ id: data.card.id, serial: data.card.serial }} draft={data.draft} version={data.version} ai={flags} />
        </>
      ) : (
        <Card className="space-y-3 p-8 text-center">
          <h2 className="text-xl">Smart menu needs the Smart menu plan</h2>
          <ul className="mx-auto max-w-md space-y-1 text-left text-sm">
            <li>✓ AI reads your menu photo into items: name, price, category, veg</li>
            <li>✓ Prices and sold out from your phone, veg and non-veg marks</li>
            <li>✓ Dish photos, ingredients, allergens, sizes and extras</li>
            <li>✓ Six colour themes and four layouts, and see which dishes guests open</li>
            <li>✓ Hindi translation, one-line descriptions and &quot;Goes well with&quot;</li>
            <li>✓ Guests get categories, search and a veg filter</li>
          </ul>
          <p className="text-sm text-muted-foreground">Your free photo menu keeps working without it.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <LinkButton href="/my-cards/subscription">See the plan</LinkButton>
            <LinkButton href={`/my-cards/${serial}/edit`} variant="secondary">
              Edit menu photos
            </LinkButton>
          </div>
        </Card>
      )}
    </div>
  );
}
