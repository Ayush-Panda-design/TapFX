/**
 * Normalises a contact number to E.164 (+919876543210), or returns null if it isn't one.
 * Numbers without a country code are treated as Indian mobiles.
 */
export function normalizePhone(input: string): string | null {
  const s = input.replace(/[\s().-]/g, "").replace(/^00/, "+");
  const indian = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(s);
  if (indian) return `+91${indian[1]}`;
  if (s.startsWith("+91")) return null;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
