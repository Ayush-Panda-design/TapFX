"use client";

import { useActionState } from "react";
import { keepFields } from "@/components/keep-fields";
import { Button, Input } from "@/components/ui";
import type { AiFeature } from "@/lib/ai/features";
import { saveAiSettingAction } from "./actions";

/** One feature's switch and daily limit. */
export function AiSettingForm({ feature, enabled, dailyLimit }: { feature: AiFeature; enabled: boolean; dailyLimit: number }) {
  const [state, action, pending] = useActionState(saveAiSettingAction, undefined);
  return (
    <form action={action} onSubmit={keepFields(action)} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="feature" value={feature} />
      <label className="flex items-center gap-2 text-sm">
        <select name="enabled" defaultValue={enabled ? "1" : "0"} className="h-9 rounded-lg border border-border bg-card px-2 text-sm" aria-label="On or off">
          <option value="1">On</option>
          <option value="0">Off</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Input name="dailyLimit" type="number" min={0} max={10000} defaultValue={dailyLimit} className="h-9 w-24" aria-label="Daily limit per card" />
        <span className="text-muted-foreground">a day per card</span>
      </label>
      <Button type="submit" variant="secondary" className="h-9" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      {state?.ok && (
        <span role="status" className="text-sm text-success">
          Saved
        </span>
      )}
      {state?.error && (
        <span role="alert" className="text-sm text-danger">
          {state.error}
        </span>
      )}
    </form>
  );
}
