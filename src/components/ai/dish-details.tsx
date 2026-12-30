"use client";

/* eslint-disable @next/next/no-img-element -- a small thumbnail of the owner's own photo */
import { useRef, useState } from "react";
import { uploadPageImageAction } from "@/components/link-page/actions";
import { Cropper } from "@/components/link-page/cropper";
import { rotateQuarter, shrinkPhoto } from "@/components/link-page/image-tools";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { PAGE_LIMITS as L, pageThumbUrl, type MenuItem } from "@/lib/pages/doc";
import { ALLERGEN_LABEL, ALLERGENS, BADGE_LABEL, DISH_BADGES, SPICE_LABEL, SPICE_LEVELS, type Choice, type Spice } from "@/lib/pages/menu";

type Patch = (p: Partial<MenuItem>) => void;
const MAX_DISH_PHOTO = 10_000_000;
/** Just under what the server takes. */
const UPLOAD_LIMIT = 880_000;

const toggled = <T,>(all: readonly T[], list: T[] | undefined, x: T) => all.filter((y) => (y === x ? !list?.includes(y) : list?.includes(y)));

/** Everything about a dish beyond its line on the menu (client menu plan, sections 3 and 4). All of it is optional. */
export function DishDetails({ cardId, item: x, patch }: { cardId: string; item: MenuItem; patch: Patch }) {
  return (
    <div className="space-y-4 rounded-xl bg-muted/60 p-3 text-sm">
      <DishPhoto cardId={cardId} item={x} patch={patch} />
      <label className="block space-y-1">
        <span className="font-medium">Ingredients</span>
        <Textarea className="min-h-16" value={x.ingredients ?? ""} maxLength={L.ingredients} placeholder="Paneer, curd, capsicum, onion, spices, oil" onChange={(e) => patch({ ingredients: e.target.value || undefined })} />
      </label>
      <fieldset className="min-w-0">
        <legend className="font-medium">Contains (allergens)</legend>
        <p className="text-xs text-muted-foreground">Tick only what you are sure about. With nothing ticked, guests read &quot;Ask staff about ingredients&quot;.</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
          {ALLERGENS.map((a) => (
            <label key={a} className="flex items-center gap-1.5">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={x.allergens?.includes(a) ?? false} onChange={() => patch({ allergens: toggled(ALLERGENS, x.allergens, a) })} />
              {ALLERGEN_LABEL[a].en}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="font-medium">Labels</legend>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          {DISH_BADGES.map((b) => (
            <label key={b} className="flex items-center gap-1.5">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={x.badges?.includes(b) ?? false} onChange={() => patch({ badges: toggled(DISH_BADGES, x.badges, b) })} />
              {BADGE_LABEL[b].en}
            </label>
          ))}
          <Select aria-label="How spicy" className="w-auto!" value={x.spice ?? ""} onChange={(e) => patch({ spice: (e.target.value || undefined) as Spice | undefined })}>
            <option value="">Spice: not said</option>
            {SPICE_LEVELS.map((s) => (
              <option key={s} value={s}>
                {SPICE_LABEL[s].en}
              </option>
            ))}
          </Select>
        </div>
      </fieldset>
      <ChoiceRows title="Sizes" hint="Half, Full… each with its own price. Guests then see these instead of the one price above." what="size" list={x.sizes ?? []} max={L.sizes} onChange={(sizes) => patch({ sizes: sizes.length ? sizes : undefined })} />
      <ChoiceRows title="Extras" hint="Extra cheese, extra gravy… each adds to the price." what="extra" list={x.addons ?? []} max={L.addons} onChange={(addons) => patch({ addons: addons.length ? addons : undefined })} />
    </div>
  );
}

function ChoiceRows({ title, hint, what, list, max, onChange }: { title: string; hint: string; what: string; list: Choice[]; max: number; onChange: (l: Choice[]) => void }) {
  const set = (i: number, p: Partial<Choice>) => onChange(list.map((c, j) => (j === i ? { ...c, ...p } : c)));
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="font-medium">{title}</legend>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {list.map((c, i) => (
        <div key={i} className="flex gap-2">
          <Input aria-label={`Name of ${what} ${i + 1}`} className="px-2.5!" placeholder="Name" value={c.name} maxLength={L.choice} onChange={(e) => set(i, { name: e.target.value })} />
          <Input
            aria-label={`Price of ${what} ${i + 1} in rupees`}
            className="w-20! shrink-0 px-2.5!"
            placeholder="₹ Price"
            inputMode="numeric"
            value={c.price || ""}
            onChange={(e) => set(i, { price: Math.min(L.price, Number(e.target.value.replace(/[^\d]/g, "")) || 0) })}
          />
          <Button type="button" variant="ghost" className="shrink-0 px-2! text-danger" aria-label={`Remove ${what} ${i + 1}`} title="Remove" onClick={() => onChange(list.filter((_, j) => j !== i))}>
            ✕
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" className="h-8 px-3" disabled={list.length >= max} onClick={() => onChange([...list, { name: "", price: 0 }])}>
        + Add {what}
      </Button>
    </fieldset>
  );
}

function DishPhoto({ cardId, item: x, patch }: { cardId: string; item: MenuItem; patch: Patch }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const choose = (f: File | undefined) => {
    setError("");
    if (!f) return;
    if (f.size > MAX_DISH_PHOTO) return setError("That photo is over 10 MB. Choose a smaller one.");
    setFile(f);
  };
  const upload = async (cropped: Blob) => {
    setFile(null);
    setBusy(true);
    try {
      const small = await shrinkPhoto(new File([cropped], "dish", { type: cropped.type }), { w: 1200, h: 1200 }, UPLOAD_LIMIT);
      const form = new FormData();
      form.set("cardId", cardId);
      form.set("kind", "dish");
      form.set("file", small, "dish");
      const r = await uploadPageImageAction(form);
      if (r.ok) patch({ image: r.id });
      else setError(r.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload the photo. Please try again.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-2">
      <p className="font-medium">Photo of the dish</p>
      {file ? (
        <div className="max-w-72 space-y-2">
          <Button type="button" variant="secondary" className="h-8 px-3" onClick={() => rotateQuarter(file).then(setFile, () => setError("That photo could not be turned."))}>
            Turn the photo
          </Button>
          <Cropper key={`${file.name}-${file.lastModified}-${file.size}`} file={file} aspect={1} out={{ w: 1200, h: 1200 }} onDone={upload} onCancel={() => setFile(null)} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {x.image && <img src={pageThumbUrl(x.image)} alt="" width={64} height={64} className="size-16 rounded-lg border border-border object-cover" />}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label={`Photo of ${x.name || "the dish"}`} onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />
          <Button type="button" variant="secondary" className="h-8 px-3" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Uploading…" : x.image ? "Change photo" : "Add photo"}
          </Button>
          {x.image && (
            <Button type="button" variant="ghost" className="h-8 px-3" onClick={() => patch({ image: undefined })}>
              Remove
            </Button>
          )}
          <span className="text-xs text-muted-foreground">Your own photo. JPG, PNG or WebP, up to 10 MB.</span>
        </div>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
