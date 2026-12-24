"use client";

/* eslint-disable @next/next/no-img-element -- local photos shown before they are uploaded */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { createFreeCardAction, savePageAction, uploadPageImageAction } from "@/components/link-page/actions";
import { fitInside, shrinkPhoto } from "@/components/link-page/image-tools";
import { PAGE_LIMITS, pageImageUrl, type PageDoc } from "@/lib/pages/doc";
import { menuDoc, menuForm } from "@/lib/pages/simple";

/** Under the server's 900 KB upload limit (lib/pages/images.ts). */
const UPLOAD_LIMIT = 880_000;
/** Phones take big photos; they are made smaller here before upload. */
const MAX_PICK = 25_000_000;
const PHOTO_TYPES = "image/png,image/jpeg,image/webp";

/** A menu page: already uploaded (id), or a photo picked on this phone waiting for Save. */
type Pg = { key: string; id?: string; file?: File; url: string };

const newKey = () => crypto.randomUUID();

/**
 * The free menu (guide page 14): name, contact, menu photos in order, on or off. Save makes the menu page, its QR and
 * link at once; a new menu gets its card on the first save.
 */
export function MenuManager(props: { card: { id: string; serial: string } | null; draft: PageDoc | null; version: number }) {
  const router = useRouter();
  const start = props.draft ? menuForm(props.draft) : { name: "", phone: "", whatsapp: true, map: "", logo: null, pages: [], off: false };
  const [card, setCard] = useState(props.card);
  const [version, setVersion] = useState(props.version);
  const [name, setName] = useState(start.name);
  const [phone, setPhone] = useState(start.phone);
  const [whatsapp, setWhatsapp] = useState(start.whatsapp);
  const [map, setMap] = useState(start.map);
  const [off, setOff] = useState(start.off);
  const [logo, setLogo] = useState<{ id: string | null; file?: File; url: string | null }>({ id: start.logo, url: start.logo ? pageImageUrl(start.logo) : null });
  const [pages, setPages] = useState<Pg[]>(start.pages.map((id) => ({ key: id, id, url: pageImageUrl(id) })));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const photos = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);

  // Local previews are object URLs: let them go when the page closes.
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const localUrl = (f: File) => {
    const u = URL.createObjectURL(f);
    urls.current.push(u);
    return u;
  };

  const change = () => setSaved(false);
  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    const picked = [...files].filter((f) => f.size <= MAX_PICK);
    if (picked.length < files.length) setError("A photo was too large (over 25 MB) and was left out.");
    const room = PAGE_LIMITS.menuPages - pages.length;
    if (picked.length > room) setError(`A menu can have up to ${PAGE_LIMITS.menuPages} pages.`);
    setPages((p) => [...p, ...picked.slice(0, Math.max(0, room)).map((file) => ({ key: newKey(), file, url: localUrl(file) }))]);
    change();
  };
  const move = (i: number, by: number) => {
    setPages((p) => {
      const n = [...p];
      [n[i], n[i + by]] = [n[i + by], n[i]];
      return n;
    });
    change();
  };
  const replace = (i: number, file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PICK) return setError("That photo is too large (over 25 MB).");
    setPages((p) => p.map((x, j) => (j === i ? { key: newKey(), file, url: localUrl(file) } : x)));
    change();
  };

  async function upload(cardId: string, kind: "menu" | "logo", blob: Blob): Promise<string> {
    const fd = new FormData();
    fd.set("cardId", cardId);
    fd.set("kind", kind);
    fd.set("file", blob, `${kind}.${blob.type === "image/png" ? "png" : blob.type === "image/jpeg" ? "jpg" : "webp"}`);
    const r = await uploadPageImageAction(fd);
    if (!r.ok) throw new Error(r.error);
    return r.id;
  }

  async function save() {
    setError("");
    if (!name.trim()) return setError("Add the name of your restaurant or shop.");
    if (!pages.length) return setError("Add a photo of your menu.");
    try {
      let c = card;
      if (!c) {
        setBusy("Making your menu…");
        const r = await createFreeCardAction("menu");
        if (!r.ok) throw new Error(r.error);
        c = { id: r.cardId, serial: r.serial };
        setCard(c);
      }
      const ids: string[] = [];
      const done: Pg[] = [];
      for (const [i, pg] of pages.entries()) {
        if (pg.id) {
          ids.push(pg.id);
          done.push(pg);
          continue;
        }
        setBusy(`Uploading page ${i + 1} of ${pages.length}…`);
        const id = await upload(c.id, "menu", await shrinkPhoto(pg.file!, { w: 1600, h: 2400 }, UPLOAD_LIMIT));
        ids.push(id);
        done.push({ ...pg, id });
      }
      setPages(done);
      let logoId = logo.id;
      if (logo.file) {
        setBusy("Uploading the logo…");
        logoId = await upload(c.id, "logo", await fitInside(logo.file, 512, 512));
        setLogo({ id: logoId, url: pageImageUrl(logoId) });
      }
      setBusy("Saving…");
      const doc = menuDoc(props.draft, { name, phone, whatsapp, map, logo: logoId, pages: ids, off }, newKey);
      const r = await savePageAction({ cardId: c.id, doc, publish: true, version });
      if (!r.ok) throw new Error(r.error);
      setVersion(r.version);
      setSaved(true);
      if (!props.card) router.push(`/my-cards/${c.serial}?ready=1`);
      else router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5">
      {error && <Alert>{error}</Alert>}
      {saved && props.card && <Alert kind="success">Saved. Guests see the new menu on their next scan.</Alert>}

      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="text-lg">Your business</h2>
        <Field label="Restaurant, café or shop name">
          <Input value={name} onChange={(e) => (setName(e.target.value), change())} maxLength={PAGE_LIMITS.name} placeholder="Sample Café" required />
        </Field>
        <Field label="Contact number" hint="Guests can call you from the menu. It is also shown if you switch the menu off.">
          <Input value={phone} onChange={(e) => (setPhone(e.target.value), change())} type="tel" inputMode="tel" maxLength={30} placeholder="+91 98765 43210" />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={whatsapp} onChange={(e) => (setWhatsapp(e.target.checked), change())} className="size-4 accent-primary" />
          This number is on WhatsApp
        </label>
        <Field label="Google Maps link (optional)">
          <Input value={map} onChange={(e) => (setMap(e.target.value), change())} inputMode="url" maxLength={500} placeholder="https://maps.app.goo.gl/…" />
        </Field>
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Logo (optional)</span>
          <div className="flex items-center gap-3">
            {logo.url && <img src={logo.url} alt="" className="size-12 rounded-lg border border-border object-contain" />}
            <input
              ref={logoInput}
              type="file"
              accept={PHOTO_TYPES}
              className="sr-only"
              tabIndex={-1}
              aria-label="Logo"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > MAX_PICK) return setError("That logo is too large (over 25 MB).");
                setLogo({ id: null, file: f, url: localUrl(f) });
                change();
              }}
            />
            <Button type="button" variant="secondary" className="h-8 px-3" onClick={() => logoInput.current?.click()}>
              {logo.url ? "Change" : "Add logo"}
            </Button>
            {logo.url && (
              <Button type="button" variant="ghost" className="h-8 px-3" onClick={() => (setLogo({ id: null, url: null }), change())}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-lg">Menu pages</h2>
          <p className="text-sm text-muted-foreground">A clear photo of each page of your menu, in the order guests should see them. Up to {PAGE_LIMITS.menuPages} pages.</p>
        </div>
        {pages.length > 0 && (
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {pages.map((pg, i) => (
              <li key={pg.key} className="overflow-hidden rounded-xl border border-border bg-muted/40">
                <img src={pg.url} alt={`Menu page ${i + 1}`} className="aspect-[3/4] w-full bg-white object-contain" />
                <div className="flex flex-wrap items-center justify-between gap-1 p-2 text-xs">
                  <span className="font-medium">
                    Page {i + 1}
                    {!pg.id && <span className="ml-1 text-muted-foreground">(new)</span>}
                  </span>
                  <span className="flex gap-1">
                    <IconButton label={`Move page ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </IconButton>
                    <IconButton label={`Move page ${i + 1} down`} disabled={i === pages.length - 1} onClick={() => move(i, 1)}>
                      ↓
                    </IconButton>
                  </span>
                </div>
                <div className="flex border-t border-border text-xs">
                  <label className="flex-1 cursor-pointer py-1.5 text-center font-medium text-primary hover:bg-muted">
                    Replace
                    <input type="file" accept={PHOTO_TYPES} className="sr-only" onChange={(e) => (replace(i, e.target.files?.[0]), (e.target.value = ""))} />
                  </label>
                  <button type="button" className="flex-1 cursor-pointer border-l border-border py-1.5 font-medium text-danger hover:bg-muted" onClick={() => (setPages((p) => p.filter((_, j) => j !== i)), change())}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <input ref={photos} type="file" accept={PHOTO_TYPES} multiple className="sr-only" tabIndex={-1} aria-label="Menu photos" onChange={(e) => (addPhotos(e.target.files), (e.target.value = ""))} />
        <Button type="button" variant="secondary" onClick={() => photos.current?.click()} disabled={pages.length >= PAGE_LIMITS.menuPages}>
          + Add menu photos
        </Button>
      </Card>

      {props.card && (
        <Card className="p-5 sm:p-6">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={!off} onChange={(e) => (setOff(!e.target.checked), change())} className="mt-1 size-4 accent-primary" />
            <span>
              <span className="block font-medium">Guests can see the menu</span>
              <span className="text-sm text-muted-foreground">Switched off, the QR shows &ldquo;This menu is not available&rdquo; with your contact number. Nothing is deleted.</span>
            </span>
          </label>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={!!busy} className="h-11 px-6">
          {busy || (props.card ? "Save menu" : "Save and get my QR")}
        </Button>
        <p className="text-sm text-muted-foreground">Free. The QR and link stay the same when you change the menu later.</p>
      </div>
    </div>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-7 cursor-pointer place-items-center rounded-md border border-border bg-card disabled:cursor-default disabled:opacity-30">
      {children}
    </button>
  );
}
