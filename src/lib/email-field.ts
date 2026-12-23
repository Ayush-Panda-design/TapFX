import { z } from "zod";

export const emailField = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
