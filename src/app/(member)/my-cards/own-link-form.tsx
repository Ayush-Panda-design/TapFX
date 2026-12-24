"use client";

import { useActionState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { changeOwnLinkAction } from "./actions";

export function OwnLinkForm({ id, link, serial }: { id: string; link: string; serial: string }) {
  const [state, action, pending] = useActionState(changeOwnLinkAction, undefined);
  return (
    <form action={action} className="space-y-2">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        <Input name="link" required inputMode="url" maxLength={2000} defaultValue={state?.values?.link ?? link} placeholder="https://" className="min-w-0 flex-1" aria-label={`Where ${serial} opens`} />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
