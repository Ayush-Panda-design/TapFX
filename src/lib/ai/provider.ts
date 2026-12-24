import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/lib/env";

/**
 * The one place that talks to the AI service (guide page 20: "Server-side AI calls. The AI key never reaches the
 * phone; the AI provider can be changed later"). Everything else asks for a typed answer and gets one, or a failure
 * that the screens turn into "Write it myself".
 *
 * Without ANTHROPIC_API_KEY, local and preview sites use a test AI that writes fixed sample drafts (like the test
 * payment gateway); the live site then has no AI and every screen falls back to doing it by hand.
 */

export const AI_MODEL = "claude-opus-5-6";
/** US dollars per million tokens for AI_MODEL, to show the admin what the AI costs. */
const PRICE_PER_MTOK = { input: 4, output: 20 };

export type AiMode = "claude" | "test" | null;

export function aiMode(): AiMode {
  if (env.ANTHROPIC_API_KEY) return "claude";
  if (env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview") return "test";
  return null;
}

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1 }));

export type AiUsage = { model: string; inputTokens: number; outputTokens: number; costMicros: number };
const NO_USAGE: AiUsage = { model: "", inputTokens: 0, outputTokens: 0, costMicros: 0 };

export type AiRequest<T> = {
  /** Fixed instructions for the feature. The business's own details go in `content`, marked as data. */
  system: string;
  content: string | Anthropic.Beta.BetaContentBlockParam[];
  /** The answer's shape; the reply is checked against it. */
  schema: z.ZodType<T>;
  maxTokens: number;
  /** "low" for short drafts, "medium" for reading a menu photo. */
  effort: "low" | "medium";
  /** Give up after this long, so a guest never waits on a slow answer. */
  timeoutMs: number;
  /** What the test AI answers. */
  test: () => T;
};

export type AiResult<T> = { ok: true; data: T; usage: AiUsage } | { ok: false; note: string; usage: AiUsage };

export async function askAi<T>(req: AiRequest<T>): Promise<AiResult<T>> {
  const mode = aiMode();
  if (mode === "test") return { ok: true, data: req.test(), usage: { ...NO_USAGE, model: "test" } };
  if (!mode) return { ok: false, note: "no AI key", usage: NO_USAGE };
  try {
    const res = await anthropic().beta.messages.parse(
      {
        model: AI_MODEL,
        max_tokens: req.maxTokens,
        // If the model declines for policy reasons, the API retries on its default fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: req.effort, format: betaZodOutputFormat(req.schema) },
        system: req.system,
        messages: [{ role: "user", content: req.content }],
      },
      { timeout: req.timeoutMs },
    );
    const u = res.usage;
    const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    const usage: AiUsage = {
      model: res.model,
      inputTokens: input,
      outputTokens: u.output_tokens,
      costMicros: Math.round(input * PRICE_PER_MTOK.input + u.output_tokens * PRICE_PER_MTOK.output),
    };
    // A refusal, a cut-off answer or one that never matched the shape: nothing usable, so nothing is shown.
    if (res.stop_reason !== "end_turn" || res.parsed_output == null) return { ok: false, note: res.stop_reason ?? "empty answer", usage };
    return { ok: true, data: res.parsed_output, usage };
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      console.error(`AI call failed: ${e.status} ${e.message}`);
      return { ok: false, note: e instanceof Anthropic.APIConnectionTimeoutError ? "timed out" : `service error ${e.status ?? ""}`.trim(), usage: NO_USAGE };
    }
    // The reply could not be read as the expected shape.
    console.error("AI answer could not be used", e);
    return { ok: false, note: "unreadable answer", usage: NO_USAGE };
  }
}
