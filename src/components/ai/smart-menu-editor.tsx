"use client";

/* eslint-disable @next/next/no-img-element -- small thumbnails of the menu's own photos */
import { useMemo, useState } from "react";
import { savePageAction } from "@/components/link-page/actions";
import { SmartMenu } from "@/components/link-page/smart-menu";
import { Alert, Button, Card, Input, Select } from "@/components/ui";
import { menuCategories, PAGE_LIMITS as L, pageImageUrl, type MenuItem, type PageDoc } from "@/lib/pages/doc";
import { MENU_THEME, MENU_THEMES, MENU_VIEWS, VIEW_LABEL, type MenuTheme, type MenuView } from "@/lib/pages/menu";
import { DishDetails } from "./dish-details";
import { menuDescribeAction, menuPairsAction, menuReadAction, menuTranslateAction } from "./actions";

export type MenuAiFlags = { read: boolean; describe: boolean; translate: boolean; pairs: boolean };

const BATCH = 120;
const newItem = (category: string): MenuItem => ({ id: crypto.randomUUID(), name: "", category, price: null, veg: null, available: true, description: "", pair: null });
const asText = (x: MenuItem) => ({ id: x.id, name: x.name, category: x.category, description: x.description || undefined });

/**
 * The smart menu manager (guide page 16): AI reads the photo into items, the owner corrects them, adds prices, veg
 * marks and sold out, and publishes; the same QR then shows the list. Every AI answer only fills in the form: nothing
 * reaches guests until the owner presses Save and publish.
 */
