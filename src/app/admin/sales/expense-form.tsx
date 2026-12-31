"use client";

import { useActionState } from "react";
import { keepFields } from "@/components/keep-fields";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { EXPENSE_CATEGORIES, EXPENSE_LABEL } from "@/lib/reports/expenses";
import { addExpense } from "./actions";

export function ExpenseForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(addExpense, undefined);
  const v = state?.values;
  return (
    <form action={action} onSubmit={keepFields(action)} className="space-y-4" key={state?.savedId}>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Date">
          <Input name="date" type="date" required max={today} min="2024-01-01" defaultValue={v?.date ?? today} />
        </Field>
        <Field label="Category">
          <Select name="category" required defaultValue={v?.category ?? ""}>
            <option value="" disabled>
              Choose…
            </option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {EXPENSE_LABEL[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount (₹)">
          <Input name="amount" inputMode="numeric" required maxLength={14} placeholder="1250" defaultValue={state?.error ? v?.amount : undefined} />
        </Field>
        <Field label="Note (optional)">
          <Input name="note" maxLength={200} placeholder="500 NFC chips" defaultValue={state?.error ? v?.note : undefined} />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add expense"}
      </Button>
    </form>
  );
}
