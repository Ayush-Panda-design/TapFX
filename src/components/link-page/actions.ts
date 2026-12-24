"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { PageDoc } from "@/lib/pages/doc";
import { pageDocSchema } from "@/lib/pages/doc-schema";
import { IMAGE_KINDS, MAX_UPLOAD_BYTES } from "@/lib/pages/images";
import { addPageImage, openPageAgain, savePage } from "@/lib/pages/service";
import { rateLimit } from "@/lib/ratelimit";
import { requireUser } from "@/lib/session";

/**
 * Editing a multi-link page. Used by owners (/my-cards), clients (/client) and the admin (/admin): these check who
 * is signed in, and the queries in lib/pages/service.ts (canEditCard) decide which cards that person may change.
 */
const HOUR = 60 * 60 * 1000;

const saveInput = z.object({ cardId: z.string().uuid(), doc: pageDocSchema, publish: z.boolean(), version: z.number().int().min(0), poweredBy: z.boolean().optional() });

export type SavePageState =
  | { ok: true; version: number; updatedAt: number; publishedAt: number | null; published: PageDoc | null; live: boolean }
  | { ok: false; error: string; linkId?: string };

export async function savePageAction(input: unknown): Promise<SavePageState> {
  const user = await requireUser();
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Something on this page could not be saved. Check the texts and colours." };
  if (!(await rateLimit(`page-save:${user.id}`, 300, HOUR)).ok) return { ok: false, error: "Too many saves. Please wait a little and try again." };
  const r = await savePage({ user, ...parsed.data });
  if (r.ok) {
    revalidatePath("/my-cards", "layout");
    revalidatePath("/client", "layout");
    revalidatePath("/admin/cards", "layout");
    return r;
  }
  if (r.reason === "invalid") return { ok: false, error: r.error, linkId: r.linkId };
  if (r.reason === "conflict") return { ok: false, error: "This page was changed somewhere else. Reload to see the latest version before you edit." };
  return { ok: false, error: "You can no longer edit this card's page." };
}

export async function uploadPageImageAction(formData: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const cardId = z.string().uuid().safeParse(formData.get("cardId"));
  const kind = z.enum(IMAGE_KINDS).safeParse(formData.get("kind"));
  const file = formData.get("file");
  if (!cardId.success || !kind.success || !(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a picture first." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "That picture is too large." };
  if (!(await rateLimit(`page-image:${user.id}`, 60, HOUR)).ok) return { ok: false, error: "Too many uploads. Please wait an hour." };
  return addPageImage(user, cardId.data, kind.data, Buffer.from(await file.arrayBuffer()));
}

export type OpenPageState = { error?: string } | undefined;

/** The card was set to one link: open its published multi-link page again. */
export async function openPageAgainAction(_prev: OpenPageState, formData: FormData): Promise<OpenPageState> {
  const user = await requireUser();
  const cardId = z.string().uuid().safeParse(formData.get("id"));
  if (!cardId.success || !(await openPageAgain(cardId.data, user))) return { error: "This card has no published page yet." };
  revalidatePath("/my-cards", "layout");
  revalidatePath("/client", "layout");
  revalidatePath("/admin/cards", "layout");
}
