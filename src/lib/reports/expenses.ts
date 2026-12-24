/** Expense categories for the admin's entries (guide page 30). Client-safe: the schema and the form both use it. */
export const EXPENSE_CATEGORIES = ["cards_and_chips", "printing", "delivery", "marketing", "software_and_hosting", "salaries", "rent", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_LABEL: Record<ExpenseCategory, string> = {
  cards_and_chips: "Cards and NFC chips",
  printing: "Printing",
  delivery: "Delivery and packing",
  marketing: "Marketing",
  software_and_hosting: "Software and hosting",
  salaries: "Salaries",
  rent: "Rent and office",
  other: "Other",
};
