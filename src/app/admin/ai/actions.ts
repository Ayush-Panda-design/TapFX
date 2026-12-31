"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { AI_FEATURES } from "@/lib/ai/features";
import { checkAi } from "@/lib/ai/service";
import { requireRole } from "@/lib/session";

const input = z.object({
  feature: z.enum(AI_FEATURES),
  enabled: z.enum(["0", "1"]).transform((v) => v === "1"),
  dailyLimit: z.coerce.number().int().min(0).max(10_000),
});

/** Whether the AI key works. Admin only. */
export async function checkAiAction() {
  await requireRole("admin");
  return checkAi();
}

export type AiSettingState = { ok?: boolean; error?: string } | undefined;

/** "Admin can switch any AI feature off" and set its daily limit per card (guide page 20). Admin only. */
export async function saveAiSettingAction(_prev: AiSettingState, formData: FormData): Promise<AiSettingState> {
  const admin = await requireRole("admin");
  const v = input.safeParse({ feature: formData.get("feature"), enabled: formData.get("enabled"), dailyLimit: formData.get("dailyLimit") });
  if (!v.success) return { error: "Enter a daily limit from 0 to 10,000." };
  const set = { enabled: v.data.enabled, dailyLimit: v.data.dailyLimit, updatedBy: admin.id, updatedAt: Date.now() };
  await db
    .insert(schema.aiSettings)
    .values({ feature: v.data.feature, ...set })
    .onConflictDoUpdate({ target: schema.aiSettings.feature, set });
  revalidatePath("/admin/ai");
  return { ok: true };
}
