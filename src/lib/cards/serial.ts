import type { CardType } from "@/db/schema";

/** Serial numbers and type names: no server settings, so client components can use them too. */

/** Serial number letter per card type: TFX-C-000021 (Common), TFX-M-000101 (Master), TFX-G-000007 (Magic)... */
export const SERIAL_PREFIX: Record<CardType, string> = { common: "C", master: "M", magic: "G", menu: "D", business: "B", vehicle: "V" };

export const CARD_TYPE_LABEL: Record<CardType, string> = {
  common: "Review (Common)",
  master: "Master",
  magic: "Magic",
  menu: "Digital menu",
  business: "Business card",
  vehicle: "Vehicle",
};

export const formatSerial = (type: CardType, n: number) => `TFX-${SERIAL_PREFIX[type]}-${String(n).padStart(6, "0")}`;
