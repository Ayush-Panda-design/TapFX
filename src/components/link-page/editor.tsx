"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Alert, Button, Input, Select, Textarea } from "@/components/ui";
import {
  coloursFromBrand,
  FONT_LABEL,
  mainColour,
  PAGE_FONTS,
  PAGE_LIMITS as L,
  pageImageUrl,
  READY_COLOURS,
  readingProblems,
  THEME_COLOURS,
  type PageColours,
  type PageDoc,
  type PageLink,
} from "@/lib/pages/doc";
import { checkLink, linkHref, recognise, type Platform } from "@/lib/pages/platforms";
import { savePageAction, uploadPageImageAction } from "./actions";
import { Cropper } from "./cropper";
import { PlatformIcon } from "./icons";
import { fitInside, MAX_PICK_BYTES, PICTURE_TYPES, samplePixels } from "./image-tools";
import { PageView } from "./page-view";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const newLinkId = () => crypto.randomUUID();

export type EditorProps = {
  cardId: string;
  serial: string;
  draft: PageDoc;
  published: PageDoc | null;
  publishedAt: number | null;
  version: number;
  poweredBy: boolean;
  updatedAt: number | null;
  updatedBy: string | null;
  platforms: Platform[];
  /** Only the admin may switch off "Powered by TapFX". */
  canSetPoweredBy: boolean;
  /** Whether visitors see a publish at once: false while the card waits for its customer. */
  goesLiveAtOnce: boolean;
  /** The page's public address, shown once it is live. */
  pageUrl: string | null;
  back: { href: string; label: string };
};

