import { and, asc, between, eq, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CardRow, CardState, CardType } from "@/db/schema";
import { newId, newShortCode } from "@/lib/ids";
import { ACTIVATION_MAX_FAILS, activationCodeMatches, newActivationCode } from "./activation";
import { formatSerial } from "./meta";
import type { SerialPick } from "./serial";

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
  origin?: "generated" | "free";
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
      origin: input.origin ?? "generated",
      activatedAt: state === "active" ? at : null,
      // A card nobody owns yet needs its pack's one-time code to be activated.
      activationCode: state === "active" ? null : newActivationCode(),
      createdBy: input.byUserId,
      createdAt: at,
      updatedAt: at,
    }));
    const created = await tx.insert(schema.cards).values(rows).returning();
    await tx.insert(schema.cardEvents).values(
      created.map((c) => ({
        cardId: c.id,
        action: "created" as const,
        detail: { serial: c.serial, link: c.destination, ...(input.orderId ? { order: input.orderId } : {}), ...(input.origin === "free" ? { origin: "free" } : {}) },
        byUserId: input.byUserId,
        at,
      })),
    );
    return created;
  });
}

/**
 * Saves where the card opens. `only` is checked in the same statement as the change (e.g. "still with this
 * client"), so a card that changed hands a moment ago is never edited by its old holder. False if refused.
 * A card that was opening its multi-link page opens this one link instead from now on.
 */
export async function changeLink(card: CardRow, destination: string, byUserId: string, only?: SQL): Promise<boolean> {
  if (card.destination === destination && card.opens === "link") return true;
  return db.transaction(async (tx) => {
    const done = await tx
      .update(schema.cards)
      .set({ destination, opens: "link", updatedAt: Date.now() })
      .where(only ? and(eq(schema.cards.id, card.id), only) : eq(schema.cards.id, card.id))
      .returning({ id: schema.cards.id });
    if (!done.length) return false;
    await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "link_changed", detail: { from: card.opens === "page" ? "multi-link page" : card.destination, to: destination }, byUserId });
    return true;
  });
}

/** Most cards in one transfer. */
export const MAX_TRANSFER = 1000;

export type TransferInput = {
  picks: SerialPick[];
  /** Without `userId`: a new customer, whose account is made with the transfer, so a refused one leaves nothing behind. */
  to: { userId: string | null; email: string; role: "client" | "customer" };
  contactNumber: string | null;
  /** In rupees. */
  saleAmount: number | null;
  transferDate: string;
  note: string | null;
  byUserId: string;
};
export type TransferResult = { ok: true; id: string; number: number; count: number; firstSerial: string; lastSerial: string } | { ok: false; error: string };

/**
 * Moves cards by serial number (guide page 25). To a client: the cards appear in their login, waiting for their
 * customers, who activate them with the pack's code. To a customer: the cards are theirs and active at once.
 * Cards already activated, or stopped, are never moved; the whole transfer is refused instead.
 */
export async function transferCards(input: TransferInput): Promise<TransferResult> {
  return db.transaction(async (tx) => {
    const c = schema.cards;
    const where = or(...input.picks.map((p) => and(eq(c.type, p.type), between(c.number, p.from, p.to))));
    const rows = await tx.select().from(c).where(where).orderBy(asc(c.number)).limit(MAX_TRANSFER + 1).for("update");
    if (!rows.length) return { ok: false as const, error: "No cards have those serial numbers." };
    if (rows.length > MAX_TRANSFER) return { ok: false as const, error: `At most ${MAX_TRANSFER} cards in one transfer.` };
    const found = new Set(rows.map((r) => r.serial));
    const missing = input.picks.filter((p) => p.from === p.to && !found.has(formatSerial(p.type, p.from))).map((p) => formatSerial(p.type, p.from));
    if (missing.length) return { ok: false as const, error: `Not found: ${list(missing)}.` };
    const empty = input.picks.filter((p) => p.from !== p.to && !rows.some((r) => r.type === p.type && r.number >= p.from && r.number <= p.to));
    if (empty.length) return { ok: false as const, error: `No cards from ${formatSerial(empty[0].type, empty[0].from)} to ${formatSerial(empty[0].type, empty[0].to)}.` };

    const activated = rows.filter((r) => r.ownerUserId || r.state === "active").map((r) => r.serial);
    if (activated.length) return { ok: false as const, error: `Already activated, so they belong to their owner: ${list(activated)}.` };
    const stopped = rows.filter((r) => r.stoppedAt).map((r) => r.serial);
    if (stopped.length) return { ok: false as const, error: `Stopped: ${list(stopped)}. Switch them on first.` };
    if (input.to.role === "client") {
      const same = rows.filter((r) => r.clientUserId === input.to.userId && r.state === "with_client").map((r) => r.serial);
      if (same.length) return { ok: false as const, error: `Already with this client: ${list(same)}.` };
    }

    let toUserId = input.to.userId;
    if (!toUserId) {
      const u = schema.users;
      const [made] = await tx.insert(u).values({ id: newId(), email: input.to.email, name: "", role: "customer", contactNumber: input.contactNumber }).onConflictDoNothing().returning({ id: u.id });
      toUserId = made?.id ?? (await tx.select({ id: u.id }).from(u).where(eq(u.email, input.to.email)).limit(1))[0].id;
    }

    const at = Date.now();
    const id = newId();
    const firstSerial = rows[0].serial;
    const lastSerial = rows.at(-1)!.serial;
    const [t] = await tx
      .insert(schema.cardTransfers)
      .values({
        id,
        toUserId,
        toEmail: input.to.email,
        toRole: input.to.role,
        contactNumber: input.contactNumber,
        saleAmount: input.saleAmount,
        transferDate: input.transferDate,
        note: input.note,
        count: rows.length,
        firstSerial,
        lastSerial,
        createdBy: input.byUserId,
        createdAt: at,
      })
      .returning({ number: schema.cardTransfers.number });
    const ids = rows.map((r) => r.id);
    if (input.to.role === "client") {
      await tx.update(c).set({ state: "with_client", clientUserId: toUserId, transferId: id, updatedAt: at }).where(inArray(c.id, ids));
      // Cards made before activation codes existed get theirs now, before they leave TapFX.
      const noCode = rows.filter((r) => !r.activationCode);
      if (noCode.length) {
        const values = sql.join(noCode.map((r) => sql`(${r.id}, ${newActivationCode()})`), sql`, `);
        await tx.execute(sql`update cards set activation_code = v.code from (values ${values}) as v(id, code) where cards.id = v.id`);
      }
    } else {
      await tx
        .update(c)
        .set({ state: "active", ownerUserId: toUserId, clientUserId: null, transferId: id, activatedAt: at, activationCode: null, activationFails: 0, updatedAt: at })
        .where(inArray(c.id, ids));
    }
    await tx.insert(schema.cardEvents).values(
      rows.map((r) => ({
        cardId: r.id,
        action: "transferred" as const,
        detail: {
          to: input.to.email,
          as: input.to.role,
          transfer: String(t.number),
          ...(r.clientUserId && r.clientUserId !== toUserId ? { fromClient: r.clientUserId } : {}),
        },
        byUserId: input.byUserId,
        at,
      })),
    );
    return { ok: true as const, id, number: t.number, count: rows.length, firstSerial, lastSerial };
  });
}

