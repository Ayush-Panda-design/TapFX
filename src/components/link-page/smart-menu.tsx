"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { menuCategories, pageImageUrl, pageThumbUrl, type MenuItem } from "@/lib/pages/doc";
import { ALLERGEN_LABEL, BADGE_LABEL, dishPrice, hasDetails, SPICE_LABEL, type Choice, type MenuView } from "@/lib/pages/menu";

type Lang = "en" | "hi";
const rupees = (n: number) => `₹${new Intl.NumberFormat("en-IN").format(n)}`;
const ALLERGY_NOTE: Record<Lang, string> = {
  en: "Kitchen may handle other allergens. Please tell staff about any allergy.",
  hi: "रसोई में एलर्जी वाली दूसरी चीज़ें भी हो सकती हैं। कोई एलर्जी हो तो स्टाफ़ को बताएँ।",
};
const nameIn = (x: MenuItem, hi: boolean) => (hi && x.hi?.name ? x.hi.name : x.name);
const descIn = (x: MenuItem, hi: boolean) => (hi && x.hi?.name ? x.hi.description : x.description);

/** The green or red square used on Indian menus, with words for screen readers. */
function VegMark({ veg }: { veg: MenuItem["veg"] }) {
  if (!veg) return null;
  const tone = veg === "veg" ? "text-veg" : "text-nonveg";
  return (
    <span className={`inline-grid size-4 shrink-0 place-items-center rounded-[3px] border-2 border-current bg-white ${tone}`} role="img" aria-label={veg === "veg" ? "Veg" : "Non-veg"}>
      <span className="size-1.5 rounded-full bg-current" />
    </span>
  );
}

function Price({ x, hi }: { x: MenuItem; hi: boolean }) {
  if (!x.available) return <span className="shrink-0 rounded-md border border-current px-1.5 text-xs font-semibold">{hi ? "ख़त्म" : "Sold out"}</span>;
  const p = dishPrice(x);
  if (!p) return null;
  return (
    <span className="shrink-0 font-semibold tabular-nums">
      {p.from && !hi && <span className="text-xs font-normal">from </span>}
      {rupees(p.amount)}
      {p.from && hi && <span className="text-xs font-normal"> से</span>}
    </span>
  );
}

function Badges({ x, lang }: { x: MenuItem; lang: Lang }) {
  if (!x.badges?.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {x.badges.map((b) => (
        <span key={b} className="rounded-full border border-current px-2 text-[11px] leading-5 font-semibold">
          {BADGE_LABEL[b][lang]}
        </span>
      ))}
    </span>
  );
}

/** The dish's photo, or its name on a plain tile when the owner has not added one. Photos load as guests scroll to them, unless `now`. */
function Photo({ x, name, large, now, accent, className }: { x: MenuItem; name: string; large?: boolean; now?: boolean; accent: string; className: string }) {
  if (!x.image)
    return (
      <span aria-hidden className={`grid place-items-center overflow-hidden bg-neutral-100 p-2 text-center text-xs leading-tight font-semibold break-words ${className}`} style={{ color: accent }}>
        <span className="line-clamp-3">{name}</span>
      </span>
    );
  return <Image src={large ? pageImageUrl(x.image) : pageThumbUrl(x.image)} alt={name} width={large ? 1200 : 320} height={large ? 1200 : 320} unoptimized loading={now ? "eager" : "lazy"} className={`bg-neutral-100 object-cover ${className}`} />;
}

/**
 * The smart menu's guest view (guide page 16; client menu plan, sections 3 and 21): categories, search, a veg-only
 * filter and a language choice. `view` picks how dishes look; without one it is the plain text list. A dish with a
 * photo, ingredients or sizes opens on its own. `accent` is the theme's colour for words on white.
 */
