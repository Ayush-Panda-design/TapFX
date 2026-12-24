"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import type { FieldSpec } from "@/lib/orders/fields";
import { createOrder } from "./actions";

const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

function Control({ f, value }: { f: FieldSpec; value?: string }) {
  const common = { name: f.key, required: f.required, maxLength: f.max, defaultValue: value };
  switch (f.type) {
    case "textarea":
      return <Textarea {...common} />;
    case "select":
      return (
        <Select {...common} defaultValue={value ?? ""}>
          <option value="" disabled>
            Choose…
          </option>
          {f.options!.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
    case "color":
      return <Input type="color" name={f.key} defaultValue={value || (f.required ? "#0047ff" : "#000000")} className="h-11 w-24 p-1" />;
    case "logo":
      return <Input type="file" name={f.key} required={f.required} accept="image/png,image/jpeg,image/webp" className="py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1" />;
    default:
      return (
        <Input
          {...common}
          type={f.type === "url" ? "text" : f.type}
          inputMode={f.type === "url" ? "url" : f.type === "tel" ? "tel" : undefined}
          autoComplete={f.key === "fullName" ? "name" : f.key === "contactNumber" ? "tel" : f.key === "pincode" ? "postal-code" : f.key === "city" ? "address-level2" : f.key === "line1" ? "address-line1" : f.key === "line2" ? "address-line2" : undefined}
          placeholder={f.type === "url" ? "https://" : undefined}
        />
      );
  }
}

export function CheckoutForm(props: {
  product: { slug: string; name: string; offerPrice: number; price: number };
  fields: FieldSpec[];
  deliveryFields: FieldSpec[];
  defaults: Record<string, string>;
  deliveryCharge: number;
  idempotencyKey: string;
  maxQuantity: number;
  testMode: boolean;
  /** Menu and business cards: which of the customer's own menus or profiles the printed card opens. */
  cardChoice?: { label: string; value: string; options: { value: string; label: string }[] };
}) {
  const [state, action, pending] = useActionState(createOrder, undefined);
  const v = state?.values ?? props.defaults;
  const [qty, setQty] = useState(Number(v.quantity) || 1);
  const subtotal = props.product.offerPrice * qty;
  const total = subtotal + props.deliveryCharge;
  const optional = (f: FieldSpec) => (f.required ? f.label : `${f.label} (optional)`);

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <input type="hidden" name="product" value={props.product.slug} />
      <input type="hidden" name="idempotencyKey" value={props.idempotencyKey} />
      <div className="space-y-6">
        {state?.error && <Alert>{state.error}</Alert>}
        <Card className="space-y-4 p-6">
          <h2 className="text-lg">1. Card details</h2>
          {props.cardChoice && (
            <Field label={props.cardChoice.label} hint="Its QR and NFC chip open this page, so editing it later changes what the card shows.">
              <Select name="forCard" defaultValue={v.forCard ?? props.cardChoice.value}>
                {props.cardChoice.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Quantity">
            <Input name="quantity" type="number" min={1} max={props.maxQuantity} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(props.maxQuantity, Number(e.target.value) || 1)))} className="w-28" />
          </Field>
          {props.fields.map((f) => (
            <Field key={f.key} label={optional(f)} hint={f.hint}>
              <Control f={f} value={v[f.key]} />
            </Field>
          ))}
        </Card>
        <Card className="space-y-4 p-6">
          <h2 className="text-lg">2. Delivery details</h2>
          <p className="-mt-2 text-sm text-muted-foreground">We deliver within India. Your order updates go to your login email.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {props.deliveryFields.map((f) => (
              <div key={f.key} className={f.key === "line1" || f.key === "line2" ? "sm:col-span-2" : undefined}>
                <Field label={optional(f)} hint={f.hint}>
                  <Control f={f} value={v[f.key]} />
                </Field>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="h-fit space-y-4 p-6 lg:sticky lg:top-24">
        <h2 className="text-lg">3. Pay</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt>
              {props.product.name} × {qty}
            </dt>
            <dd className="tabular-nums">{rupees(subtotal)}</dd>
          </div>
          {props.product.price > props.product.offerPrice && (
            <div className="flex justify-between gap-4 text-muted-foreground">
              <dt>Price before offer</dt>
              <dd className="tabular-nums line-through">{rupees(props.product.price * qty)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt>Delivery</dt>
            <dd className="tabular-nums">{props.deliveryCharge ? rupees(props.deliveryCharge) : "Free"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-border pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{rupees(total)}</dd>
          </div>
        </dl>
        <Button type="submit" disabled={pending} className="h-12 w-full text-base">
          {pending ? "Please wait…" : `Pay ${rupees(total)}`}
        </Button>
        <p className="text-xs text-muted-foreground">
          {props.testMode
            ? "Test mode: no real money is taken. The next page has a test Pay button."
            : "You pay on Razorpay's secure page by UPI, card or net banking. Your payment details never reach TapFX."}
        </p>
      </Card>
    </form>
  );
}
