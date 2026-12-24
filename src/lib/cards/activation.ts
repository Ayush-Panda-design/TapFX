import { randomInt, timingSafeEqual } from "node:crypto";

/**
 * One-time activation codes (guide page 25: "inside the card pack, so a stranger cannot claim a card").
 * 8 characters without look-alikes (no 0, O, 1, I or L): about 850 billion codes, and a card locks after
 * ACTIVATION_MAX_FAILS wrong tries, so guessing one is hopeless.
 */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const ACTIVATION_MAX_FAILS = 10;

export function newActivationCode(): string {
  let out = "";
  for (let i = 0; i < 8; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** As printed in the card pack: ABCD-EFGH. */
export const formatActivationCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** People type codes with spaces, dashes and small letters. */
export const normaliseActivationCode = (typed: string) => typed.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 16);

export function activationCodeMatches(stored: string | null, typed: string): boolean {
  if (!stored) return false;
  const a = Buffer.from(stored);
  const b = Buffer.from(normaliseActivationCode(typed));
  return a.length === b.length && timingSafeEqual(a, b);
}
