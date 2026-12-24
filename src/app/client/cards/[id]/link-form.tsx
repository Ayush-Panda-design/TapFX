"use client";

import { useActionState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { prepareLinkAction } from "../actions";

export function PrepareLinkForm({ id, link }: { id: string; link: string }) {
  const [state, action, pending] = useActionState(prepareLinkAction, undefined);
  return (
    <form action={action} className="space-y-3">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        <Input name="link" required inputMode="url" maxLength={2000} defaultValue={state?.values?.link ?? link} placeholder="https://g.page/r/… or https://instagram.com/…" className="min-w-0 flex-1" aria-label="Link" />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save link"}
        </Button>
      </div>
    </form>
  );
}