export function SmartMenu({
  items,
  categoriesHi,
  view = "text",
  accent = "#111111",
  stickyBg,
  preview,
}: {
  items: MenuItem[];
  categoriesHi?: { name: string; hi: string }[];
  view?: MenuView;
  accent?: string;
  /** The page's plain background: the categories then stay in sight while guests scroll. */
  stickyBg?: string;
  preview?: boolean;
}) {
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const hasHindi = items.some((x) => x.hi?.name);
  const [choice, setLang] = useState<Lang>("en");
  const hi = choice === "hi" && hasHindi;
  const lang: Lang = hi ? "hi" : "en";
  const catName = (c: string) => (hi ? categoriesHi?.find((x) => x.name === c)?.hi || c : c);
  const byId = useMemo(() => new Map(items.map((x) => [x.id, x])), [items]);
  const categories = useMemo(() => menuCategories(items), [items]);
  const hasVeg = items.some((x) => x.veg);
  const opened = openId ? byId.get(openId) : undefined;

  const needle = q.trim().toLowerCase();
  const shown = items.filter(
    (x) =>
      (!cat || x.category === cat) &&
      (!vegOnly || x.veg === "veg") &&
      (!needle || [x.name, x.description, x.ingredients ?? "", x.hi?.name ?? "", x.hi?.description ?? ""].some((t) => t.toLowerCase().includes(needle))),
  );
  const groups = (cat ? [cat] : categories).map((c) => ({ c, list: shown.filter((x) => x.category === c) })).filter((g) => g.list.length);

  const chip = (on: boolean) => `shrink-0 rounded-full border-2 px-3 py-1 text-sm font-medium ${on ? "border-current bg-current/15" : "border-current/40"}`;
  const pairLine = (x: MenuItem) => {
    const pair = x.pair ? byId.get(x.pair) : undefined;
    return pair?.available ? `${hi ? "इसके साथ अच्छा लगेगा:" : "Goes well with"} ${nameIn(pair, hi)}` : null;
  };

  const textRow = (x: MenuItem) => {
    const pair = pairLine(x);
    const more = hasDetails(x);
    return (
      <li key={x.id} className={`py-3 ${x.available ? "" : "opacity-55"}`}>
        <div className="flex items-start gap-2">
          <span className="flex h-[1lh] items-center">
            <VegMark veg={x.veg} />
          </span>
          <span className="min-w-0 flex-1 font-semibold break-words">
            {more ? (
              <button type="button" data-link={x.id} className="cursor-pointer text-left underline decoration-current/40 underline-offset-4" onClick={() => setOpenId(x.id)}>
                {nameIn(x, hi)}
              </button>
            ) : (
              nameIn(x, hi)
            )}
          </span>
          <Price x={x} hi={hi} />
        </div>
        {x.badges?.length ? (
          <div className="mt-1 pl-6">
            <Badges x={x} lang={lang} />
          </div>
        ) : null}
        {descIn(x, hi) && <p className="mt-0.5 pl-6 text-sm opacity-80">{descIn(x, hi)}</p>}
        {pair && <p className="mt-1 pl-6 text-xs opacity-75">{pair}</p>}
      </li>
    );
  };

  /** A white dish card. The whole card is one button, so it is easy to hit on a phone. */
  const card = (x: MenuItem) => {
    const name = nameIn(x, hi);
    const line = descIn(x, hi) || x.ingredients;
    const row = view === "list";
    return (
      <li key={x.id} className="min-w-0">
        <button
          type="button"
          data-link={x.id}
          onClick={() => setOpenId(x.id)}
          className={`flex h-full w-full cursor-pointer overflow-hidden rounded-2xl bg-white text-left text-neutral-900 shadow-sm ${row ? "items-stretch gap-3 p-2.5" : "flex-col"} ${x.available ? "" : "opacity-60"}`}
        >
          <Photo x={x} name={name} large={view === "large"} now={x === groups[0]?.list[0]} accent={accent} className={row ? "size-20 shrink-0 rounded-xl" : view === "large" ? "aspect-[4/3] w-full" : "aspect-square w-full"} />
          <span className={`flex min-w-0 flex-1 flex-col gap-1 ${row ? "" : "p-3"}`}>
            <span className="flex items-start gap-1.5">
              <span className="flex h-[1lh] items-center leading-snug">
                <VegMark veg={x.veg} />
              </span>
              <span className="min-w-0 leading-snug font-semibold break-words">{name}</span>
            </span>
            {line && <span className={`text-xs text-neutral-600 ${view === "large" ? "line-clamp-2" : "line-clamp-1"}`}>{line}</span>}
            <Badges x={x} lang={lang} />
            <span className="mt-auto flex items-center justify-between gap-2 pt-0.5">
              <Price x={x} hi={hi} />
              <span className="ml-auto text-xs font-semibold" style={{ color: accent }}>
                {hi ? "देखें" : "View"}
              </span>
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <section className="mt-6 w-full" aria-label="Menu">
      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-40 flex-1">
          <span className="sr-only">Search the menu</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={hi ? "मेन्यू में खोजें" : "Search the menu"}
            className={`h-10 w-full rounded-xl border-2 px-3 text-base focus:outline-none ${view === "text" ? "border-current/30 bg-transparent placeholder:text-current/60 focus:border-current" : "border-neutral-300 bg-white text-neutral-900 placeholder:text-neutral-500 focus:border-neutral-900"}`}
          />
        </label>
        {hasVeg && (
          <button type="button" className={chip(vegOnly)} aria-pressed={vegOnly} onClick={() => setVegOnly(!vegOnly)}>
            {hi ? "सिर्फ़ वेज" : "Veg only"}
          </button>
        )}
        {hasHindi && (
          <label className="text-sm">
            <span className="sr-only">Language</span>
            <select value={choice} onChange={(e) => setLang(e.target.value as Lang)} className="h-10 rounded-xl border-2 border-current/30 bg-transparent px-2 font-medium">
              <option value="en" className="text-neutral-900">
                English
              </option>
              <option value="hi" className="text-neutral-900">
                हिन्दी
              </option>
            </select>
          </label>
        )}
      </div>
      {categories.length > 1 && (
        <div className={`-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:thin] ${stickyBg ? "sticky top-0 z-10" : ""}`} style={stickyBg ? { background: stickyBg } : undefined} role="group" aria-label="Categories">
          <button type="button" className={chip(!cat)} aria-pressed={!cat} onClick={() => setCat(null)}>
            {hi ? "सभी" : "All"}
          </button>
          {categories.map((c) => (
            <button key={c} type="button" className={chip(cat === c)} aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>
              {catName(c)}
            </button>
          ))}
        </div>
      )}

      {groups.length === 0 && <p className="mt-6 text-center text-sm opacity-70">{hi ? "कुछ नहीं मिला।" : "Nothing found."}</p>}
      {groups.map((g) => (
        <div key={g.c} className="mt-5">
          <h2 className="text-lg font-semibold" style={{ fontFamily: "inherit", fontStyle: "normal" }}>
            {catName(g.c)}
          </h2>
          {view === "text" ? <ul className="mt-1 divide-y divide-current/15">{g.list.map(textRow)}</ul> : <ul className={`mt-2 grid gap-3 ${view === "grid" ? "grid-cols-2" : ""}`}>{g.list.map(card)}</ul>}
        </div>
      ))}
      <p className="mt-5 text-center text-xs">{ALLERGY_NOTE[lang]}</p>
      {!preview && <p className="mt-1 text-center text-xs opacity-80">{hi ? "कीमतें रेस्टोरेंट द्वारा तय की गई हैं।" : "Prices are set by the restaurant."}</p>}
      {opened && <Dish key={opened.id} x={opened} lang={lang} accent={accent} pair={pairLine(opened)} onClose={() => setOpenId(null)} />}
    </section>
  );
}

/** Sizes with their prices, or extras with what each adds. `free` is the word for an extra that costs nothing. */
function Choices({ title, list, free }: { title: string; list: Choice[]; free?: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-1 text-sm">
        {list.map((s, i) => (
          <li key={i} className="flex justify-between gap-3 py-0.5">
            <span className="min-w-0 break-words">{s.name}</span>
            <span className="shrink-0 font-semibold tabular-nums">{free ? (s.price ? `+ ${rupees(s.price)}` : free) : rupees(s.price)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One dish on its own: the large photo, sizes, ingredients and allergens. Escape, Close or the space around it closes it. */
function Dish({ x, lang, accent, pair, onClose }: { x: MenuItem; lang: Lang; accent: string; pair: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const hi = lang === "hi";
  const name = nameIn(x, hi);
  const facts = [x.veg === "veg" ? (hi ? "वेज" : "Veg") : x.veg === "nonveg" ? (hi ? "नॉन-वेज" : "Non-veg") : null, x.spice ? SPICE_LABEL[x.spice][lang] : null].filter(Boolean).join(" · ");
  const heading = { color: accent, fontFamily: "inherit", fontStyle: "normal" };
  return (
    <dialog
      ref={ref}
      aria-label={name}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-3xl bg-white p-0 text-neutral-900 backdrop:bg-black/60"
    >
      {x.image && <Photo x={x} name={name} large now accent={accent} className="aspect-square w-full" />}
      <div className="space-y-4 p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 text-xl leading-snug font-bold break-words" style={{ fontFamily: "inherit", fontStyle: "normal" }}>
              {name}
            </h2>
            <span className="pt-0.5 text-lg">
              <Price x={x} hi={hi} />
            </span>
          </div>
          {facts && (
            <p className="mt-1 flex items-center gap-2 text-sm">
              <VegMark veg={x.veg} />
              {facts}
            </p>
          )}
          {x.badges?.length ? (
            <div className="mt-2" style={{ color: accent }}>
              <Badges x={x} lang={lang} />
            </div>
          ) : null}
          {descIn(x, hi) && <p className="mt-2 text-sm text-neutral-700">{descIn(x, hi)}</p>}
        </div>
        {x.sizes?.length ? <Choices title={hi ? "साइज़" : "Sizes"} list={x.sizes} /> : null}
        {x.addons?.length ? <Choices title={hi ? "अतिरिक्त" : "Extras"} list={x.addons} free={hi ? "मुफ़्त" : "Free"} /> : null}
        {x.ingredients && (
          <div>
            <h3 className="text-sm font-semibold" style={heading}>
              {hi ? "सामग्री" : "Ingredients"}
            </h3>
            <p className="mt-0.5 text-sm">{x.ingredients}</p>
          </div>
        )}
        <div>
          <h3 className="text-sm font-semibold" style={heading}>
            {hi ? "एलर्जी की जानकारी" : "Contains (allergen)"}
          </h3>
          {/* Never "no allergens": an empty list only means the owner has not ticked any. */}
          <p className="mt-0.5 text-sm">{x.allergens?.length ? x.allergens.map((a) => ALLERGEN_LABEL[a][lang]).join(", ") : hi ? "सामग्री के बारे में स्टाफ़ से पूछें" : "Ask staff about ingredients"}</p>
          <p className="mt-1 text-xs text-neutral-600">{ALLERGY_NOTE[lang]}</p>
        </div>
        {pair && <p className="text-sm">{pair}</p>}
        <button type="button" onClick={() => ref.current?.close()} className="h-12 w-full cursor-pointer rounded-full font-semibold text-white" style={{ background: accent }}>
          {hi ? "बंद करें" : "Close"}
        </button>
      </div>
    </dialog>
  );
}
