import type { CardRow } from "@/db/schema";
import { STATUS_LABEL, cardStatus } from "@/lib/cards/meta";

export function CardStatusBadge({ card }: { card: Pick<CardRow, "state" | "stoppedAt" | "destination" | "opens"> }) {
  const s = cardStatus(card);
  const tone = s === "active" ? "bg-success-soft text-success" : s === "stopped" ? "bg-danger-soft text-danger" : "bg-muted text-muted-foreground";
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone}`}>{STATUS_LABEL[s]}</span>;
}
