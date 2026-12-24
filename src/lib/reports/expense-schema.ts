import { z } from "zod";
import { EXPENSE_CATEGORIES } from "./expenses";
import { isDate } from "./period";

/** An expense entry from the admin form (guide page 30: date, category, amount, note). `today` is India's date. */
export const expenseSchema = (today: string) =>
  z.object({
    date: z
      .string()
      .refine(isDate, "Choose the date of the expense.")
      .refine((d) => d >= "2024-01-01" && d <= today, "The date must be between 2024 and today."),
    category: z.enum(EXPENSE_CATEGORIES, { message: "Choose a category." }),
    amount: z
      .string()
      .transform((s) => s.replace(/[,₹\s]/g, ""))
      .refine((s) => /^\d{1,9}$/.test(s), "Enter the amount in whole rupees, for example 1250.")
      .transform(Number)
      .refine((n) => n >= 1 && n <= 100_000_000, "Enter an amount between ₹1 and ₹10 crore."),
    note: z.string().trim().max(200, "Keep the note under 200 characters."),
  });