const list = (serials: string[]) => (serials.length > 5 ? `${serials.slice(0, 5).join(", ")} and ${serials.length - 5} more` : serials.join(", "));

export type ActivateResult =
  | { ok: true; serial: string }
  | { ok: false; reason: "not_found" | "stopped" | "yours" | "taken" | "locked" | "no_code" }
  | { ok: false; reason: "wrong_code"; left: number };

/**
 * A customer claims a card (guide page 25, steps 7 and 8): with the right one-time code, the owner switches
 * from the client (or TapFX stock) to the customer, client editing ends and the prepared link goes live.
 */
export async function activateCard(cardId: string, user: { id: string; email: string }, typedCode: string): Promise<ActivateResult> {
  return db.transaction(async (tx) => {
    const c = schema.cards;
    const [card] = await tx.select().from(c).where(eq(c.id, cardId)).limit(1).for("update");
    if (!card) return { ok: false as const, reason: "not_found" as const };
    if (card.ownerUserId === user.id) return { ok: false as const, reason: "yours" as const };
    if (card.ownerUserId || card.state === "active") return { ok: false as const, reason: "taken" as const };
    if (card.stoppedAt) return { ok: false as const, reason: "stopped" as const };
    if (!card.activationCode) return { ok: false as const, reason: "no_code" as const };
    if (card.activationFails >= ACTIVATION_MAX_FAILS) return { ok: false as const, reason: "locked" as const };
    if (!activationCodeMatches(card.activationCode, typedCode)) {
      await tx.update(c).set({ activationFails: card.activationFails + 1 }).where(eq(c.id, card.id));
      const left = ACTIVATION_MAX_FAILS - card.activationFails - 1;
      return left > 0 ? { ok: false as const, reason: "wrong_code" as const, left } : { ok: false as const, reason: "locked" as const };
    }
    const at = Date.now();
    await tx
      .update(c)
      .set({ ownerUserId: user.id, state: "active", activatedAt: at, activationCode: null, activationFails: 0, updatedAt: at })
      .where(eq(c.id, card.id));
    await tx.insert(schema.cardEvents).values({
      cardId: card.id,
      action: "activated",
      detail: { owner: user.email, from: card.clientUserId ? "client" : "stock", link: card.opens === "page" ? "multi-link page" : card.destination },
      byUserId: user.id,
      at,
    });
    return { ok: true as const, serial: card.serial };
  });
}

/** Admin: a new pack code (lost insert, or locked after wrong tries). The old code stops working. */
export async function renewActivationCode(card: CardRow, byUserId: string): Promise<string | null> {
  const code = newActivationCode();
  return db.transaction(async (tx) => {
    const done = await tx
      .update(schema.cards)
      .set({ activationCode: code, activationFails: 0, updatedAt: Date.now() })
      .where(and(eq(schema.cards.id, card.id), isNull(schema.cards.ownerUserId)))
      .returning({ id: schema.cards.id });
    if (!done.length) return null;
    await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "new_activation_code", detail: {}, byUserId });
    return code;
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

/**
 * A free digital menu or business card that a person makes for themselves (guide pages 14 and 18): it is theirs
 * and live at once, with its own serial number, short link and QR. It opens nothing until its page is saved.
 */
export async function createFreeCard(type: "menu" | "business", ownerUserId: string): Promise<CardRow> {
  const [card] = await createCards({ type, count: 1, byUserId: ownerUserId, ownerUserId, state: "active", origin: "free" });
  return card;
}

/** How many free menus and business cards this person has made. */
export async function countFreeCards(ownerUserId: string): Promise<number> {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.cards)
    .where(and(eq(schema.cards.ownerUserId, ownerUserId), eq(schema.cards.origin, "free")));
  return n;
}
