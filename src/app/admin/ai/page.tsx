import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { AI_FEATURE_INFO, AI_FEATURES } from "@/lib/ai/features";
import { AI_NAME, aiMode } from "@/lib/ai/provider";
import { loadAiSettings } from "@/lib/ai/service";
import { activeSubscriptions, recentCalls, usageByFeature } from "@/lib/ai/usage";
import { monthBounds, monthLong, monthOf } from "@/lib/reports/period";
import { requestTime } from "@/lib/reports/now";
import { requireRole } from "@/lib/session";
import { CheckAiButton } from "./check-button";
import { AiSettingForm } from "./setting-form";

export const metadata: Metadata = { title: "AI" };

const fmt = new Intl.NumberFormat("en-IN");
const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(micros > 0 && micros < 10_000 ? 4 : 2)}`;
const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** AI behind the scenes (guide page 20): switches, daily limits, usage and cost. Admin only. */
export default async function AdminAiPage() {
  await requireRole("admin");
  const now = await requestTime();
  const month = monthOf(now);
  const [from, to] = monthBounds(month);
  const [settings, usage, calls, subs] = await Promise.all([loadAiSettings(), usageByFeature(from, to), recentCalls(30), activeSubscriptions(now)]);
  const mode = aiMode();
  const total = Object.values(usage).reduce((a, x) => ({ calls: a.calls + x.calls, cost: a.cost + x.costMicros }), { calls: 0, cost: 0 });

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          ← Admin
        </Link>
        <h1 className="mt-2 text-3xl">AI</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          The AI only writes drafts for a person to check; nothing is posted by itself. Texts are never stored: the log keeps only what was used and what it cost.
        </p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <li>
          <Card className="h-full p-5">
            <p className="text-sm text-muted-foreground">AI service</p>
            <p className={`mt-1 text-lg font-semibold ${mode === "test" ? "" : mode ? "text-success" : "text-danger"}`}>{mode ? AI_NAME[mode] : "Not set up"}</p>
            {!mode && <p className="mt-1 text-xs text-muted-foreground">Add GEMINI_API_KEY in the server settings.</p>}
            {mode && mode !== "test" && <CheckAiButton />}
          </Card>
        </li>
        <li>
          <Card className="h-full p-5">
            <p className="text-sm text-muted-foreground">AI calls in {monthLong(month)}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{fmt.format(total.calls)}</p>
          </Card>
        </li>
        <li>
          <Card className="h-full p-5">
            <p className="text-sm text-muted-foreground">AI cost in {monthLong(month)}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{usd(total.cost)}</p>
            {mode === "gemini" && <p className="mt-1 text-xs text-muted-foreground">At the price of a paid key. A free key is not billed.</p>}
          </Card>
        </li>
        <li>
          <Card className="h-full p-5">
            <p className="text-sm text-muted-foreground">Paid plans running</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {fmt.format(subs.review)} review · {fmt.format(subs.menu)} menu
            </p>
          </Card>
        </li>
      </ul>

      <Card className="overflow-hidden">
        <h2 className="px-5 pt-5 text-lg">Features</h2>
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                {["Feature", "Calls this month", "Shown / failed / blocked", "Tokens in / out", "Cost", "Switch and daily limit"].map((h) => (
                  <th key={h} className="px-5 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {AI_FEATURES.map((f) => {
                const info = AI_FEATURE_INFO[f];
                const x = usage[f];
                return (
                  <tr key={f}>
                    <td className="px-5 py-3">
                      <p className="font-medium">{info.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {info.who} · {info.cards.join(", ")}
                      </p>
                    </td>
                    <td className="px-5 py-3 tabular-nums">{fmt.format(x.calls)}</td>
                    <td className="px-5 py-3 tabular-nums">
                      {fmt.format(x.ok)} / {fmt.format(x.failed)} / {fmt.format(x.blocked)}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {fmt.format(x.inputTokens)} / {fmt.format(x.outputTokens)}
                    </td>
                    <td className="px-5 py-3 tabular-nums">{usd(x.costMicros)}</td>
                    <td className="px-5 py-3">
                      <AiSettingForm feature={f} enabled={settings[f].enabled} dailyLimit={settings[f].dailyLimit} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <h2 className="px-5 pt-5 text-lg">Latest calls</h2>
        {calls.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">No AI calls yet.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  {["When", "Card", "Feature", "Result", "Tokens", "Cost"].map((h) => (
                    <th key={h} className="px-5 py-2.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {calls.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-2.5 whitespace-nowrap">{when.format(c.ts)}</td>
                    <td className="px-5 py-2.5">
                      {c.serial && c.cardId ? (
                        <Link href={`/admin/cards/${c.cardId}`} className="text-primary hover:underline">
                          {c.serial}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-2.5">{AI_FEATURE_INFO[c.feature].name}</td>
                    <td className={`px-5 py-2.5 ${c.status === "ok" ? "text-success" : "text-danger"}`}>
                      {c.status === "ok" ? "Shown" : c.status === "failed" ? "Failed" : "Blocked"}
                      {c.note ? <span className="block text-xs text-muted-foreground">{c.note}</span> : null}
                    </td>
                    <td className="px-5 py-2.5 tabular-nums">{fmt.format(c.inputTokens + c.outputTokens)}</td>
                    <td className="px-5 py-2.5 tabular-nums">{usd(c.costMicros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
