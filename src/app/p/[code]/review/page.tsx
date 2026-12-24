import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReviewHelper } from "@/components/ai/review-helper";
import { languagesFor } from "@/lib/ai/features";
import { loadCardByCode, pageAiFlags } from "@/lib/ai/drafts";
import { SHORT_CODE_RE } from "@/lib/ids";
import { pageImageUrl } from "@/lib/pages/doc";
import { FONT_FAMILY, pageFontVars } from "@/lib/pages/fonts";
import { linkHref } from "@/lib/pages/platforms";

export const metadata: Metadata = { title: "Write a review", robots: { index: false, follow: false } };

/** The "Help me write" screen in front of a card page's Google review button (guide page 21, screen A). */
export default function ReviewHelpPage(props: PageProps<"/p/[code]/review">) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<div className="mx-auto mt-10 h-96 w-full max-w-md animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading" />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}

async function Content({ params, searchParams }: PageProps<"/p/[code]/review">) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  if (!SHORT_CODE_RE.test(code)) notFound();
  const card = await loadCardByCode(code);
  if (!card) notFound();
  if (card.stoppedAt) redirect("/card-status/stopped");
  if (card.state !== "active") redirect(`/activate/${code}`);
  const doc = card.doc;
  const wanted = typeof sp.l === "string" ? sp.l : "";
  const link = doc?.links.find((l) => l.on && l.platform === "google_review" && l.id === wanted) ?? doc?.links.find((l) => l.on && l.platform === "google_review");
  // Only the page's own Google link (checked when it was published) is ever opened from here.
  const href = link ? linkHref(link) : null;
  if (!doc || !href?.startsWith("https:")) redirect(`/p/${code}`);
  const ai = await pageAiFlags(card, doc);
  const c = doc.colours;
  return (
    <div
      className={`${pageFontVars} flex min-h-full w-full flex-1 flex-col items-center`}
      style={{ background: c.bg2 ? `linear-gradient(170deg, ${c.bg}, ${c.bg2})` : c.bg, color: c.text, fontFamily: FONT_FAMILY[doc.font] }}
    >
      <div className="flex w-full max-w-md flex-1 flex-col px-5 pt-6 pb-8">
        <Link href={`/p/${code}`} className="flex items-center gap-3 text-sm font-semibold">
          {doc.logo && <Image src={pageImageUrl(doc.logo)} alt="" width={40} height={40} unoptimized className="size-10 object-cover" style={{ borderRadius: doc.logoShape === "round" ? "50%" : 8 }} />}
          <span>← {doc.name}</span>
        </Link>
        <ReviewHelper code={code} googleHref={href} business={doc.name} languages={languagesFor(card.type)} colours={c} ai={ai.reviewHelp} />
      </div>
    </div>
  );
}
