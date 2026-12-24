/* eslint-disable @next/next/no-img-element -- uploaded logos are data: URIs, which next/image does not optimise */
import type { OrderRow } from "@/db/schema";
import { formatRupees, planById } from "@/lib/catalog";
import { DELIVERY_FIELDS, ORDER_FIELDS } from "@/lib/orders/fields";
import { STATUS_LABEL, progressFor } from "@/lib/orders/status";
import { Card } from "./ui";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const formatWhen = (ms: number) => when.format(ms);

export function StatusBadge({ status }: { status: OrderRow["status"] }) {
  const tone =
    status === "pending_payment" || status === "cancelled" || status === "refunded"
      ? "bg-muted text-muted-foreground"
      : status === "delivered"
        ? "bg-success-soft text-success"
        : status === "waiting_approval"
          ? "bg-danger-soft text-danger"
          : "bg-primary-soft text-primary";
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone}`}>{STATUS_LABEL[status]}</span>;
}

/** Paid → … → Delivered, with the current step highlighted. */
export function Progress({ order }: { order: OrderRow }) {
  if (order.status === "pending_payment" || order.status === "cancelled" || order.status === "refunded" || planById(order.product)) return null;
  const steps = progressFor(order.product);
  const at = steps.indexOf(order.status);
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-6">
      {steps.map((s, i) => (
        <li
          key={s}
          className={`rounded-xl border px-3 py-2 text-sm ${i <= at ? "border-primary/40 bg-primary-soft text-primary" : "border-border text-muted-foreground"} ${i === at ? "font-semibold" : ""}`}
        >
          {i < at ? "✓ " : ""}
          {STATUS_LABEL[s]}
        </li>
      ))}
    </ol>
  );
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function OrderDetails({ order }: { order: OrderRow }) {
  const fields = ORDER_FIELDS[order.product as keyof typeof ORDER_FIELDS] ?? [];
  const detailRows: [string, React.ReactNode][] = fields
    .filter((f) => order.details[f.key])
    .map((f) => {
      const v = order.details[f.key];
      if (f.type === "logo")
        return [f.label, <img key="l" src={v} alt="Uploaded logo" className="max-h-24 rounded-lg border border-border bg-white p-1" />];
      if (f.type === "color") return [f.label, <span key="c" className="inline-flex items-center gap-2"><span className="size-4 rounded border border-border" style={{ background: v }} />{v}</span>];
      if (f.type === "select") return [f.label, f.options?.find((o) => o.value === v)?.label ?? v];
      if (f.type === "url") return [f.label, <a key="u" href={v} rel="noopener noreferrer nofollow" target="_blank" className="text-primary hover:underline">{v}</a>];
      return [f.label, v];
    });
  const d = order.delivery;
  if (planById(order.product))
    return (
      <Card className="space-y-4 p-6">
        <h2 className="text-lg">Plan</h2>
        <Rows
          rows={[
            ["Plan", order.productName],
            ["Total", <strong key="t">{formatRupees(order.total)}</strong>],
            ["Email", order.email],
            ["Delivery", "Nothing to deliver: the plan starts as soon as the payment is confirmed."],
          ]}
        />
      </Card>
    );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-4 p-6">
        <h2 className="text-lg">Order</h2>
        <Rows
          rows={[
            ["Product", `${order.productName} × ${order.quantity}`],
            ["Price", `${formatRupees(order.unitPrice)} each`],
            ["Delivery", order.deliveryCharge ? formatRupees(order.deliveryCharge) : "Free"],
            ["Total", <strong key="t">{formatRupees(order.total)}</strong>],
            ...detailRows,
          ]}
        />
      </Card>
      <Card className="space-y-4 p-6">
        <h2 className="text-lg">Delivery</h2>
        <Rows
          rows={[
            ["Name", d.fullName],
            ["Contact", d.contactNumber],
            ["Address", [d.line1, d.line2, d.city, `${d.state} ${d.pincode}`].filter(Boolean).join(", ")],
            ["Email", order.email],
            ...(order.trackingNo ? ([["Tracking", `${order.trackingNo}${order.courier ? ` (${order.courier})` : ""}`]] as [string, string][]) : []),
          ]}
        />
      </Card>
    </div>
  );
}

export function History({ events }: { events: { status: OrderRow["status"]; note: string | null; at: number }[] }) {
  if (!events.length) return null;
  return (
    <Card className="p-6">
      <h2 className="text-lg">History</h2>
      <ol className="mt-3 space-y-2 text-sm">
        {events.map((e, i) => (
          <li key={i} className="flex flex-wrap gap-x-3">
            <span className="text-muted-foreground tabular-nums">{formatWhen(e.at)}</span>
            <StatusBadge status={e.status} />
            {e.note && <span>{e.note}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

export { DELIVERY_FIELDS };
