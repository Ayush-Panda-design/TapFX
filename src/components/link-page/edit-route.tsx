import { notFound } from "next/navigation";
import type { SQL } from "drizzle-orm";
import { pageLink } from "@/lib/cards/meta";
import { loadPageForEdit } from "@/lib/pages/service";
import type { SessionUser } from "@/lib/session";
import { PageEditor } from "./editor";

/** The editor for one card, for anyone allowed to edit it (see canEditCard). `where` picks the card. */
export async function EditPage({ user, where, back }: { user: SessionUser; where: SQL; back: { href: string; label: string } }) {
  const data = await loadPageForEdit(user, where);
  if (!data) notFound();
  const { card } = data;
  const live = card.state === "active" && !card.stoppedAt;
  return (
    <PageEditor
      cardId={card.id}
      serial={card.serial}
      draft={data.draft}
      published={data.published}
      publishedAt={data.publishedAt}
      version={data.version}
      poweredBy={data.poweredBy}
      updatedAt={data.updatedAt}
      updatedBy={data.updatedBy}
      platforms={data.platforms}
      canSetPoweredBy={user.role === "admin"}
      goesLiveAtOnce={live}
      pageUrl={live && card.opens === "page" ? pageLink(card) : null}
      back={back}
    />
  );
}