/** The multi-link editor (guide page 28): design, links and a live preview that changes as the owner edits. */
export function PageEditor(props: EditorProps) {
  const { cardId, platforms, canSetPoweredBy } = props;
  const [doc, setDoc] = useState(props.draft);
  const [saved, setSaved] = useState({ doc: props.draft, poweredBy: props.poweredBy });
  const [poweredBy, setPoweredBy] = useState(props.poweredBy);
  const [server, setServer] = useState({ version: props.version, published: props.published, publishedAt: props.publishedAt, updatedAt: props.updatedAt, updatedBy: props.updatedBy });
  const [selected, setSelected] = useState<string | null>(props.draft.links[0]?.id ?? null);
  const [note, setNote] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [tab, setTab] = useState<"design" | "links" | "preview">("design");
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(platforms.map((p) => [p.id, p])), [platforms]);

  const dirty = !same(doc, saved.doc) || poweredBy !== saved.poweredBy;
  const draftAhead = server.publishedAt !== null && server.updatedAt !== null && server.updatedAt > server.publishedAt;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch: Partial<PageDoc>) => setDoc((d) => ({ ...d, ...patch }));
  const setColours = (patch: Partial<PageColours>) => setDoc((d) => ({ ...d, theme: "custom", colours: { ...d.colours, ...patch } }));
  const setLink = (id: string, patch: Partial<PageLink>) => setDoc((d) => ({ ...d, links: d.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));

  const save = (publish: boolean) => {
    setNote(null);
    start(async () => {
      const r = await savePageAction({ cardId, doc, publish, version: server.version, ...(canSetPoweredBy ? { poweredBy } : {}) });
      if (!r.ok) {
        setNote({ kind: "error", text: r.error });
        if (r.linkId) {
          setSelected(r.linkId);
          setTab("links");
        }
        return;
      }
      setServer({ version: r.version, published: r.published, publishedAt: r.publishedAt, updatedAt: r.updatedAt, updatedBy: "you" });
      setSaved({ doc, poweredBy });
      setNote({
        kind: "success",
        text: !publish ? "Draft saved. Visitors still see the published page." : r.live ? "Published. Visitors see the new page from the next tap." : props.goesLiveAtOnce ? "Published." : "Published. It goes live when the customer activates the card.",
      });
    });
  };

  const reset = () => {
    if (dirty) {
      if (confirm("Undo the changes you made since the last save?")) {
        setDoc(saved.doc);
        setPoweredBy(saved.poweredBy);
      }
    } else if (server.published && draftAhead && confirm("Go back to the published page? Save or publish afterwards to keep it.")) {
      setDoc(server.published);
    }
  };

  const problems = readingProblems(doc);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={props.back.href} className="text-sm text-muted-foreground hover:text-foreground">
            ← {props.back.label}
          </Link>
          <h1 className="mt-2 text-3xl">Edit multi-link page</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {props.serial} ·{" "}
            {server.publishedAt ? (
              <>
                published {when.format(server.publishedAt)}
                {(draftAhead || dirty) && <span className="text-foreground"> · changes not published yet</span>}
              </>
            ) : (
              "not published yet: visitors don't see this page until you publish it"
            )}
            {server.updatedAt && (
              <>
                {" "}
                · last saved {when.format(server.updatedAt)}
                {server.updatedBy && ` by ${server.updatedBy}`}
              </>
            )}
          </p>
          {props.pageUrl && server.publishedAt && (
            <a href={props.pageUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-primary hover:underline">
              View the live page ↗
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={reset} disabled={pending || (!dirty && !(server.published && draftAhead))}>
            Reset
          </Button>
          <Button type="button" variant="secondary" onClick={() => save(false)} disabled={pending || !dirty}>
            {pending ? "Saving…" : "Save draft"}
          </Button>
          <Button type="button" onClick={() => save(true)} disabled={pending}>
            Publish
          </Button>
        </div>
      </div>
      {note && <Alert kind={note.kind}>{note.text}</Alert>}

      <div role="tablist" aria-label="Editor" className="flex rounded-xl border border-border bg-card p-1 text-sm lg:hidden">
        {(["design", "links", "preview"] as const).map((t, i) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 cursor-pointer rounded-lg px-3 py-1.5 ${tab === t ? "bg-primary-soft font-medium text-primary" : "text-muted-foreground"}`}
          >
            {i + 1}. {t === "design" ? "Design" : t === "links" ? "Links" : "Preview"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_22rem]">
        <section className={`${tab === "design" ? "" : "hidden"} space-y-5 rounded-[var(--radius-card)] border border-border bg-card p-5 lg:block`} aria-label="Design">
          <h2 className="text-lg">1. Design</h2>
          <Group title="Logo">
            <Picture
              cardId={cardId}
              kind="logo"
              value={doc.logo}
              round={doc.logoShape === "round"}
              onChange={(logo) => set({ logo })}
              onError={(text) => setNote({ kind: "error", text })}
              label="Upload logo"
            />
            <Pills label="Shape" value={doc.logoShape} options={[["round", "Round"], ["square", "Square"]]} onChange={(logoShape) => set({ logoShape })} />
          </Group>
          <Group title="Cover picture (optional)">
            <Picture cardId={cardId} kind="cover" value={doc.cover} onChange={(cover) => set({ cover })} onError={(text) => setNote({ kind: "error", text })} label="Add cover picture" />
          </Group>
          <Group title="Text">
            <Labelled label="Business name">
              <Input value={doc.name} maxLength={L.name} onChange={(e) => set({ name: e.target.value })} placeholder="Sample Salon" />
            </Labelled>
            <Labelled label="Short line">
              <Input value={doc.tagline} maxLength={L.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="Hair and beauty" />
            </Labelled>
            <Labelled label="About (optional)">
              <Textarea value={doc.about} maxLength={L.about} onChange={(e) => set({ about: e.target.value })} className="min-h-20" />
            </Labelled>
          </Group>
          <Group title="Theme">
            <ThemePicker doc={doc} onChange={setDoc} onError={(text) => setNote({ kind: "error", text })} />
          </Group>
          <Group title="Colours">
            <div className="flex flex-wrap gap-2" aria-label="Ready colours">
              {READY_COLOURS.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  title={r.name}
                  aria-label={`${r.name} colours`}
                  onClick={() => set({ theme: "custom", colours: r.colours })}
                  className="size-8 cursor-pointer rounded-full border border-border"
                  style={{ background: `linear-gradient(135deg, ${r.colours.bg} 50%, ${r.colours.button} 50%)` }}
                />
              ))}
            </div>
            <ColourRow label="Background" value={doc.colours.bg} onChange={(bg) => setColours({ bg })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={doc.colours.bg2 !== null} onChange={(e) => setColours({ bg2: e.target.checked ? doc.colours.button : null })} className="size-4 accent-[var(--primary)]" />
              Gradient background
            </label>
            {doc.colours.bg2 !== null && <ColourRow label="Gradient to" value={doc.colours.bg2} onChange={(bg2) => setColours({ bg2 })} />}
            <ColourRow label="Text" value={doc.colours.text} onChange={(text) => setColours({ text })} />
            <ColourRow label="Buttons" value={doc.colours.button} onChange={(button) => setColours({ button })} />
            <ColourRow label="Button text" value={doc.colours.buttonText} onChange={(buttonText) => setColours({ buttonText })} />
            {problems.length ? (
              <ul className="space-y-1 text-sm text-danger" role="status">
                {problems.map((p) => (
                  <li key={p}>⚠ {p}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-success" role="status">
                ✓ Text is easy to read
              </p>
            )}
          </Group>
          <Group title="Style">
            <Pills label="Button shape" value={doc.shape} options={[["pill", "Pill"], ["rounded", "Rounded"], ["square", "Square"]]} onChange={(shape) => set({ shape })} />
            <Pills label="Buttons" value={doc.fill} options={[["filled", "Filled"], ["outline", "Outline"]]} onChange={(fill) => set({ fill })} />
            <Pills label="Layout" value={doc.layout} options={[["list", "List"], ["grid", "Icon grid"]]} onChange={(layout) => set({ layout })} />
            <Labelled label="Font">
              <Select value={doc.font} onChange={(e) => set({ font: e.target.value as PageDoc["font"] })}>
                {PAGE_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {FONT_LABEL[f]}
                  </option>
                ))}
              </Select>
            </Labelled>
          </Group>
        </section>

        <section className={`${tab === "links" ? "" : "hidden"} space-y-4 rounded-[var(--radius-card)] border border-border bg-card p-5 lg:block`} aria-label="Links">
          <h2 className="text-lg">2. Links</h2>
          <LinkList doc={doc} byId={byId} selected={selected} onSelect={setSelected} onChange={setDoc} />
          {selected && doc.links.some((l) => l.id === selected) && (
            <LinkForm
              key={selected}
              cardId={cardId}
              link={doc.links.find((l) => l.id === selected)!}
              platform={byId.get(doc.links.find((l) => l.id === selected)!.platform)}
              highlighted={doc.highlight === selected}
              onChange={(patch) => setLink(selected, patch)}
              onHighlight={(on) => set({ highlight: on ? selected : null })}
              onDelete={() => {
                setDoc((d) => ({ ...d, links: d.links.filter((l) => l.id !== selected), highlight: d.highlight === selected ? null : d.highlight }));
                setSelected(null);
              }}
              onError={(text) => setNote({ kind: "error", text })}
            />
          )}
          <AddLink
            platforms={platforms}
            full={doc.links.length >= L.links}
            onAdd={(l) => {
              setDoc((d) => ({ ...d, links: [...d.links, l] }));
              setSelected(l.id);
            }}
          />
        </section>

        <section className={`${tab === "preview" ? "" : "hidden"} lg:block`} aria-label="Live preview">
          <div className="lg:sticky lg:top-20">
            <h2 className="mb-3 text-lg">3. Live preview</h2>
            <div className="mx-auto w-full max-w-[22rem] rounded-[2.5rem] border-[10px] border-foreground/90 bg-foreground/90 shadow-xl">
              <div className="flex h-[38rem] flex-col overflow-y-auto rounded-[1.9rem]">
                <PageView doc={doc} platforms={platforms} poweredBy={poweredBy} />
              </div>
            </div>
            {canSetPoweredBy && (
              <label className="mt-3 flex items-center justify-center gap-2 text-sm">
                <input type="checkbox" checked={poweredBy} onChange={(e) => setPoweredBy(e.target.checked)} className="size-4 accent-[var(--primary)]" />
                Show &ldquo;Powered by TapFX&rdquo; (admin only)
              </label>
            )}
            <p className="mt-3 text-center text-xs text-muted-foreground">Links that are switched off or not filled in are hidden from visitors.</p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Labelled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Pills<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="w-24 text-sm text-muted-foreground">{label}</span>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`h-8 cursor-pointer rounded-full border px-3 text-sm ${value === v ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function ColourRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(value);
  }
  return (
    <div className="flex items-center gap-3">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent" />
      <span className="flex-1 text-sm">{label}</span>
      <input
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const v = e.target.value.trim();
          if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase());
        }}
        maxLength={7}
        aria-label={`${label} colour code`}
        className="h-8 w-24 rounded-lg border border-border bg-card px-2 font-mono text-sm text-primary uppercase"
      />
    </div>
  );
}

function ThemePicker({ doc, onChange, onError }: { doc: PageDoc; onChange: (fn: (d: PageDoc) => PageDoc) => void; onError: (t: string) => void }) {
  const pick = async (theme: PageDoc["theme"]) => {
    if (theme === "light" || theme === "dark") return onChange((d) => ({ ...d, theme, colours: THEME_COLOURS[theme] }));
    if (theme === "custom") return onChange((d) => ({ ...d, theme }));
    if (!doc.logo) return onError("Upload your logo first, then pick its colours.");
    try {
      const main = mainColour(await samplePixels(pageImageUrl(doc.logo)));
      if (!main) return onError("No colour found in the logo. Pick your colours instead.");
      onChange((d) => ({ ...d, theme: "logo", colours: coloursFromBrand(main) }));
    } catch {
      onError("The logo could not be read. Pick your colours instead.");
    }
  };
  return <Pills label="Theme" value={doc.theme} options={[["light", "Light"], ["dark", "Dark"], ["custom", "My colours"], ["logo", "From logo"]]} onChange={pick} />;
}

const OUT = { logo: { w: 512, h: 512, aspect: 1 }, cover: { w: 1200, h: 480, aspect: 2.5 }, icon: { w: 192, h: 192, aspect: 1 } } as const;

/** A picture for the page: choose a file, crop it here, and it is uploaded as plain pixels. */
function Picture({ cardId, kind, value, round, onChange, onError, label }: { cardId: string; kind: "logo" | "cover" | "icon"; value: string | null | undefined; round?: boolean; onChange: (id: string | null) => void; onError: (t: string) => void; label: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (blob: Blob) => {
    setBusy(true);
    const fd = new FormData();
    fd.set("cardId", cardId);
    fd.set("kind", kind);
    fd.set("file", blob, `${kind}.${blob.type === "image/webp" ? "webp" : "png"}`);
    const r = await uploadPageImageAction(fd);
    setBusy(false);
    setFile(null);
    if (r.ok) onChange(r.id);
    else onError(r.error);
  };

  const choose = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_PICK_BYTES) return onError("That picture is too large. Use one under 8 MB.");
    // An icon is not cropped: the whole thing is fitted into a square.
    if (kind === "icon") {
      try {
        await upload(await fitInside(f, OUT.icon.w, OUT.icon.h));
      } catch {
        onError("That picture could not be opened. Use a PNG, JPG or SVG file.");
      }
    } else setFile(f);
  };

  if (file) return <Cropper file={file} aspect={OUT[kind].aspect} out={OUT[kind]} round={round} onCancel={() => setFile(null)} onDone={upload} />;
  return (
    <div className="flex items-center gap-3">
      <input ref={input} type="file" accept={PICTURE_TYPES} className="sr-only" tabIndex={-1} onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} aria-label={label} />
      {value ? (
        <>
          <Image src={pageImageUrl(value)} alt="" width={kind === "cover" ? 120 : 48} height={48} unoptimized className={`h-12 border border-border object-cover ${kind === "cover" ? "w-30 rounded-lg" : round ? "w-12 rounded-full" : "w-12 rounded-lg"}`} />
          <Button type="button" variant="secondary" className="h-8 px-3" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? "Uploading…" : "Change"}
          </Button>
          <Button type="button" variant="ghost" className="h-8 px-3" onClick={() => onChange(null)}>
            Remove
          </Button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className={`w-full cursor-pointer rounded-xl border-2 border-dashed border-primary/50 bg-primary-soft/40 font-medium text-primary hover:bg-primary-soft ${kind === "icon" ? "py-2 text-xs" : "py-5 text-sm"}`}
        >
          {busy ? "Uploading…" : `+ ${label}`}
          {kind !== "icon" && <span className="block text-xs font-normal text-muted-foreground">PNG, JPG or SVG</span>}
        </button>
      )}
    </div>
  );
}

