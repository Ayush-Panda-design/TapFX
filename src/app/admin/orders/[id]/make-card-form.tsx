"use client";

import { useActionState } from "react";
import { Alert, Button } from "@/components/ui";
import { makeOrderCardAction } from "../actions";

export function MakeCardForm({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(makeOrderCardAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      {state?.error && <Alert>{state.error}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Making…" : label}
      </Button>
    </form>
  );
}
