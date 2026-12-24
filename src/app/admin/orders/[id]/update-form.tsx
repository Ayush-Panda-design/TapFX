"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import type { OrderStatus } from "@/db/schema";
import { STATUS_LABEL, statusesFor } from "@/lib/orders/status";
import { updateOrder } from "../actions";

export function UpdateOrderForm({ id, status, courier, trackingNo, plan }: { id: string; status: OrderStatus; courier: string; trackingNo: string; plan: boolean }) {
  const [state, action, pending] = useActionState(updateOrder, undefined);
  // After a refused save, show what was typed again (React clears a form once its action finishes).
  const v = state?.values ?? { status, courier, trackingNo, note: "" };
  return (
    <form action={action} className="space-y-4" key={JSON.stringify(state ?? null)}>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Status">
          <Select name="status" defaultValue={v.status}>
            {statusesFor(plan ? "review-1m" : "").map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
        {plan ? (
          <>
            <input type="hidden" name="courier" value="" />
            <input type="hidden" name="trackingNo" value="" />
          </>
        ) : (
          <>
            <Field label="Courier">
              <Input name="courier" defaultValue={v.courier} maxLength={60} placeholder="e.g. India Post" />
            </Field>
            <Field label="Tracking number">
              <Input name="trackingNo" defaultValue={v.trackingNo} maxLength={60} />
            </Field>
          </>
        )}
      </div>
      <Field label="Note (optional)" hint="Saved in the order history and visible to the customer.">
        <Input name="note" maxLength={300} defaultValue={v.note} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
