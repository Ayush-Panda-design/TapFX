"use client";

import { useMemo, useState } from "react";
import { menuCategories, type MenuItem } from "@/lib/pages/doc";

const rupees = (n: number) => `₹${new Intl.NumberFormat("en-IN").format(n)}`;

/** The green or red square used on Indian menus, with words for screen readers. */
function VegMark({ veg }: { veg: MenuItem["veg"] }) {
  if (!veg) return null;
  const tone = veg === "veg" ? "text-success" : "text-danger";
  return (
    <span className={`inline-grid size-4 shrink-0 place-items-center rounded-[3px] border-2 border-current bg-white ${tone}`} role="img" aria-label={veg === "veg" ? "Veg" : "Non-veg"}>
      <span className="size-1.5 rounded-full bg-current" />
    </span>
  );
}

/**
 * The smart menu's guest view (guide page 16): categories, search, a veg-only filter and a language choice, with
 * sold-out items shown as such and a "Goes well with" hint. Colours come from the page around it.
 */
export function SmartMenu({ items, categoriesHi, preview }: { items: MenuItem[]; categoriesHi?: { name: string; hi: string }[]; preview?: boolean }) {
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const hasHindi = items.some((x) => x.hi?.name);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const hi = lang === "hi" && hasHindi;
  const catName = (c: string) => (hi ? categoriesHi?.find((x) => x.name === c)?.hi || c : c);
  const name = (x: MenuItem) => (hi && x.hi?.name ? x.hi.name : x.name);
  const desc = (x: MenuItem) => (hi && x.hi?.name ? x.hi.description : x.description);
  const byId = useMemo(() => new Map(items.map((x) => [x.id, x])), [items]);
  const categories = useMemo(() => menuCategories(items), [items]);
  const hasVeg = items.some((x) => x.veg);

  const needle = q.trim().toLowerCase();
  const shown = items.filter(
    (x) =>
      (!cat || x.category === cat) &&
      (!vegOnly || x.veg === "veg") &&
      (!needle || [x.name, x.description, x.hi?.name ?? "", x.hi?.description ?? ""].some((t) => t.toLowerCase().includes(needle))),
  );
  const groups = (cat ? [cat] : categories).map((c) => ({ c, list: shown.filter((x) => x.category === c) })).filter((g) => g.list.length);

  const chip = (on: boolean) => `shrink-0 rounded-full border-2 border-current px-3 py-1 text-sm font-medium ${on ? "" : "opacity-60"}`;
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
            className="h-10 w-full rounded-xl border-2 border-current/30 bg-transparent px-3 text-base placeholder:text-current/60 focus:border-current focus:outline-none"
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
            <select value={lang} onChange={(e) => setLang(e.target.value as "en" | "hi")} className="h-10 rounded-xl border-2 border-current/30 bg-transparent px-2 font-medium">
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>
        )}
      </div>
      {categories.length > 1 && (
        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Categories">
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
          <ul className="mt-1 divide-y divide-current/15">
            {g.list.map((x) => {
              const pair = x.pair ? byId.get(x.pair) : undefined;
              return (
                <li key={x.id} className={`py-3 ${x.available ? "" : "opacity-55"}`}>
                  <div className="flex items-start gap-2">
                    <span className="mt-1">
                      <VegMark veg={x.veg} />
                    </span>
                    <span className="min-w-0 flex-1 font-semibold break-words">{name(x)}</span>
                    {!x.available ? (
                      <span className="shrink-0 rounded-md border border-current px-1.5 text-xs font-semibold">{hi ? "ख़त्म" : "Sold out"}</span>
                    ) : (
                      x.price != null && <span className="shrink-0 font-semibold tabular-nums">{rupees(x.price)}</span>
                    )}
                  </div>
                  {desc(x) && <p className="mt-0.5 pl-6 text-sm opacity-80">{desc(x)}</p>}
                  {pair && pair.available && (
                    <p className="mt-1 pl-6 text-xs opacity-75">
                      {hi ? "इसके साथ अच्छा लगेगा:" : "Goes well with"} {name(pair)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {!preview && <p className="mt-4 text-center text-xs opacity-70">{hi ? "कीमतें रेस्टोरेंट द्वारा तय की गई हैं।" : "Prices are set by the restaurant."}</p>}
    </section>
  );
}