export function SmartMenuEditor(props: { card: { id: string; serial: string }; draft: PageDoc; version: number; ai: MenuAiFlags }) {
  const menu = props.draft.menu ?? { pages: [], off: false };
  const [items, setItems] = useState<MenuItem[]>(menu.items ?? []);
  const [smart, setSmart] = useState(menu.smart ?? false);
  const [view, setView] = useState<MenuView>(menu.view ?? "text");
  const [theme, setTheme] = useState<MenuTheme | null>(menu.theme ?? null);
  const [open, setOpen] = useState<string | null>(null);
  const [catsHi, setCatsHi] = useState(menu.categoriesHi ?? []);
  const [version, setVersion] = useState(props.version);
  const [filter, setFilter] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  /** Why saving did not work, shown beside the button. */
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);
  const categories = useMemo(() => menuCategories(items), [items]);
  const shown = filter ? items.filter((x) => x.category === filter) : items;
  const named = items.filter((x) => x.name.trim());
  const look = theme ? MENU_THEME[theme] : null;
  const back = look?.colours ?? props.draft.colours;

  const change = (next: MenuItem[]) => {
    setItems(next);
    setSaved(false);
    setSaveError("");
  };
  const patch = (id: string, p: Partial<MenuItem>) => change(items.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const remove = (id: string) => change(items.filter((x) => x.id !== id).map((x) => (x.pair === id ? { ...x, pair: null } : x)));

  /** Swaps a dish with the one before or after it in its own category, which is the order guests see. */
  const move = (x: MenuItem, by: 1 | -1) => {
    const same = items.filter((y) => y.category === x.category);
    const other = same[same.indexOf(x) + by];
    if (other) change(items.map((y) => (y === x ? other : y === other ? x : y)));
  };

  async function run<T>(label: string, call: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, apply: (data: T) => string) {
    setBusy(label);
    setError("");
    setNotice("");
    const r = await call().catch(() => ({ ok: false as const, error: "The AI could not answer just now. Please try again." }));
    setBusy("");
    if (r.ok) setNotice(apply(r.data));
    else setError(r.error);
  }

  const readPhoto = (imageId: string, n: number) =>
    run(
      `read-${imageId}`,
      async () => {
        const r = await menuReadAction({ cardId: props.card.id, imageId });
        return r.ok ? { ok: true as const, data: r.items } : r;
      },
      (found) => {
        const room = L.menuItems - items.length;
        change([...items, ...found.slice(0, room)]);
        if (!smart && found.length) setSmart(true);
        return found.length ? `AI read ${Math.min(found.length, room)} items from photo ${n}. Please check names and prices before publishing.` : `AI found no items on photo ${n}. You can add them by hand.`;
      },
    );

  const describe = () => {
    const todo = named.filter((x) => !x.description).slice(0, BATCH);
    return run(
      "describe",
      () => menuDescribeAction({ cardId: props.card.id, items: todo.map(asText) }),
      (lines) => {
        change(items.map((x) => (lines[x.id] && !x.description ? { ...x, description: lines[x.id] } : x)));
        return `Wrote ${Object.keys(lines).length} descriptions. Edit or delete any of them.`;
      },
    );
  };

  const translate = () => {
    const todo = [...named.filter((x) => !x.hi?.name), ...named.filter((x) => x.hi?.name)].slice(0, BATCH);
    return run(
      "translate",
      () => menuTranslateAction({ cardId: props.card.id, items: todo.map(asText) }),
      (t) => {
        change(items.map((x) => (t.items[x.id] ? { ...x, hi: t.items[x.id] } : x)));
        const merged = new Map(catsHi.map((c) => [c.name, c.hi]));
        for (const c of t.categories) merged.set(c.name, c.hi);
        setCatsHi([...merged].map(([name, hi]) => ({ name, hi })));
        return `Translated ${Object.keys(t.items).length} items into Hindi. Please check them: guests can now choose हिन्दी.`;
      },
    );
  };

  const pairs = () =>
    run(
      "pairs",
      () => menuPairsAction({ cardId: props.card.id, items: named.slice(0, BATCH).map(asText) }),
      (p) => {
        change(items.map((x) => (x.id in p ? { ...x, pair: p[x.id] } : x)));
        return `Suggested "Goes well with" for ${Object.values(p).filter(Boolean).length} items. Change or remove any of them.`;
      },
    );

  async function save() {
    setSaveError("");
    setNotice("");
    const empty = items.findIndex((x) => !x.name.trim());
    if (empty >= 0) return setSaveError(`Item ${empty + 1} has no name. Add one or delete the item.`);
    if (smart && !items.length) return setSaveError("Add at least one item, or show guests your photos.");
    // Rows left empty are dropped; a named size or extra needs its price.
    const tidy = (l: MenuItem["sizes"]) => l?.filter((c) => c.name.trim() || c.price);
    const clean = items.map((x) => ({ ...x, ...(x.sizes ? { sizes: tidy(x.sizes) } : {}), ...(x.addons ? { addons: tidy(x.addons) } : {}) }));
    const half = clean.find((x) => [...(x.sizes ?? []), ...(x.addons ?? [])].some((c) => !c.name.trim()) || x.sizes?.some((c) => !c.price));
    if (half) {
      setOpen(half.id);
      return setSaveError(`${half.name}: give every size and extra a name, and every size a price.`);
    }
    setBusy("save");
    const used = new Set(categories);
    const doc: PageDoc = { ...props.draft, menu: { ...menu, smart, view, theme: theme ?? undefined, items: clean, categoriesHi: catsHi.filter((c) => used.has(c.name) && c.hi.trim()) } };
    const r = await savePageAction({ cardId: props.card.id, doc, publish: true, version }).catch(() => null);
    setBusy("");
    if (r?.ok) {
      setVersion(r.version);
      setSaved(true);
    } else setSaveError(r?.error ?? "Could not save. Please try again.");
  }

  const aiButton = (label: string, key: string, on: boolean, onClick: () => void, title: string) => (
    <Button type="button" variant="secondary" onClick={onClick} disabled={!on || !!busy || named.length === 0} title={on ? title : "Switched off at the moment"}>
      {busy === key ? "Working…" : label}
    </Button>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0 space-y-4">
        <Card className="space-y-3 p-5">
          <h2 className="text-lg">1. Read your menu photos</h2>
          {menu.pages.length === 0 ? (
            <p className="text-sm text-muted-foreground">Upload your menu photos first on the Edit menu page, or add items by hand below.</p>
          ) : (
            <ul className="flex flex-wrap gap-3">
              {menu.pages.map((id, i) => (
                <li key={id} className="w-28 space-y-1.5 text-center">
                  <img src={pageImageUrl(id)} alt={`Menu photo ${i + 1}`} className="h-36 w-28 rounded-lg border border-border object-cover" />
                  <Button type="button" variant="secondary" className="h-8 w-full px-2 text-xs" disabled={!props.ai.read || !!busy} onClick={() => readPhoto(id, i + 1)}>
                    {busy === `read-${id}` ? "Reading…" : "Read items"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {!props.ai.read && <p className="text-xs text-muted-foreground">Reading photos is switched off at the moment. You can still type items in.</p>}
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg">2. Check the items</h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {items.length} of {L.menuItems}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {aiButton("Write descriptions", "describe", props.ai.describe, describe, "One short line for items without one")}
            {aiButton("Translate to Hindi", "translate", props.ai.translate, translate, "Names, descriptions and categories")}
            {aiButton('Suggest "Goes well with"', "pairs", props.ai.pairs, pairs, "A matching item for each one")}
          </div>
          {notice && <Alert kind="success">{notice}</Alert>}
          {error && <Alert>{error}</Alert>}

          {categories.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Show category">
              {[null, ...categories].map((c) => (
                <Button key={c ?? "all"} type="button" variant={filter === c ? "primary" : "secondary"} className="h-8 shrink-0 px-3" aria-pressed={filter === c} onClick={() => setFilter(c)}>
                  {c ?? "All"}
                </Button>
              ))}
            </div>
          )}

          <datalist id="menu-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <ul className="space-y-3">
            {shown.map((x) => (
              <li key={x.id} className={`space-y-2 rounded-xl border border-border p-3 ${x.available ? "" : "bg-muted/60"}`}>
                <div className="grid gap-2 sm:grid-cols-[1fr_10rem_6.5rem]">
                  <Input aria-label="Item name" placeholder="Item name" value={x.name} maxLength={L.itemName} onChange={(e) => patch(x.id, { name: e.target.value })} />
                  <Input aria-label="Category" placeholder="Category" list="menu-categories" value={x.category} maxLength={L.category} onChange={(e) => patch(x.id, { category: e.target.value })} />
                  <Input
                    aria-label="Price in rupees"
                    placeholder="₹ Price"
                    inputMode="numeric"
                    value={x.price ?? ""}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d]/g, "");
                      patch(x.id, { price: v ? Math.min(L.price, Number(v)) : null });
                    }}
                  />
                </div>
                <Input aria-label="Short description" placeholder="Short description (optional)" value={x.description} maxLength={L.itemDescription} onChange={(e) => patch(x.id, { description: e.target.value })} />
                {x.hi && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input aria-label="Name in Hindi" lang="hi" value={x.hi.name} maxLength={L.itemName} onChange={(e) => patch(x.id, { hi: { ...x.hi!, name: e.target.value } })} />
                    <Input aria-label="Description in Hindi" lang="hi" value={x.hi.description} maxLength={L.itemDescription} onChange={(e) => patch(x.id, { hi: { ...x.hi!, description: e.target.value } })} />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Select aria-label="Veg or non-veg" className="w-auto!" value={x.veg ?? ""} onChange={(e) => patch(x.id, { veg: (e.target.value || null) as MenuItem["veg"] })}>
                    <option value="">No mark</option>
                    <option value="veg">Veg</option>
                    <option value="nonveg">Non-veg</option>
                  </Select>
                  <Button type="button" variant={x.available ? "secondary" : "danger"} className="h-10" aria-pressed={!x.available} onClick={() => patch(x.id, { available: !x.available })}>
                    {x.available ? "Available" : "Sold out"}
                  </Button>
                  <Select aria-label="Goes well with" className="w-auto! max-w-56" value={x.pair ?? ""} onChange={(e) => patch(x.id, { pair: e.target.value || null })}>
                    <option value="">Goes well with: nothing</option>
                    {named
                      .filter((y) => y.id !== x.id)
                      .map((y) => (
                        <option key={y.id} value={y.id}>
                          Goes well with: {y.name}
                        </option>
                      ))}
                  </Select>
                  <Button type="button" variant="secondary" className="h-10" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
                    {open === x.id ? "Hide details" : "Photo and details"}
                  </Button>
                  <span className="ml-auto flex">
                    <Button type="button" variant="ghost" className="px-3!" aria-label={`Move ${x.name || "item"} up`} onClick={() => move(x, -1)}>
                      ↑
                    </Button>
                    <Button type="button" variant="ghost" className="px-3!" aria-label={`Move ${x.name || "item"} down`} onClick={() => move(x, 1)}>
                      ↓
                    </Button>
                    <Button type="button" variant="ghost" className="text-danger" onClick={() => remove(x.id)}>
                      Delete
                    </Button>
                  </span>
                </div>
                {open === x.id && <DishDetails cardId={props.card.id} item={x} patch={(p) => patch(x.id, p)} />}
              </li>
            ))}
          </ul>
          <Button type="button" variant="secondary" disabled={items.length >= L.menuItems} onClick={() => change([...items, newItem(filter ?? categories[categories.length - 1] ?? "Menu")])}>
            + Add item
          </Button>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-lg">3. Choose the look</h2>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-medium">Colours</legend>
            {[null, ...MENU_THEMES].map((t) => {
              const c = t ? MENU_THEME[t].colours : props.draft.colours;
              return (
                <button
                  key={t ?? "own"}
                  type="button"
                  aria-pressed={theme === t}
                  onClick={() => (setTheme(t), setSaved(false))}
                  className={`w-32 cursor-pointer rounded-xl border-2 p-1.5 text-left text-xs ${theme === t ? "border-primary" : "border-border"}`}
                >
                  <span className="grid h-10 place-items-center rounded-lg text-sm font-bold" style={{ background: c.bg, color: c.text }}>
                    Menu
                  </span>
                  <span className="mt-1 block font-medium">{t ? MENU_THEME[t].name : "My page colours"}</span>
                  <span className="block text-muted-foreground">{t ? MENU_THEME[t].best : "From your page"}</span>
                </button>
              );
            })}
          </fieldset>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-medium">Layout</legend>
            {MENU_VIEWS.map((v) => (
              <Button key={v} type="button" variant={view === v ? "primary" : "secondary"} aria-pressed={view === v} onClick={() => (setView(v), setSaved(false))}>
                {VIEW_LABEL[v]}
              </Button>
            ))}
          </fieldset>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-lg">4. Publish</h2>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-medium">Guests see</legend>
            <Button type="button" variant={smart ? "secondary" : "primary"} aria-pressed={!smart} onClick={() => (setSmart(false), setSaved(false))}>
              Menu photos
            </Button>
            <Button type="button" variant={smart ? "primary" : "secondary"} aria-pressed={smart} onClick={() => (setSmart(true), setSaved(false))}>
              Item list
            </Button>
          </fieldset>
          {saveError && <Alert>{saveError}</Alert>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={save} disabled={!!busy}>
              {busy === "save" ? "Saving…" : "Save and publish"}
            </Button>
            {saved && (
              <span role="status" className="text-sm text-success">
                Published. The same QR shows it now.
              </span>
            )}
          </div>
        </Card>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Guest view</p>
        <div className="max-h-[70vh] overflow-y-auto rounded-3xl border-8 border-foreground/80 px-4 pb-6" style={smart ? { background: back.bg, color: back.text } : { background: props.draft.colours.bg, color: props.draft.colours.text }}>
          <p className="pt-4 text-center text-lg font-bold">{props.draft.name || "Your menu"}</p>
          {smart && items.length ? (
            <SmartMenu items={items.filter((x) => x.name.trim())} categoriesHi={catsHi} view={view} accent={look?.accent} preview />
          ) : (
            <p className="mt-6 text-center text-sm opacity-70">{smart ? "Your items appear here." : "Guests see your menu photos."}</p>
          )}
        </div>
      </aside>
    </div>
  );
}
