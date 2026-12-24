"use client";

import { useState, type CSSProperties } from "react";
import { REVIEW_TOPICS, type AiLanguage, type ReviewTopic } from "@/lib/ai/features";
import { REVIEW_HELPER_TEXT } from "@/lib/ai/strings";
import { reviewDraftAction } from "./actions";

type Colours = { bg: string; bg2: string | null; text: string; button: string; buttonText: string };
type Choice = "good" | "better";

/**
 * "Help me write" (guide page 21, screen A): the guest taps what stood out, gets a short draft, edits it, then copies
 * it and opens Google, where they choose the stars and post it themselves. "Write it myself" is always there, and is
 * all there is when the AI is not available.
 */
export function ReviewHelper(props: { code: string; googleHref: string; business: string; languages: AiLanguage[]; colours: Colours; ai: boolean }) {
  const [lang, setLang] = useState<AiLanguage>(props.languages[0] ?? "en");
  const t = REVIEW_HELPER_TEXT[lang];
  const [picks, setPicks] = useState<Partial<Record<ReviewTopic, Choice>>>({});
  const [words, setWords] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const c = props.colours;
  const button: CSSProperties = { background: c.button, color: c.buttonText };
  const outline: CSSProperties = { border: `2px solid ${c.button}`, color: c.text };

  const toggle = (topic: ReviewTopic, group: Choice) => setPicks((p) => ({ ...p, [topic]: p[topic] === group ? undefined : group }));
  const chosen = (group: Choice) => REVIEW_TOPICS.filter((x) => picks[x] === group);

  async function create() {
    setBusy(true);
    setError("");
    setCopied(false);
    const r = await reviewDraftAction({ code: props.code, good: chosen("good"), better: chosen("better"), words, language: lang }).catch(() => null);
    setBusy(false);
    if (r?.ok) setDraft(r.text);
    else setError(r?.error ?? "The AI could not write a draft just now. Please write it yourself.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const group = (g: Choice, label: string) => (
    <fieldset className="mt-4">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {REVIEW_TOPICS.map((topic) => {
          const on = picks[topic] === g;
          return (
            <button
              key={topic}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(topic, g)}
              className="min-h-10 rounded-full px-4 text-sm font-medium"
              style={on ? { ...button, border: `2px solid ${c.button}` } : outline}
            >
              {on ? "✓ " : ""}
              {t.topics[topic]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  const field = "w-full rounded-xl border-2 bg-transparent px-3 text-base placeholder:text-current/60 focus:outline-none";
  return (
    <div className="mt-6 w-full">
      {props.ai ? (
        <>
          <h1 className="text-2xl font-bold">{t.title}</h1>
          <p className="mt-1 text-sm opacity-85">{t.intro}</p>
          {props.languages.length > 1 && (
            <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
              {t.language}
              <select value={lang} onChange={(e) => setLang(e.target.value as AiLanguage)} className={`${field} h-10 w-auto`} style={{ borderColor: c.button }}>
                {props.languages.map((l) => (
                  <option key={l} value={l}>
                    {l === "hi" ? "हिन्दी" : "English"}
                  </option>
                ))}
              </select>
            </label>
          )}
          {group("good", t.good)}
          {group("better", t.better)}
          <label className="mt-4 block text-sm font-semibold">
            {t.words}
            <input value={words} onChange={(e) => setWords(e.target.value)} maxLength={200} placeholder={t.wordsHint} className={`${field} mt-2 h-11 font-normal`} style={{ borderColor: c.button }} />
          </label>
          <button type="button" onClick={create} disabled={busy} className="mt-4 h-12 w-full rounded-full text-base font-semibold disabled:opacity-60" style={button}>
            {busy ? t.creating : draft ? t.again : t.create}
          </button>
          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-danger-soft p-3 text-sm text-danger">
              {error}
            </p>
          )}
          {draft && (
            <div className="mt-5">
              <label className="block text-sm font-semibold">
                {t.draft} <span className="font-normal opacity-80">{t.draftHint}</span>
                <textarea value={draft} onChange={(e) => {
                    setDraft(e.target.value);
                    setCopied(false);
                  }} rows={5} className={`${field} mt-2 py-2 font-normal`} style={{ borderColor: c.button }} />
              </label>
              <a href={props.googleHref} target="_blank" rel="noopener noreferrer nofollow" onClick={copy} className="mt-3 flex h-12 items-center justify-center rounded-full text-base font-semibold" style={button}>
                {t.copyOpen}
              </a>
              {copied && (
                <p role="status" className="mt-2 text-center text-sm">
                  {t.copied}
                </p>
              )}
            </div>
          )}
          <a href={props.googleHref} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 flex h-12 items-center justify-center rounded-full text-base font-semibold" style={outline}>
            {t.myself}
          </a>
        </>
      ) : (
        <>
          <p className="text-center">{t.noAi}</p>
          <a href={props.googleHref} target="_blank" rel="noopener noreferrer nofollow" className="mt-4 flex h-12 items-center justify-center rounded-full text-base font-semibold" style={button}>
            {t.open}
          </a>
        </>
      )}
      <p className="mt-5 text-center text-xs opacity-75">{t.rules}</p>
    </div>
  );
}