function LinkList({ doc, byId, selected, onSelect, onChange }: { doc: PageDoc; byId: Map<string, Platform>; selected: string | null; onSelect: (id: string) => void; onChange: (fn: (d: PageDoc) => PageDoc) => void }) {
  const move = (i: number, by: number) =>
    onChange((d) => {
      const links = [...d.links];
      const [l] = links.splice(i, 1);
      links.splice(i + by, 0, l);
      return { ...d, links };
    });
  if (!doc.links.length) return <p className="text-sm text-muted-foreground">No links yet. Add your first one below.</p>;
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {doc.links.map((l, i) => {
        const p = byId.get(l.platform);
        const check = checkLink(l, p);
        return (
          <li key={l.id} className={`flex items-center gap-2 px-2 py-1.5 ${selected === l.id ? "bg-primary-soft/60" : ""}`}>
            <span className="flex flex-col">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${l.label || p?.name} up`} className="cursor-pointer px-1 text-xs leading-none text-muted-foreground disabled:opacity-30">
                ▲
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === doc.links.length - 1} aria-label={`Move ${l.label || p?.name} down`} className="cursor-pointer px-1 text-xs leading-none text-muted-foreground disabled:opacity-30">
                ▼
              </button>
            </span>
            <button type="button" onClick={() => onSelect(l.id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-left text-sm">
              {p?.iconImage || l.icon ? <Image src={pageImageUrl((l.icon ?? p?.iconImage)!)} alt="" width={20} height={20} unoptimized className="size-5 object-contain" /> : <PlatformIcon platform={l.platform} size={18} />}
              <span className="min-w-0 truncate">{l.label || p?.name || "Link"}</span>
              {doc.highlight === l.id && <span className="text-xs text-primary">★ top</span>}
              {check.state === "bad" && <span className="text-xs whitespace-nowrap text-danger">check this</span>}
              {check.state === "empty" && <span className="text-xs whitespace-nowrap text-muted-foreground">not filled in</span>}
            </button>
            <Switch on={l.on} label={`Show ${l.label || p?.name}`} onChange={(on) => onChange((d) => ({ ...d, links: d.links.map((x) => (x.id === l.id ? { ...x, on } : x)) }))} />
          </li>
        );
      })}
    </ul>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-10 shrink-0 cursor-pointer rounded-full transition-colors ${on ? "bg-success" : "bg-border"}`}>
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[1.125rem]" : "left-0.5"}`} />
    </button>
  );
}

function LinkForm({
  cardId,
  link,
  platform,
  highlighted,
  onChange,
  onHighlight,
  onDelete,
  onError,
}: {
  cardId: string;
  link: PageLink;
  platform: Platform | undefined;
  highlighted: boolean;
  onChange: (p: Partial<PageLink>) => void;
  onHighlight: (on: boolean) => void;
  onDelete: () => void;
  onError: (t: string) => void;
}) {
  const [touched, setTouched] = useState(false);
  const check = checkLink(link, platform);
  const href = check.state === "ok" ? linkHref(check.link, platform?.urlFormat) : null;
  const name = platform?.name ?? "Link";
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <PlatformIcon platform={link.platform} size={18} /> {name}
        {platform?.hidden && <span className="font-normal text-muted-foreground">(no longer offered for new links)</span>}
      </p>
      <Labelled label={platform?.field ?? "Link"}>
        <Input
          value={link.value}
          maxLength={L.value}
          inputMode={platform?.inputMode ?? "text"}
          placeholder={platform?.placeholder}
          onChange={(e) => onChange({ value: e.target.value })}
          onBlur={() => {
            setTouched(true);
            // Tidy what was typed: a pasted profile link becomes the username, a number gets its country code.
            if (check.state === "ok" && check.link.value !== link.value) onChange({ value: check.link.value });
          }}
          aria-invalid={touched && check.state === "bad"}
        />
      </Labelled>
      {touched && check.state === "bad" && <p className="text-sm text-danger">{check.error}</p>}
      {(link.platform === "upi" || link.platform === "contact") && (
        <Labelled label={link.platform === "upi" ? "Payee name" : "Name to save"}>
          <Input value={link.name ?? ""} maxLength={L.person} onChange={(e) => onChange({ name: e.target.value })} />
        </Labelled>
      )}
      {link.platform === "contact" && (
        <Labelled label="Email to save (optional)">
          <Input value={link.email ?? ""} type="email" maxLength={254} onChange={(e) => onChange({ email: e.target.value })} />
        </Labelled>
      )}
      <Labelled label="Button label">
        <Input value={link.label} maxLength={L.label} placeholder={platform?.label || "Label"} onChange={(e) => onChange({ label: e.target.value })} />
      </Labelled>
      {link.platform === "custom" && (
        <Labelled label="Own icon (optional)">
          <Picture cardId={cardId} kind="icon" value={link.icon} onChange={(icon) => onChange({ icon })} onError={onError} label="Upload icon" />
        </Labelled>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={highlighted} onChange={(e) => onHighlight(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        Highlight this link at the top
      </label>
      <div className="flex flex-wrap gap-2">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background">
            Test link
          </a>
        ) : (
          <span className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-muted px-4 text-sm text-muted-foreground">
            {link.platform === "contact" && check.state === "ok" ? "Saves a contact file on the phone" : "Fill this in to test it"}
          </span>
        )}
        <Button type="button" variant="danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </div>
  );
}

function AddLink({ platforms, full, onAdd }: { platforms: Platform[]; full: boolean; onAdd: (l: PageLink) => void }) {
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState("");
  const offered = platforms.filter((p) => !p.hidden);
  const add = (platform: Platform, value = "", name?: string) => {
    onAdd({ id: newLinkId(), platform: platform.id, value, label: platform.label, on: true, ...(name ? { name } : {}) });
    setOpen(false);
    setPaste("");
    setError("");
  };
  if (full) return <p className="text-sm text-muted-foreground">A page can have up to {L.links} links.</p>;
  if (!open)
    return (
      <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        + Add link
      </Button>
    );
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const r = recognise(paste);
          const p = r && platforms.find((x) => x.id === r.platform);
          if (!r || !p) return setError("That is not a link, number or email we can use. Pick a platform below instead.");
          add(p, r.value, r.name);
        }}
      >
        <Input value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste a link, number or email" aria-label="Paste a link, number or email" />
        <Button type="submit" variant="secondary">
          Add
        </Button>
      </form>
      {error && <p className="text-sm text-danger">{error}</p>}
      <p className="text-sm text-muted-foreground">Or pick a platform:</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {offered.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => add(p)} className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-left text-sm hover:bg-muted">
              {p.iconImage ? <Image src={pageImageUrl(p.iconImage)} alt="" width={18} height={18} unoptimized className="size-[18px] object-contain" /> : <PlatformIcon platform={p.id} size={18} />}
              <span className="truncate">{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </div>
  );
}
