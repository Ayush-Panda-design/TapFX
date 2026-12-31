"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { checkAiAction } from "./actions";

/** Asks the AI one small question, to see whether the key works. */
export function CheckAiButton() {
  const [state, action, pending] = useActionState(checkAiAction, undefined);
  return (
    <form action={action} className="mt-3 space-y-2">
      <Button type="submit" variant="secondary" className="h-9" disabled={pending}>
        {pending ? "Checking…" : "Check the key"}
      </Button>
      {state && !pending && (
        <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-success" : "text-danger"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
