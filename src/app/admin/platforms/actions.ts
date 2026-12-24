"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_UPLOAD_BYTES } from "@/lib/pages/images";
import { validUrlFormat } from "@/lib/pages/platforms";
import { addPlatform, setPlatformHidden, setPlatformIcon } from "@/lib/pages/service";
import { requireRole } from "@/lib/session";

export type PlatformState = { error?: string; message?: string } | undefined;

const platformId = z.string().regex(/^[a-z0-9_-]{1,40}$/);

async function iconFrom(formData: FormData): Promise<Buffer | null | "too_big"> {
  const file = formData.get("icon");
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_UPLOAD_BYTES) return "too_big";
  return Buffer.from(await file.arrayBuffer());
}

export async function setHiddenAction(formData: FormData) {
  await requireRole("admin");
  const id = platformId.safeParse(formData.get("id"));
  if (!id.success) return;
  await setPlatformHidden(id.data, formData.get("hidden") === "1");
  revalidatePath("/admin/platforms");
}

export async function setIconAction(_prev: PlatformState, formData: FormData): Promise<PlatformState> {
  await requireRole("admin");
  const id = platformId.safeParse(formData.get("id"));
  if (!id.success) return { error: "Unknown platform." };
  const reset = formData.get("reset") === "1";
  const icon = reset ? null : await iconFrom(formData);
  if (icon === "too_big") return { error: "That icon is too large." };
  if (!reset && !icon) return { error: "Choose the icon file first." };
  const r = await setPlatformIcon(id.data, icon);
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin/platforms");
  return { message: reset ? "Back to the built-in icon." : "Icon replaced." };
}

const addInput = z.object({
  name: z.string().trim().min(2, "Enter the platform's name.").max(30),
  urlFormat: z.string().trim().refine(validUrlFormat, "Write the link with {value} where the username goes, for example https://www.pinterest.com/{value}"),
});

export async function addPlatformAction(_prev: PlatformState, formData: FormData): Promise<PlatformState> {
  await requireRole("admin");
  const parsed = addInput.safeParse({ name: formData.get("name"), urlFormat: formData.get("urlFormat") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const id = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
  if (!id) return { error: "Use letters or numbers in the name." };
  const icon = await iconFrom(formData);
  if (icon === "too_big") return { error: "That icon is too large." };
  const r = await addPlatform({ id, ...parsed.data, icon });
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin/platforms");
  return { message: `${parsed.data.name} added. Owners can pick it for new links now.` };
}
