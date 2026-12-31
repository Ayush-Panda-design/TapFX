"use client";

import { useActionState, useState } from "react";
import { keepFields } from "@/components/keep-fields";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui";
import { transferCardsAction } from "./actions";

export function TransferForm({ serials, today, clients }: { serials: string; today: string; clients: { email: string; name: string }[] }) {
  const [state, action, pending] = useActionState(transferCardsAction, undefined);
  const v = state?.values;
  const [kind, setKind] = useState<"client" | "customer">((v?.kind as "client") ?? "client");
  const done = state?.done;
  return (
    <form action={action} onSubmit={keepFields(action)} className="space-y-5" key={done?.id ?? "form"}>
      {state?.error && <Alert>{state.error}</Alert>}
      {done && (
        <Alert kind="success">
          Transfer {done.number}: {done.count === 1 ? "1 card" : `${done.count} cards`} ({done.range}) to {done.to}.{" "}
          {done.role === "client" ? (
            <>
              They are in the client&apos;s login now.{" "}
              <a href={`/admin/transfer/${done.id}/codes`} className="font-semibold underline">
                Activation codes (CSV)
              </a>{" "}
              for the card packs.
            </>
          ) : (
            "They are the customer's now, already active."
          )}
        </Alert>
      )}
      <Field label="Serial numbers" hint="One per line or separated by commas. Ranges: TFX-M-000101 to TFX-M-000150 (every Master card in between).">
        <Textarea name="serials" required rows={3} maxLength={20000} defaultValue={v?.serials ?? serials} placeholder="TFX-M-000101 to TFX-M-000150" className="font-mono text-sm" />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Transfer to</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["client", "A client (for their customers)"],
              ["customer", "A customer (active at once)"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium has-focus-visible:ring-2 has-focus-visible:ring-primary ${kind === value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
            >
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={kind === "client" ? "Client email" : "Customer email"} hint={kind === "customer" ? "Their account is made now if they don't have one; they log in with this email." : undefined}>
          <Input name="email" type="email" required maxLength={254} list={kind === "client" ? "client-emails" : undefined} defaultValue={v?.email} autoComplete="off" />
        </Field>
        <Field label="Contact number" hint="Leave empty to use the one on their account.">
          <Input name="contactNumber" type="tel" inputMode="tel" maxLength={30} defaultValue={v?.contactNumber} />
        </Field>
        <Field label="Date">
          <Input name="date" type="date" required defaultValue={v?.date ?? today} />
        </Field>
        <Field label="Sale amount (₹, optional)">
          <Input name="saleAmount" inputMode="decimal" maxLength={12} defaultValue={v?.saleAmount} placeholder="4500" />
        </Field>
      </div>
      <Field label="Note (optional)">
        <Input name="note" maxLength={200} defaultValue={v?.note} />
      </Field>
      <datalist id="client-emails">
        {clients.map((c) => (
          <option key={c.email} value={c.email}>
            {c.name}
          </option>
        ))}
      </datalist>
      <Button type="submit" disabled={pending}>
        {pending ? "Transferring…" : "Transfer cards"}
      </Button>
    </form>
  );
}
