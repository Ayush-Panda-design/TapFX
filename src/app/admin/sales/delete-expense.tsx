"use client";

import { Button } from "@/components/ui";
import { deleteExpense } from "./actions";

/** Asks first: a deleted expense changes that month's profit. */
export function DeleteExpense({ id, label }: { id: string; label: string }) {
  return (
    <form
      action={deleteExpense}
      onSubmit={(e) => {
        if (!confirm(`Delete ${label}? The month's profit will change.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" className="h-8 px-3 text-xs" aria-label={`Delete ${label}`}>
        Delete
      </Button>
    </form>
  );
}
