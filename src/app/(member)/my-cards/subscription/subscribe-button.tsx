"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui";
import { subscribeAction } from "./actions";

/** One "Subscribe" button. The key makes a double tap reuse the same order instead of making two. */
export function SubscribeButton({ plan, label, variant }: { plan: string; label: string; variant?: "primary" | "secondary" }) {
  const [state, action, pending] = useActionState(subscribeAction, undefined);
  const [key] = useState(() => crypto.randomUUID());
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <Button type="submit" disabled={pending} variant={variant} className="w-full">
        {pending ? "Opening payment…" : label}
      </Button>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
