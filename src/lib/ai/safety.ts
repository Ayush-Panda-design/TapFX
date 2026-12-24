/**
 * "Block abusive text; keep a log" (guide page 20). A short list of insults and slurs in English and in Hindi written
 * in Latin or Devanagari letters. It is checked on what a guest types and on every AI draft before it is shown.
 * Deliberately small: it stops the obvious cases without blocking ordinary complaints.
 */
const WORDS = [
  "fuck",
  "fucking",
  "fucker",
  "motherfucker",
  "shit",
  "bullshit",
  "bitch",
  "bastard",
  "asshole",
  "cunt",
  "slut",
  "whore",
  "retard",
  "chutiya",
  "chutiye",
  "madarchod",
  "maderchod",
  "behenchod",
  "bhenchod",
  "bhosdi",
  "bhosdike",
  "bhosadi",
  "gandu",
  "gaandu",
  "harami",
  "haramkhor",
  "randi",
  "lund",
  "lauda",
  "lavda",
  "kamina",
  "kamine",
  "चूतिया",
  "मादरचोद",
  "बहनचोद",
  "भोसडी",
  "गांडू",
  "हरामी",
  "रंडी",
  "कमीना",
];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

/** Lower case, look-alike symbols as letters, and letters repeated for effect ("fuuuck") as one. */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[0134578@$!]/g, (ch) => LEET[ch] ?? ch)
    .replace(/(\p{L})\1{2,}/gu, "$1");
}

const PATTERN = new RegExp(`(^|[^\\p{L}\\p{M}])(${WORDS.join("|")})(?=$|[^\\p{L}\\p{M}])`, "u");
/** "f u c k", "f.u.c.k": single letters split up to hide a word. */
const SPACED = new RegExp(`(^|[^\\p{L}])(${WORDS.filter((w) => /^[a-z]+$/.test(w) && w.length >= 4).map((w) => w.split("").join("[\\s.*_-]")).join("|")})(?=$|[^\\p{L}])`, "u");

/** The abusive word found in the text, or null when it is fine. */
export function abusiveWord(text: string): string | null {
  const t = normalise(text);
  return t.match(PATTERN)?.[2] ?? t.match(SPACED)?.[2].replace(/[\s.*_-]/g, "") ?? null;
}
