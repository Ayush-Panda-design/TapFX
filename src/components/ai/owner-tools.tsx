"use client";

import { useState } from "react";
import { Alert, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { AI_LIMITS, type AiLanguage } from "@/lib/ai/features";
import { replyDraftAction, saveAiProfileAction } from "./actions";

type Profile = { businessType: string; tone: "friendly" | "formal"; avoid: string; language: AiLanguage; reviewHelp: boolean };

const LANG_LABEL: Record<AiLanguage, string> = { en: "English", hi: "हिन्दी (Hindi)" };

/**
 * The reply helper (guide page 21, screen B): paste a review, choose its stars and a tone, get a reply to edit and
 * copy. It is never posted from here: the owner sends it from their Google business account.
 */
export function ReplyHelper({ cardId, profile, languages, open, lockedReason }: { cardId: string; profile: Profile; languages: AiLanguage[]; open: boolean; lockedReason?: string }) {
  const [review, setReview] = useState("");
  const [stars, setStars] = useState(5);
  const [tone, setTone] = useState(profile.tone);
  const [language, setLanguage] = useState<AiLanguage>(languages.includes(profile.language) ? profile.language : "en");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function create() {
    setBusy(true);
    setError("");
    setCopied(false);
    const r = await replyDraftAction({ cardId, review, stars, tone, language }).catch(() => null);
    setBusy(false);
    if (r?.ok) setReply(r.text);
    else setError(r?.error ?? "The AI could not write a reply just now. Please try again.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(reply);
      setCopied(true);
    } catch {
      setError("Copying is blocked in this browser: select the text and copy it by hand.");
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <div>
        <h2 className="text-lg">Reply helper</h2>
        <p className="text-sm text-muted-foreground">Paste a review you received on Google. The AI suggests a reply; you check it, copy it and send it from your Google business account.</p>
      </div>
      {!open && <Alert>{lockedReason}</Alert>}
      <Field label="Customer review">
        <Textarea value={review} onChange={(e) => setReview(e.target.value)} rows={4} maxLength={AI_LIMITS.review} placeholder="Paste the review here" disabled={!open} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Stars they gave">
          <Select value={stars} onChange={(e) => setStars(Number(e.target.value))} disabled={!open}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {"★".repeat(n)} ({n})
              </option>
            ))}
          </Select>
        </Field>
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Tone</legend>
          <div className="flex gap-2">
            {(["friendly", "formal"] as const).map((t) => (
              <Button key={t} type="button" variant={tone === t ? "primary" : "secondary"} aria-pressed={tone === t} onClick={() => setTone(t)} disabled={!open} className="flex-1">
                {t === "friendly" ? "Friendly" : "Formal"}
              </Button>
            ))}
          </div>
        </fieldset>
        {languages.length > 1 && (
          <Field label="Language">
            <Select value={language} onChange={(e) => setLanguage(e.target.value as AiLanguage)} disabled={!open}>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <Button type="button" onClick={create} disabled={!open || busy || review.trim().length < 3}>
        {busy ? "Writing…" : reply ? "Write another reply" : "Create reply"}
      </Button>
      {error && <Alert>{error}</Alert>}
      {reply && (
        <div className="space-y-2">
          <Field label="Suggested reply" hint="Edit it before copying.">
            <Textarea
              value={reply}
              onChange={(e) => {
                setReply(e.target.value);
                setCopied(false);
              }}
              rows={5}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={copy}>
              Copy reply
            </Button>
            {copied && (
              <span role="status" className="text-sm text-success">
                Copied. Paste it under the review in Google and send it.
              </span>
            )}
          </div>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Nothing is posted automatically. Never offer gifts or discounts in return for a review.</p>
    </Card>
  );
}

/** "Instructions per business" (guide page 20) and the owner's switch for "Help me write" on their page. */
export function AiProfileForm({ cardId, profile, languages }: { cardId: string; profile: Profile; languages: AiLanguage[] }) {
  const [p, setP] = useState(profile);
  const [state, setState] = useState<"" | "saving" | "saved">("");
  const [error, setError] = useState("");
  const set = (patch: Partial<Profile>) => {
    setP({ ...p, ...patch });
    setState("");
  };

  async function save() {
    setState("saving");
    setError("");
    const r = await saveAiProfileAction({ cardId, ...p }).catch(() => null);
    if (r?.ok) setState("saved");
    else {
      setState("");
      setError(r?.error ?? "Could not save. Please try again.");
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <div>
        <h2 className="text-lg">How the AI writes for you</h2>
        <p className="text-sm text-muted-foreground">Used for your replies and for your customers&apos; review drafts. Your business name comes from your page.</p>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={p.reviewHelp} onChange={(e) => set({ reviewHelp: e.target.checked })} className="mt-0.5 size-4 accent-primary" />
        <span>
          <span className="font-medium">Show &quot;Help me write&quot; to my customers</span>
          <span className="block text-muted-foreground">When they tap &quot;Write a Google review&quot; on your page. Off: the button opens Google straight away.</span>
        </span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type of business" hint="For example cafe, salon, hardware shop">
          <Input value={p.businessType} onChange={(e) => set({ businessType: e.target.value })} maxLength={AI_LIMITS.businessType} />
        </Field>
        <Field label="Usual tone of replies">
          <Select value={p.tone} onChange={(e) => set({ tone: e.target.value as Profile["tone"] })}>
            <option value="friendly">Friendly</option>
            <option value="formal">Formal</option>
          </Select>
        </Field>
        <Field label="Words to avoid in replies" hint="Separate them with commas">
          <Input value={p.avoid} onChange={(e) => set({ avoid: e.target.value })} maxLength={AI_LIMITS.avoid} />
        </Field>
        {languages.length > 1 && (
          <Field label="Language of replies">
            <Select value={p.language} onChange={(e) => set({ language: e.target.value as AiLanguage })}>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={state === "saving"}>
          {state === "saving" ? "Saving…" : "Save"}
        </Button>
        {state === "saved" && (
          <span role="status" className="text-sm text-success">
            Saved
          </span>
        )}
      </div>
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}
