"use client";

import type React from "react";
import { useActionState, useState } from "react";
import { keepFields } from "@/components/keep-fields";
import { LogoInput } from "@/components/logo-input";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { SMALL_QR_MM, cardLayout, type CardLayout } from "@/lib/cards/layout";
import { layoutToSvg } from "@/lib/cards/preview";
import { QR_COLOURS, QR_SHAPES, qrColourOk } from "@/lib/cards/qr-style";
import { CARD_TEMPLATES, MAX_BATCH, artworkCropped, type GeneratorType } from "@/lib/cards/templates";
import { formatSerial } from "@/lib/cards/serial";
import { generateCards } from "./actions";

const TYPE_LABEL: Record<GeneratorType, string> = { common: "Review (Common)", master: "Master", magic: "Magic", vehicle: "Vehicle" };

export type GeneratorDefaults = {
  type: GeneratorType;
  quantity: number;
  template?: string;
  link: string;
  orderId: string;
  orderLabel?: string;
  magicName: string;
  colour1: string;
  colour2: string;
  orderLogo: string | null;
};

/** A group of choices: a fieldset, so each option keeps its own label. */
function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      {children}
    </fieldset>
  );
}

function Choice<T extends string>({ name, value, options, onChange, disabled }: { name: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label
          key={o.value}
          className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium has-focus-visible:ring-2 has-focus-visible:ring-primary ${value === o.value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"} ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" disabled={disabled} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function GeneratorForm({ defaults, tapfxLogo, appUrl, nextNumber, domainWarning }: { defaults: GeneratorDefaults; tapfxLogo: string; appUrl: string; nextNumber: number; domainWarning: string | null }) {
  const [state, action, pending] = useActionState(generateCards, undefined);
  const v = state?.values;
  const fromOrder = !!defaults.orderId;
  const [type, setType] = useState<GeneratorType>((v?.type as GeneratorType) ?? defaults.type);
  const [mode, setMode] = useState<"single" | "bulk">((v?.mode as "single" | "bulk") ?? (defaults.quantity > 1 ? "bulk" : "single"));
  const [quantity, setQuantity] = useState(Number(v?.quantity ?? defaults.quantity) || 1);
  const templates = CARD_TEMPLATES.filter((t) => t.type === type);
  const [templateId, setTemplateId] = useState<string>(v?.template ?? defaults.template ?? templates[0]?.id ?? "");
  const tpl = templates.find((t) => t.id === templateId) ?? templates[0];
  const [shape, setShape] = useState<"square" | "rounded" | "dots">((v?.qrShape as "square") ?? "square");
  const [colour, setColour] = useState(v?.qrColour ?? "#000000");
  const [qrLogo, setQrLogo] = useState<"none" | "tapfx" | "custom">((v?.qrLogo as "none") ?? "none");
  const [magicName, setMagicName] = useState(v?.magicName ?? defaults.magicName);
  const [colour1, setColour1] = useState(v?.colour1 ?? defaults.colour1);
  const [colour2, setColour2] = useState(v?.colour2 ?? defaults.colour2);
  const [upload, setUpload] = useState<string | null>(null);
  const logo = upload ?? defaults.orderLogo;
  const count = fromOrder ? defaults.quantity : mode === "single" ? 1 : quantity;
  const colourOk = qrColourOk(colour);

  // The live preview: the same layout the print PDF uses.
  const layout = ((): CardLayout | null => {
    if (!tpl) return null;
    try {
      return cardLayout(tpl, {
        link: `${appUrl.replace(/\/$/, "")}/${type === "vehicle" ? "v" : "c"}/Ab12Cd34`,
        serial: formatSerial(type, nextNumber),
        design: { template: tpl.id, qr: { shape, color: colourOk ? colour : "#000000", logo: qrLogo }, magic: { name: magicName, colour1, colour2 } },
        logo,
        tapfxLogo,
      });
    } catch {
      return null;
    }
  })();
  const svg = layout ? layoutToSvg(layout) : "";

  const onLogo = (file: File | undefined) => {
    if (!file) return setUpload(null);
    const r = new FileReader();
    r.onload = () => setUpload(typeof r.result === "string" ? r.result : null);
    r.readAsDataURL(file);
  };

  return (
    <form action={action} onSubmit={keepFields(action)} className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <input type="hidden" name="orderId" value={defaults.orderId} />
      <Card className="space-y-5 p-6">
        {state?.error && <Alert>{state.error}</Alert>}
        {fromOrder && (
          <p className="rounded-xl bg-primary-soft px-4 py-3 text-sm">
            For <strong>{defaults.orderLabel}</strong>: the cards will belong to the customer and be active at once.
          </p>
        )}
        <Group legend="Card type">
          <Choice
            name="type"
            value={type}
            disabled={fromOrder}
            options={(Object.keys(TYPE_LABEL) as GeneratorType[]).map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
            onChange={(t) => {
              setType(t);
              setTemplateId(CARD_TEMPLATES.find((x) => x.type === t)?.id ?? "");
            }}
          />
          {fromOrder && <input type="hidden" name="type" value={type} />}
        </Group>
        <Group legend="How many">
          <div className="flex flex-wrap items-center gap-3">
            <Choice name="mode" value={fromOrder ? (defaults.quantity > 1 ? "bulk" : "single") : mode} disabled={fromOrder} options={[{ value: "single", label: "Single" }, { value: "bulk", label: "Bulk" }]} onChange={setMode} />
            {fromOrder && <input type="hidden" name="mode" value={defaults.quantity > 1 ? "bulk" : "single"} />}
            {(mode === "bulk" || fromOrder) && (
              <Input name="quantity" type="number" min={2} max={MAX_BATCH} value={count} readOnly={fromOrder} onChange={(e) => setQuantity(Math.max(1, Math.min(MAX_BATCH, Number(e.target.value) || 1)))} className="w-28" aria-label="Quantity" />
            )}
            {mode === "single" && !fromOrder && <input type="hidden" name="quantity" value="1" />}
          </div>
        </Group>
        <Field label="Card design">
          <Select name="template" value={tpl?.id ?? ""} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        {type === "magic" && (
          <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
            <Field label="Name on the card">
              <Input name="magicName" value={magicName} maxLength={40} onChange={(e) => setMagicName(e.target.value)} />
            </Field>
            <Field label="Colour 1">
              <input type="color" name="colour1" value={colour1} onChange={(e) => setColour1(e.target.value)} className="cursor-pointer rounded-lg border border-border bg-card focus-visible:outline-2 focus-visible:outline-primary h-10 w-16 p-1" />
            </Field>
            <Field label="Colour 2">
              <input type="color" name="colour2" value={colour2} onChange={(e) => setColour2(e.target.value)} className="cursor-pointer rounded-lg border border-border bg-card focus-visible:outline-2 focus-visible:outline-primary h-10 w-16 p-1" />
            </Field>
          </div>
        )}
        {type !== "magic" && (
          <>
            <input type="hidden" name="magicName" value="" />
            <input type="hidden" name="colour1" value={colour1} />
            <input type="hidden" name="colour2" value={colour2} />
          </>
        )}
        <Group legend="QR design">
          <div className="space-y-3">
            <Choice name="qrShape" value={shape} options={QR_SHAPES.map((s) => ({ value: s.value, label: s.label }))} onChange={setShape} />
            <div className="flex flex-wrap items-center gap-2">
              {QR_COLOURS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColour(c.value)}
                  title={c.label}
                  aria-label={`QR colour ${c.label}`}
                  aria-pressed={colour === c.value}
                  className={`size-8 cursor-pointer rounded-full border-2 ${colour === c.value ? "border-primary ring-2 ring-primary/40" : "border-border"}`}
                  style={{ background: c.value }}
                />
              ))}
              <input type="color" name="qrColour" value={colour} onChange={(e) => setColour(e.target.value)} className="cursor-pointer rounded-lg border border-border bg-card focus-visible:outline-2 focus-visible:outline-primary h-8 w-12 p-0.5" aria-label="Custom QR colour" title="Another colour" />
            </div>
            {!colourOk && <Alert>This colour is too light to scan reliably. Choose a darker one.</Alert>}
            <Choice
              name="qrLogo"
              value={qrLogo}
              options={[
                { value: "none", label: "No logo" },
                { value: "tapfx", label: "TapFX logo in centre" },
                { value: "custom", label: "Customer logo in centre" },
              ]}
              onChange={setQrLogo}
            />
          </div>
        </Group>
        {(type === "magic" || qrLogo === "custom") && (
          <Field label={defaults.orderLogo ? "Logo (the order's logo is used unless you upload another)" : "Logo"} hint="PNG, JPG or WebP.">
            <LogoInput name="logo" onPicked={onLogo} />
          </Field>
        )}
        <Field label="Opens (optional)" hint={fromOrder ? "From the order. Change it here if needed." : "Leave empty for new cards: the owner or client chooses the link later."}>
          <Input name="link" defaultValue={v?.link ?? defaults.link} inputMode="url" placeholder="https://" />
        </Field>
        <Button type="submit" disabled={pending || !colourOk} className="h-11 px-6">
          {pending ? "Generating…" : `Generate ${count === 1 ? "1 card" : `${count} cards`}`}
        </Button>
      </Card>

      <Card className="h-fit space-y-3 p-5 lg:sticky lg:top-24">
        <p className="text-sm font-semibold">Preview</p>
        <div className="mx-auto max-w-64 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-center text-sm font-semibold">
          {formatSerial(type, nextNumber)}
          {count > 1 && <> to {formatSerial(type, nextNumber + count - 1)}</>}
        </p>
        <p className="text-xs text-muted-foreground">The dashed red line is where the card is cut; the artwork runs 3 mm past it (bleed). Serial numbers are given when you press Generate.</p>
        {layout && (
          <p className={`text-xs ${layout.qrSize < SMALL_QR_MM ? "text-danger" : "text-muted-foreground"}`}>
            QR printed at {layout.qrSize.toFixed(1)} mm.{layout.qrSize < SMALL_QR_MM && " This design has a small QR area: scan a printed proof before a big print run."}
          </p>
        )}
        {tpl && artworkCropped(tpl) && <p className="text-xs text-danger">This artwork is a different shape from the card, so some of it is trimmed. Use the original print file before printing.</p>}
        {domainWarning && <p className="text-xs text-danger">{domainWarning}</p>}
      </Card>
    </form>
  );
}
