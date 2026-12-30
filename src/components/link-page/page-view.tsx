import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { BRAND } from "@/lib/brand";
import { textOn } from "@/lib/cards/qr-style";
import { pageImageUrl, visibleOrder, type MenuPart, type PageDoc, type PageLink } from "@/lib/pages/doc";
import { FONT_FAMILY, pageFontVars } from "@/lib/pages/fonts";
import { MENU_THEME } from "@/lib/pages/menu";
import { checkLink, linkHref, type Platform } from "@/lib/pages/platforms";
import { CopyUpi } from "./copy-upi";
import { PlatformIcon } from "./icons";
import { SmartMenu } from "./smart-menu";

/**
 * One multi-link page (guide page 27). Visitors and the editor's live preview both get exactly this, so what the
 * owner sees is what goes live. `code` is the card's short code; without it, this is a preview.
 */
export function PageView({
  doc,
  platforms,
  poweredBy,
  code,
  reviewHelp = false,
  smartMenu = false,
}: {
  doc: PageDoc;
  platforms: Platform[];
  poweredBy: boolean;
  code?: string;
  /** The Google review button opens the "Help me write" screen first (guide page 21). */
  reviewHelp?: boolean;
  /** Show the smart menu's item list instead of the photos (only while the owner's plan is active). */
  smartMenu?: boolean;
}) {
  const dishes = smartMenu && !doc.menu?.off && doc.menu?.items?.length ? doc.menu : null;
  // A menu theme colours the whole page, but only while guests see the dishes it was made for.
  const theme = dishes?.theme ? MENU_THEME[dishes.theme] : null;
  const c = theme?.colours ?? doc.colours;
  const preview = !code;
  const byId = new Map(platforms.map((p) => [p.id, p]));
  const links = visibleOrder(doc).filter((l) => l.on);
  const outline = doc.fill === "outline";
  // Platform logos are only ever plain black or white: whichever shows up on what is behind them.
  const mono = textOn(outline ? c.bg : c.button);
  const radius = doc.shape === "pill" ? 999 : doc.shape === "rounded" ? 14 : 4;
  const button: CSSProperties = outline
    ? { background: "transparent", color: c.button, border: `2px solid ${c.button}` }
    : { background: c.button, color: c.buttonText, border: `2px solid ${c.button}` };
  const grid = doc.layout === "grid";
  const tile: CSSProperties = { ...button, borderRadius: grid && doc.shape === "pill" ? 24 : radius };
  const initial = (doc.name.trim()[0] ?? "").toUpperCase();
  const logoRadius = doc.logoShape === "round" ? "50%" : 16;

  const icon = (l: PageLink, size: number) => {
    const file = l.icon ?? byId.get(l.platform)?.iconImage;
    return file ? <Image src={pageImageUrl(file)} alt="" width={size} height={size} unoptimized className="shrink-0 object-contain" style={{ width: size, height: size }} /> : <PlatformIcon platform={l.platform} mono={mono} size={size} />;
  };

  return (
    <div
      className={`${pageFontVars} flex min-h-full w-full flex-1 flex-col items-center`}
      style={{ background: c.bg2 ? `linear-gradient(170deg, ${c.bg}, ${c.bg2})` : c.bg, color: c.text, fontFamily: FONT_FAMILY[doc.font] }}
    >
      {doc.cover && <Image src={pageImageUrl(doc.cover)} alt="" width={1200} height={480} unoptimized loading="eager" className="block aspect-[5/2] w-full max-w-xl object-cover sm:rounded-b-2xl" />}
      <div className={`flex w-full flex-1 flex-col items-center px-5 pb-6 ${doc.menu ? "max-w-2xl" : "max-w-md"}`}>
        {doc.logo ? (
          <Image
            src={pageImageUrl(doc.logo)}
            alt={doc.name ? `${doc.name} logo` : "Logo"}
            width={96}
            height={96}
            unoptimized
            loading="eager"
            className={`relative size-24 object-cover ${doc.cover ? "-mt-12" : "mt-8"}`}
            style={{ borderRadius: logoRadius, ...(doc.cover ? { boxShadow: `0 0 0 4px ${c.bg}` } : {}) }}
          />
        ) : (
          (initial || preview) && (
            <span
              aria-hidden
              className={`relative grid size-24 place-items-center text-center font-semibold ${initial ? "text-4xl" : "text-sm leading-tight"} ${doc.cover ? "-mt-12" : "mt-8"}`}
              style={{ background: c.button, color: textOn(c.button), borderRadius: logoRadius, ...(doc.cover ? { boxShadow: `0 0 0 4px ${c.bg}` } : {}) }}
            >
              {initial || "Your logo"}
            </span>
          )
        )}
        <h1 className="mt-4 text-center text-2xl leading-tight font-bold break-words" style={{ fontFamily: "inherit", fontStyle: "normal" }}>
          {doc.name || (preview && <span className="opacity-50">Your business name</span>)}
        </h1>
        {doc.tagline && <p className="mt-1 text-center text-sm">{doc.tagline}</p>}
        {doc.about && <p className="mt-3 text-center text-sm whitespace-pre-line">{doc.about}</p>}
        {doc.menu &&
          (dishes ? (
            <SmartMenu items={dishes.items!} categoriesHi={dishes.categoriesHi} view={dishes.view} accent={theme?.accent} stickyBg={c.bg2 ? undefined : c.bg} preview={preview} />
          ) : (
            <MenuPages menu={doc.menu} name={doc.name} preview={preview} />
          ))}

        <ul className={`mt-6 grid w-full gap-3 ${grid ? "grid-cols-2" : ""} ${doc.menu ? "max-w-md" : ""}`}>
          {links.map((l) => {
            const platform = byId.get(l.platform);
            const checked = checkLink(l, platform);
            if (!preview && checked.state !== "ok") return null;
            const link = checked.state === "ok" ? checked.link : l;
            const helper = reviewHelp && l.platform === "google_review";
            const href = preview ? undefined : l.platform === "contact" ? `/p/${code}/contact/${l.id}` : helper ? `/p/${code}/review?l=${l.id}` : (linkHref(link, platform?.urlFormat) ?? undefined);
            const web = href?.startsWith("https:");
            const top = l.id === doc.highlight;
            const inner = (
              <>
                {icon(l, grid ? 28 : 22)}
                <span className={`min-w-0 break-words ${grid ? "text-center" : "text-left"}`}>{l.label || platform?.label || "Your link"}</span>
              </>
            );
            const cls = `flex w-full items-center font-semibold transition-opacity ${grid && !top ? "min-h-24 flex-col justify-center gap-2 p-3 text-sm" : `gap-3 px-5 ${top ? "min-h-16 text-lg" : "min-h-13 text-base"}`} ${preview ? "" : "hover:opacity-85 active:opacity-70"} ${checked.state === "ok" ? "" : "opacity-40"}`;
            const style = top ? { ...tile, boxShadow: `0 0 0 3px ${c.bg}, 0 0 0 5px ${c.button}` } : tile;
            return (
              <li key={l.id} className={`min-w-0 ${top ? "col-span-full mb-1" : ""}`}>
                {preview ? (
                  <div className={cls} style={style}>
                    {inner}
                  </div>
                ) : (
                  <a href={href} data-link={l.id} className={cls} style={style} {...(web ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>
                    {inner}
                  </a>
                )}
                {l.platform === "upi" && checked.state === "ok" && <CopyUpi id={checked.link.value} />}
              </li>
            );
          })}
        </ul>
        {preview && links.length === 0 && <p className="mt-2 text-center text-sm opacity-60">Your links appear here.</p>}

        <p className="mt-auto flex flex-wrap justify-center gap-x-3 pt-10 text-center text-xs">
          {poweredBy && (preview ? <span>{BRAND.poweredBy}</span> : <Link href="/">{BRAND.poweredBy}</Link>)}
          {!preview && (
            <Link href={`/report?code=${code}`} className="opacity-70" rel="nofollow" prefetch={false}>
              Report
            </Link>
          )}
        </p>
      </div>
    </div>
  );
}

/**
 * The free photo menu (guide page 15, "Free guest view: zoom and scroll"): each page full width, in order. Guests
 * pinch to zoom, or open a page on its own. Switched off, only a notice; the contact buttons below stay.
 */
function MenuPages({ menu, name, preview }: { menu: MenuPart; name: string; preview: boolean }) {
  if (menu.off)
    return (
      <div className="mt-6 w-full max-w-md rounded-2xl border-2 border-current/20 p-5 text-center">
        <p className="text-lg font-semibold">This menu is not available</p>
        <p className="mt-1 text-sm opacity-80">Please ask {name || "the staff"}, or use the contact below.</p>
      </div>
    );
  if (!menu.pages.length) return preview ? <p className="mt-6 text-center text-sm opacity-60">Your menu photos appear here.</p> : null;
  return (
    <ol className="mt-6 w-full space-y-3" aria-label="Menu">
      {menu.pages.map((id, i) => (
        <li key={id}>
          <a href={preview ? undefined : pageImageUrl(id)} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl bg-white shadow-sm">
            <Image src={pageImageUrl(id)} alt={`Menu, page ${i + 1} of ${menu.pages.length}`} width={1600} height={2263} unoptimized loading={i === 0 ? "eager" : "lazy"} className="block h-auto w-full" />
          </a>
        </li>
      ))}
      {menu.pages.length > 0 && !preview && <li className="text-center text-xs opacity-70">Pinch to zoom, or tap a page to open it on its own.</li>}
    </ol>
  );
}
