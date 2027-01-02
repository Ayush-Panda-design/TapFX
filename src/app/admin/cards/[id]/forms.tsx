"use client";

import { useActionState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { changeLinkAction, restartCardAction, stopCardAction, renewCodeAction } from "../actions";

export function LinkForm({ id, link }: { id: string; link: string }) {
  const [state, action, pending] = useActionState(changeLinkAction, undefined);
  const value = state?.values?.link ?? link;
  return (
    <form action={action} className="space-y-3" key={JSON.stringify(state ?? null) + link}>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <input type="hidden" name="id" value={id} />
      <Input name="link" defaultValue={value} inputMode="url" placeholder="https://" aria-label="Link" />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save link"}
        </Button>
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
            Test link ↗
          </a>
        )}
      </div>
    </form>
  );
}

export function RenewCodeForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(renewCodeAction, undefined);
  return (
    <form action={action} className="space-y-2">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Making…" : "New activation code"}
      </Button>
    </form>
  );
}

export function StopForm({ id, stopped }: { id: string; stopped: boolean }) {
  const [stopState, stop, stopping] = useActionState(stopCardAction, undefined);
  const [startState, start, starting] = useActionState(restartCardAction, undefined);
  const state = stopped ? stopState : startState;
  return (
    <div className="space-y-3">
      {(stopState?.error || startState?.error) && <Alert>{stopState?.error ?? startState?.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {stopped ? (
        <form action={start}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" disabled={starting}>
            {starting ? "Switching on…" : "Switch on again"}
          </Button>
        </form>
      ) : (
        <form action={stop} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={id} />
          <Input name="reason" maxLength={200} placeholder="Reason (optional, for the history)" className="max-w-xs" />
          <Button type="submit" variant="secondary" disabled={stopping}>
            {stopping ? "Stopping…" : "Stop this card"}
          </Button>
        </form>
      )}
    </div>
  );
}
