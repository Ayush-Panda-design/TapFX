import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CardRow, CardState, CardType } from "@/db/schema";
import { newId, newShortCode } from "@/lib/ids";
import { formatSerial } from "./meta";

/** A database transaction, so card creation can join a larger one (e.g. cards for an order). */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type NewCards = {
  type: CardType;
  count: number;
  byUserId: string;
  design?: string | null;
  destination?: string | null;
  ownerUserId?: string | null;
  orderId?: string | null;
  batchId?: string | null;
  state?: CardState;
};

/**
 * Creates cards with consecutive serial numbers and random short links. Numbers come from one database
 * sequence, so two admins generating at the same time can never get the same serial.
 */
export async function createCards(input: NewCards, outer?: Tx): Promise<CardRow[]> {
  const count = Math.max(1, Math.min(500, Math.floor(input.count)));
  return (outer ?? db).transaction(async (tx) => {
    const nums = await tx.execute<{ n: string }>(sql`select nextval('card_number_seq') as n from generate_series(1, ${count})`);
    const at = Date.now();
    const state = input.state ?? "new";
    const rows = nums.map(({ n }) => ({
      id: newId(),
      number: Number(n),
      serial: formatSerial(input.type, Number(n)),
      // 8 base62 characters: about 218 trillion links, so guessing a real one is hopeless.
      shortCode: newShortCode(8),
      type: input.type,
      design: input.design ?? null,
      state,
      ownerUserId: input.ownerUserId ?? null,
      orderId: input.orderId ?? null,
      batchId: input.batchId ?? null,
      destination: input.destination ?? null,
      activatedAt: state === "active" ? at : null,
      createdBy: input.byUserId,
      createdAt: at,
      updatedAt: at,
    }));
    const created = await tx.insert(schema.cards).values(rows).returning();
    await tx.insert(schema.cardEvents).values(
      created.map((c) => ({
        cardId: c.id,
        action: "created" as const,
        detail: { serial: c.serial, link: c.destination, ...(input.orderId ? { order: input.orderId } : {}) },
        byUserId: input.byUserId,
        at,
      })),
    );
    return created;
  });
}

export async function changeLink(card: CardRow, destination: string, byUserId: string) {
  if (card.destination === destination) return;
  await db.transaction(async (tx) => {
    await tx.update(schema.cards).set({ destination, updatedAt: Date.now() }).where(eq(schema.cards.id, card.id));
    await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "link_changed", detail: { from: card.destination, to: destination }, byUserId });
  });
}

/** Admin only. A stopped card shows "This card is not active" until it is switched on again. */
export async function stopCard(card: CardRow, reason: string, byUserId: string) {
  await db.transaction(async (tx) => {
    const done = await tx
      .update(schema.cards)
      .set({ stoppedAt: Date.now(), stopReason: reason || null, updatedAt: Date.now() })
      .where(and(eq(schema.cards.id, card.id), isNull(schema.cards.stoppedAt)))
      .returning({ id: schema.cards.id });
    if (done.length) await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "stopped", detail: { reason: reason || null }, byUserId });
  });
}

export async function restartCard(card: CardRow, byUserId: string) {
  await db.transaction(async (tx) => {
    const done = await tx
      .update(schema.cards)
      .set({ stoppedAt: null, stopReason: null, updatedAt: Date.now() })
      .where(and(eq(schema.cards.id, card.id), isNotNull(schema.cards.stoppedAt)))
      .returning({ id: schema.cards.id });
    if (done.length) await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "restarted", detail: {}, byUserId });
  });
}
