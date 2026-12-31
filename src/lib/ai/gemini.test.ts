import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { askGemini, GEMINI_MODEL } from "./gemini";
import { describeSchema, menuReadSchema, pairsSchema, replySchema, reviewDraftSchema, translateSchema } from "./prompts";
import type { AiRequest } from "./provider";

const KEY = "test-key-123";
type Answer = { draft: string };
const ask: AiRequest<Answer> = { system: "Rules", content: "Guest's words", schema: reviewDraftSchema, maxTokens: 4000, effort: "low", timeoutMs: 5000, test: () => ({ draft: "" }) };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const answer = (text: string, more: object = {}) =>
  json({
    status: "completed",
    model: GEMINI_MODEL,
    steps: [
      { type: "thought", signature: "abc", summary: [{ type: "text", text: "not for the guest" }] },
      { type: "model_output", content: [{ type: "text", text }] },
    ],
    usage: { total_input_tokens: 1000, total_output_tokens: 200, total_thought_tokens: 300 },
    ...more,
  });

/** Stands in for Google: gives these replies in turn and remembers what was sent. */
function google(...replies: (Response | Error)[]) {
  const calls: { url: string; headers: Record<string, string>; body: Record<string, unknown>; raw: string }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: { headers: Record<string, string>; body: string }) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body), raw: init.body });
    const next = replies.shift();
    if (!next) throw new Error("called too often");
    if (next instanceof Error) throw next;
    return next;
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("asking Google Gemini", () => {
  it("sends the rules, the text and the answer's shape, asks Google not to keep them, and keeps the key in its header", async () => {
    const calls = google(answer('{"draft":"Lovely coffee."}'));
    const r = await askGemini(ask, KEY);
    expect(r).toMatchObject({ ok: true, data: { draft: "Lovely coffee." } });
    const { url, headers, body, raw } = calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1/interactions");
    expect(headers["x-goog-api-key"]).toBe(KEY);
    expect(url + raw).not.toContain(KEY);
    expect(body).toEqual({
      model: GEMINI_MODEL,
      store: false,
      system_instruction: "Rules",
      input: "Guest's words",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: { type: "object", properties: { draft: { type: "string" } }, required: ["draft"], additionalProperties: false },
      },
      generation_config: { thinking_level: "low", max_output_tokens: 12_000 },
    });
  });

  it("sends a menu photo after its question", async () => {
    const calls = google(answer('{"items":[{"name":"Dosa","category":"Mains","price":120,"veg":"veg"},{"name":"Soup","category":"Mains","price":null,"veg":"unknown"}]}'));
    const r = await askGemini({ ...ask, schema: menuReadSchema, effort: "medium", content: "List the items.", image: { mime: "image/webp", base64: "AAAA" }, test: () => ({ items: [] }) }, KEY);
    expect(r.ok && r.data.items.map((x) => x.price)).toEqual([120, null]);
    expect(calls[0].body.input).toEqual([
      { type: "text", text: "List the items." },
      { type: "image", mime_type: "image/webp", data: "AAAA", resolution: "high" },
    ]);
    expect(calls[0].body.generation_config).toMatchObject({ thinking_level: "medium" });
  });

  it("describes every feature's answer only with words Gemini knows", async () => {
    const known = new Set(["type", "properties", "required", "additionalProperties", "items", "enum"]);
    const check = (s: Record<string, unknown>, at: string) => {
      for (const k of Object.keys(s)) expect(known.has(k), `${at}: ${k}`).toBe(true);
      for (const [k, v] of Object.entries((s.properties ?? {}) as Record<string, Record<string, unknown>>)) check(v, `${at}.${k}`);
      if (s.items) check(s.items as Record<string, unknown>, `${at}[]`);
    };
    for (const schema of [reviewDraftSchema, replySchema, menuReadSchema, describeSchema, translateSchema, pairsSchema] as z.ZodType<object>[]) {
      const calls = google(answer("{}"));
      await askGemini({ ...ask, schema, test: () => ({}) }, KEY);
      check((calls[0].body.response_format as { schema: Record<string, unknown> }).schema, "answer");
    }
  });

  it("counts thinking as output in the cost", async () => {
    google(answer('{"draft":"ok"}'));
    // 1000 x $1.50 + (200 + 300) x $7.50, per million tokens
    expect((await askGemini(ask, KEY)).usage).toEqual({ model: GEMINI_MODEL, inputTokens: 1000, outputTokens: 500, costMicros: 5250 });
  });

  it("shows nothing when the answer is cut off, not JSON or in another shape, but still counts it", async () => {
    google(answer('{"draft":"half', { status: "incomplete" }), answer("Sure! Here it is"), answer('{"reply":"x"}'), answer("", { steps: [] }));
    for (const note of ["incomplete", "unreadable answer", "unreadable answer", "unreadable answer"]) {
      expect(await askGemini(ask, KEY)).toMatchObject({ ok: false, note, usage: { costMicros: 5250 } });
    }
  });

  it("says why Google refused, in both of its error forms, and never logs the key", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = google(
      json([{ error: { code: 400, message: "API key not valid.", status: "INVALID_ARGUMENT", details: [{ reason: "API_KEY_INVALID" }] } }], 400),
      json({ error: { code: "safety", message: "Request blocked due to safety violations." } }, 400),
      json({ error: { code: "permission_denied", message: `Consumer 'api_key:${KEY}' has been suspended.` } }, 403),
      json({ error: { code: "payment_required", message: "No credits." } }, 402),
      new Response("<html>not JSON</html>", { status: 404 }),
    );
    for (const note of ["key refused (400 API_KEY_INVALID)", "refused (400 safety)", "key has no access (403 permission_denied)", "credit used up (402 payment_required)", "model not found (404)"]) {
      expect(await askGemini(ask, KEY)).toMatchObject({ ok: false, note });
    }
    expect(calls).toHaveLength(5);
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });

  it("tries once more when Google is busy or the line drops, and only once", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const busy = () => json({ error: { code: "service_unavailable", message: "Busy" } }, 503);
    const limit = () => json({ error: { code: "quota_exceeded", message: "Daily quota" } }, 429);
    let calls = google(busy(), answer('{"draft":"ok"}'));
    expect(await askGemini(ask, KEY)).toMatchObject({ ok: true });
    expect(calls).toHaveLength(2);
    calls = google(new TypeError("fetch failed"), answer('{"draft":"ok"}'));
    expect(await askGemini(ask, KEY)).toMatchObject({ ok: true });
    expect(calls).toHaveLength(2);
    calls = google(limit(), limit(), answer('{"draft":"ok"}'));
    expect(await askGemini(ask, KEY)).toMatchObject({ ok: false, note: "limit reached (429 quota_exceeded)" });
    expect(calls).toHaveLength(2);
  });

  it("gives up when the time is over", async () => {
    vi.stubGlobal("fetch", (_: string, init: { signal: AbortSignal }) => new Promise((_ok, fail) => init.signal.addEventListener("abort", () => fail(init.signal.reason))));
    const start = Date.now();
    expect(await askGemini({ ...ask, timeoutMs: 200 }, KEY)).toMatchObject({ ok: false, note: "timed out" });
    expect(Date.now() - start).toBeLessThan(1500);
  });
});

describe("which AI answers", () => {
  const modeWith = async (keys: Record<string, string>) => {
    vi.resetModules();
    const base = { DATABASE_URL: "postgres://test:test@localhost:5432/test", APP_URL: "https://tapfx.example.com", IP_HASH_SALT: "test-salt-test-salt-test-salt-1234", NODE_ENV: "production", VERCEL_ENV: "production", GEMINI_API_KEY: "", ANTHROPIC_API_KEY: "" };
    for (const [k, v] of Object.entries({ ...base, ...keys })) vi.stubEnv(k, v);
    const mode = (await import("./provider")).aiMode();
    vi.unstubAllEnvs();
    return mode;
  };
  it("is Gemini with its key, else Claude with its key; without one the test AI, but never on the live site", async () => {
    expect(await modeWith({ GEMINI_API_KEY: "g" })).toBe("gemini");
    expect(await modeWith({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "a" })).toBe("gemini");
    expect(await modeWith({ ANTHROPIC_API_KEY: "a" })).toBe("claude");
    expect(await modeWith({ NODE_ENV: "development" })).toBe("test");
    expect(await modeWith({ VERCEL_ENV: "preview" })).toBe("test");
    expect(await modeWith({})).toBeNull();
  });
});
