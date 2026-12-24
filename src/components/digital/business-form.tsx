"use client";

/* eslint-disable @next/next/no-img-element -- a local photo shown before it is uploaded */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Field, Input, Textarea } from "@/components/ui";
import { createFreeCardAction, savePageAction, uploadPageImageAction } from "@/components/link-page/actions";
import { Cropper } from "@/components/link-page/cropper";
import { MAX_PICK_BYTES, PICTURE_TYPES } from "@/components/link-page/image-tools";
import { PAGE_LIMITS, pageImageUrl, type PageDoc } from "@/lib/pages/doc";
import { businessDoc, businessForm } from "@/lib/pages/simple";

/**
 * "My business card: Create" (guide page 19): photo, name, business, about and contact number. Save makes the
 * profile page, its QR and link at once. More buttons and colours are in the full editor afterwards.
 */
export function BusinessForm(props: { card: { id: string; serial: string } | null; draft: PageDoc | null; version: number }) {
  const router = useRouter();
  const start = props.draft ? businessForm(props.draft) : { photo: null, name: "", business: "", about: "", phone: "", email: "", whatsapp: true };
  const [card, setCard] = useState(props.card);
  const [version, setVersion] = useState(props.version);
  const [f, setF] = useState(start);
  const [photo, setPhoto] = useState<{ id: string | null; blob?: Blob; url: string | null }>({ id: start.photo, url: start.photo ? pageImageUrl(start.photo) : null });
  const [cropping, setCropping] = useState<File | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const local = useRef<string | null>(null);
  useEffect(() => () => void (local.current && URL.revokeObjectURL(local.current)), []);

  const set = (patch: Partial<typeof f>) => (setF((x) => ({ ...x, ...patch })), setSaved(false));

  async function save() {
    setError("");
    if (!f.name.trim()) return setError("Add your name.");
    if (!f.phone.trim()) return setError("Add your contact number, so people can save it.");
    try {
      let c = card;
      if (!c) {
        setBusy("Making your card…");
        const r = await createFreeCardAction("business");
        if (!r.ok) throw new Error(r.error);
        c = { id: r.cardId, serial: r.serial };
        setCard(c);
      }
      let photoId = photo.id;
      if (photo.blob) {
        setBusy("Uploading the photo…");
        const fd = new FormData();
        fd.set("cardId", c.id);
        fd.set("kind", "logo");
        fd.set("file", photo.blob, photo.blob.type === "image/webp" ? "photo.webp" : "photo.png");
        const r = await uploadPageImageAction(fd);
        if (!r.ok) throw new Error(r.error);
        photoId = r.id;
        setPhoto({ id: r.id, url: pageImageUrl(r.id) });
      }
      setBusy("Saving…");
      const doc = businessDoc(props.draft, { ...f, photo: photoId }, () => crypto.randomUUID());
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

  if (cropping)
    return (
      <Card className="p-5">
        <Cropper
          file={cropping}
          aspect={1}
          out={{ w: 512, h: 512 }}
          round
          onCancel={() => setCropping(null)}
          onDone={(blob) => {
            if (local.current) URL.revokeObjectURL(local.current);
            local.current = URL.createObjectURL(blob);
            setPhoto({ id: null, blob, url: local.current });
            setCropping(null);
            setSaved(false);
          }}
        />
      </Card>
    );

  return (
    <div className="space-y-5">
      {error && <Alert>{error}</Alert>}
      {saved && props.card && <Alert kind="success">Saved. The same QR and link show the new details.</Alert>}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          {photo.url ? (
            <img src={photo.url} alt="" className="size-20 rounded-full border border-border object-cover" />
          ) : (
            <span className="grid size-20 place-items-center rounded-full border-2 border-dashed border-primary/50 text-center text-xs text-primary">Your photo</span>
          )}
          <div className="space-y-1">
            <input
              ref={input}
              type="file"
              accept={PICTURE_TYPES}
              className="sr-only"
              tabIndex={-1}
              aria-label="Photo or shop picture"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > MAX_PICK_BYTES) return setError("That picture is too large. Use one under 8 MB.");
                setCropping(file);
              }}
            />
            <Button type="button" variant="secondary" className="h-9" onClick={() => input.current?.click()}>
              {photo.url ? "Change photo" : "+ Your photo or shop picture"}
            </Button>
            {photo.url && (
              <button type="button" className="block cursor-pointer text-xs text-muted-foreground hover:text-foreground" onClick={() => (setPhoto({ id: null, url: null }), setSaved(false))}>
                Remove photo
              </button>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name">
            <Input value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={PAGE_LIMITS.name} placeholder="Asha Rao" required />
          </Field>
          <Field label="Shop or business name (optional)">
            <Input value={f.business} onChange={(e) => set({ business: e.target.value })} maxLength={PAGE_LIMITS.tagline} placeholder="Asha's Café" />
          </Field>
        </div>
        <Field label="About you (optional)">
          <Textarea value={f.about} onChange={(e) => set({ about: e.target.value })} maxLength={PAGE_LIMITS.about} placeholder="What you do, in a line or two." />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact number" hint='Used by "Call" and "Save contact".'>
            <Input value={f.phone} onChange={(e) => set({ phone: e.target.value })} type="tel" inputMode="tel" maxLength={30} placeholder="+91 98765 43210" required />
          </Field>
          <Field label="Email (optional)">
            <Input value={f.email} onChange={(e) => set({ email: e.target.value })} type="email" maxLength={254} placeholder="name@example.com" />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.whatsapp} onChange={(e) => set({ whatsapp: e.target.checked })} className="size-4 accent-primary" />
          This number is on WhatsApp
        </label>
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={!!busy} className="h-11 px-6">
          {busy || (props.card ? "Save" : "Save and create QR")}
        </Button>
        <p className="text-sm text-muted-foreground">Free to make, download and share.</p>
      </div>
    </div>
  );
}
