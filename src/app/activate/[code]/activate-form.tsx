"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { activateAction } from "./actions";

export function ActivateForm({ shortCode }: { shortCode: string }) {
  const [state, action, pending] = useActionState(activateAction.bind(null, shortCode), undefined);
  return (
    <form action={action} className="mt-6 space-y-4 text-left">
      {state?.error && <Alert>{state.error}</Alert>}
      <Field label="Activation code" hint="It's printed on the slip inside your card pack, for example K7QM-4XRT.">
        <Input name="code" required maxLength={40} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} className="font-mono text-lg tracking-widest uppercase" placeholder="XXXX-XXXX" />
      </Field>
      <Button type="submit" disabled={pending} className="h-11 w-full">
        {pending ? "Activating…" : "Activate my card"}
      </Button>
    </form>
  );
}
