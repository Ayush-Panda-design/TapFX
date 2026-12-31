import { z } from "zod";
import type { AiRequest, AiResult, AiUsage } from "./provider";

/**
 * Google Gemini through its Interactions API: one POST, so it needs no package of its own.
 * https://ai.google.dev/gemini-api/docs/interactions-overview
 */

export const GEMINI_MODEL = "gemini-helium";
/** US dollars per million tokens on a paid key; thinking is billed as output. A free key is not billed. */
const PRICE_PER_MTOK = { input: 1.5, output: 7.5 };
const ENDPOINT = "https://generativelanguage.googleapis.com/v1/interactions";
/** Gemini counts its thinking towards the output limit, so thinking gets room on top of the answer. */
const THINKING_ROOM = 8_000;
const RETRY_AFTER_MS = 1_000;

type Interaction = {
  status?: string;
  model?: string;
  steps?: { type: string; content?: { type: string; text?: string }[] }[];
  usage?: { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number };
};
/** The documented form has a word as `code`. A wrong key really comes back as a list, with a number and a `reason`. */
type Failure = { error?: { code?: string | number; message?: string; details?: { reason?: string }[] } };

function requestBody<T>(req: AiRequest<T>): string {
  return JSON.stringify({
    model: GEMINI_MODEL,
    // Without this Google keeps every request and answer, for up to 55 days.
    store: false,
    system_instruction: req.system,
    input: req.image
      ? [
          { type: "text", text: req.content },
          { type: "image", mime_type: req.image.mime, data: req.image.base64, resolution: "high" },
        ]
      : req.content,
    response_format: { type: "text", mime_type: "application/json", schema: { ...z.toJSONSchema(req.schema), $schema: undefined } },
    generation_config: { thinking_level: req.effort, max_output_tokens: req.maxTokens + THINKING_ROOM },
  });
}

/** Tries once more when Google is busy or the connection drops. Anything else would only be refused again. */
async function send(body: string, key: string, signal: AbortSignal): Promise<Response> {
  const post = () => fetch(ENDPOINT, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body, signal, cache: "no-store" });
  const first = await post().catch((e) => {
    if (signal.aborted) throw e;
    return null;
  });
  if (first && first.status !== 408 && first.status !== 429 && first.status < 500) return first;
  await first?.body?.cancel();
  await new Promise((done) => setTimeout(done, RETRY_AFTER_MS));
  return post();
}

const MEANING: Record<number, string> = { 401: "key refused", 402: "credit used up", 403: "key has no access", 404: "model not found", 429: "limit reached" };

/** Why Google refused, in a few words for the admin's log, e.g. "limit reached (429 quota_exceeded)". */
function failureNote(status: number, error: Failure["error"]): string {
  const code = error?.details?.find((d) => d.reason)?.reason ?? (typeof error?.code === "string" ? error.code : "");
  const meaning = code === "API_KEY_INVALID" ? MEANING[401] : (MEANING[status] ?? (status >= 500 ? "service error" : "refused"));
  return `${meaning} (${status}${code && ` ${code}`})`;
}

/** The answer in the feature's own shape, or null when it isn't that. */
function readAnswer<T>(text: string, schema: z.ZodType<T>): T | null {
  try {
    return schema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

export async function askGemini<T>(req: AiRequest<T>, key: string): Promise<AiResult<T>> {
  const nothingUsed: AiUsage = { model: GEMINI_MODEL, inputTokens: 0, outputTokens: 0, costMicros: 0 };
  // One limit for both tries and for reading the answer, so nobody waits longer than the feature allows.
  const signal = AbortSignal.timeout(req.timeoutMs);
  try {
    const res = await send(requestBody(req), key, signal);
    const reply: unknown = await res.json().catch((e) => {
      if (signal.aborted) throw e;
      return null;
    });
    if (!res.ok) {
      const error = ((Array.isArray(reply) ? reply[0] : reply) as Failure | null)?.error;
      const note = failureNote(res.status, error);
      // Some of Google's messages repeat the key.
      console.error(`Gemini: ${note}`, error?.message?.replaceAll(key, "[key]").slice(0, 300) ?? "");
      return { ok: false, note, usage: nothingUsed };
    }
    const { status, model, steps, usage: u } = (reply ?? {}) as Interaction;
    const inputTokens = u?.total_input_tokens ?? 0;
    const outputTokens = (u?.total_output_tokens ?? 0) + (u?.total_thought_tokens ?? 0);
    const usage: AiUsage = {
      model: model ?? GEMINI_MODEL,
      inputTokens,
      outputTokens,
      costMicros: Math.round(inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output),
    };
    // Cut off or stopped half-way: nothing usable, so nothing is shown.
    if (status !== "completed") return { ok: false, note: status ?? "empty answer", usage };
    const text = (steps ?? []).flatMap((s) => (s.type === "model_output" ? (s.content ?? []) : [])).map((c) => c.text ?? "").join("");
    const data = readAnswer(text, req.schema);
    return data === null ? { ok: false, note: "unreadable answer", usage } : { ok: true, data, usage };
  } catch (e) {
    if (signal.aborted) return { ok: false, note: "timed out", usage: nothingUsed };
    console.error("Gemini could not be reached", e);
    return { ok: false, note: "not reachable", usage: nothingUsed };
  }
}
