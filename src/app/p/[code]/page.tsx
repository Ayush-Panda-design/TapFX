import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache, Suspense } from "react";
import { PageView } from "@/components/link-page/page-view";
import { TapCounter } from "@/components/link-page/tap-counter";
import { pageAiFlags } from "@/lib/ai/drafts";
import { SHORT_CODE_RE } from "@/lib/ids";
import { pageImageUrl } from "@/lib/pages/doc";
import { loadPlatforms, loadPublicPage } from "@/lib/pages/service";

type Params = Promise<{ code: string }>;

const load = cache(async (code: string) => (SHORT_CODE_RE.test(code) ? loadPublicPage(code) : null));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await load((await params).code);
  // Owners share this link, so it gets a proper preview in chats, but customers' pages stay out of search results.
  const robots = { index: false, follow: false };
  if (!page?.doc || page.state !== "active" || page.stoppedAt) return { title: "TapFX card", robots };
  const { name, tagline, about, logo, menu } = page.doc;
  const description = menu ? `The menu of ${name}.` : tagline || about || `All links of ${name} in one place.`;
  return { title: { absolute: menu ? `${name} menu` : name }, description, robots, openGraph: { title: name, description, ...(logo ? { images: [pageImageUrl(logo)] } : {}) } };
}

/** The page a Master or Magic card opens (guide page 27): all of the business's links, in its own logo and colours. */
export default function LinkPage({ params }: { params: Params }) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense
        fallback={
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-5 pt-8" aria-busy="true" aria-label="Loading">
            <div className="size-24 animate-pulse rounded-full bg-muted" />
            <div className="mb-3 h-7 w-40 animate-pulse rounded-lg bg-muted" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-13 w-full animate-pulse rounded-full bg-muted" />
            ))}
          </div>
        }
      >
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Params }) {
  const { code } = await params;
  const page = await load(code);
  if (!page) notFound();
  if (page.stoppedAt) redirect("/card-status/stopped");
  // What a client has prepared stays private until the customer activates the card.
  if (page.state !== "active") redirect(`/activate/${code}`);
  if (!page.doc) redirect("/card-status/no-link");
  const [platforms, ai] = await Promise.all([loadPlatforms(), pageAiFlags({ ...page, id: page.cardId }, page.doc)]);
  return (
    <>
      <PageView doc={page.doc} platforms={platforms} poweredBy={page.poweredBy ?? true} code={code} reviewHelp={ai.reviewHelp} smartMenu={ai.smartMenu} />
      <TapCounter code={code} />
    </>
  );
}
