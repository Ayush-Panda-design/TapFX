"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { addClient } from "./actions";

export function AddClientForm() {
  const [state, action, pending] = useActionState(addClient, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Email">
          <Input name="email" type="email" required maxLength={254} defaultValue={state?.values?.email} />
        </Field>
        <Field label="Name">
          <Input name="name" required maxLength={80} defaultValue={state?.values?.name} />
        </Field>
        <Field label="Contact number">
          <Input name="contactNumber" type="tel" inputMode="tel" required maxLength={30} defaultValue={state?.values?.contactNumber} />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add client"}
      </Button>
    </form>
  );
}
