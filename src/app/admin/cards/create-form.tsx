"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { createCardsAction } from "./actions";

export function CreateCardsForm({ types }: { types: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState(createCardsAction, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} className="space-y-4" key={JSON.stringify(state ?? null)}>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
        <Field label="Card type">
          <Select name="type" defaultValue={v.type ?? "common"}>
            {types.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="How many">
          <Input name="count" type="number" min={1} max={20} defaultValue={v.count ?? "1"} />
        </Field>
      </div>
      <Field label="Opens (optional)" hint="The link a tap or scan opens. You can change it at any time.">
        <Input name="link" defaultValue={v.link} inputMode="url" placeholder="https://" />
      </Field>
      <Field label="Owner email (optional)" hint="An existing account. With an owner the card is active at once; without one it shows “Log in to activate”.">
        <Input name="ownerEmail" type="email" defaultValue={v.ownerEmail} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create"}
      </Button>
    </form>
  );
}
