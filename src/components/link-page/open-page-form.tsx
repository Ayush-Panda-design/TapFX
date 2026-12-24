"use client";

import { useActionState } from "react";
import { Alert, Button } from "@/components/ui";
import { openPageAgainAction } from "./actions";

/** The card opens one link now; this puts its published multi-link page back. */
export function OpenPageAgainForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(openPageAgainAction, undefined);
  return (
    <form action={action} className="space-y-2">
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Switching…" : "Open my multi-link page again"}
      </Button>
    </form>
  );
}
