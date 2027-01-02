"use client";

import { Select } from "@/components/ui";

/** Picks the month the report shows. Works without JavaScript too (the button submits the form). */
export function MonthPicker({ month, options, hidden }: { month: string; options: { value: string; label: string }[]; hidden?: Record<string, string> }) {
  return (
    <form className="flex items-center gap-2">
      {Object.entries(hidden ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <label className="sr-only" htmlFor="report-month">
        Month
      </label>
      <Select id="report-month" name="month" defaultValue={month} className="w-auto" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      <noscript>
        <button className="h-10 rounded-full border border-border px-4 text-sm font-medium">Show</button>
      </noscript>
    </form>
  );
}
