// The core guarantee (SPEC section 6): code, not the AI, finds each quote in the request.
import type { Item, ModelOutput, Quote } from "../schema";
import { detectVague } from "../vague/detect";
import { ground } from "./ground";

const MIN_FUZZY_WORDS = 3; // shorter quotes could near-match random text
const MIN_SIMILARITY = 0.9;
const MAX_GAP = 60; // characters skipped by a "..." in a quote

/** Normalises text, remembering which original characters each new character came from. */
function normalise(text: string) {
  let out = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  // A letter and its accents are normalised together, so both ways of typing "é" match.
  for (const [char] of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const clean = char
      .normalize("NFKC")
      .replace(/[‘’‚‛]/g, "'")
      .replace(/[“”„‟]/g, '"')
      .replace(/[–—]/g, "-")
      .replace(/\s+/g, " ")
      .toLowerCase();
    for (let i = 0; i < clean.length; i++) {
      if (clean[i] === " " && (out === "" || out.endsWith(" "))) continue;
      out += clean[i];
      starts.push(at);
      ends.push(at + char.length);
    }
    at += char.length;
  }
  return { out, starts, ends };
}

/** A match, as positions in the normalised text. */
interface Span {
  at: number;
  to: number;
  match: Quote["match"];
}

const isWordChar = (char = "") => /[\p{L}\p{N}]/u.test(char);
const hasWord = (text: string) => /[\p{L}\p{N}]/u.test(text);

const wordsOf = (text: string) =>
  Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+(?:['.,][\p{L}\p{M}\p{N}]+)*/gu), (m) => ({
    word: m[0],
    at: m.index,
    to: m.index + m[0].length,
  }));

function findExact(text: string, wanted: string, from: number): Span | null {
  for (let at = text.indexOf(wanted, from); at !== -1; at = text.indexOf(wanted, at + 1)) {
    const to = at + wanted.length;
    // "$500" must not be found inside "$5000".
    const cutsWord =
      (isWordChar(wanted[0]) && isWordChar(text[at - 1])) ||
      (isWordChar(wanted.at(-1)) && isWordChar(text[to]));
    if (!cutsWord) return { at, to, match: "exact" };
  }
  return null;
}

/** The run of words closest to the quote, by word-level edit distance (Sellers' algorithm). */
function findFuzzy(text: string, wanted: string, from: number): Span | null {
  const quote = wordsOf(wanted).map((w) => w.word);
  if (quote.length < MIN_FUZZY_WORDS) return null;
  const words = wordsOf(text).filter((w) => w.at >= from);

  // column[i]: fewest edits to match the first i quote words, ending at the current text word.
  let column = Array.from({ length: quote.length + 1 }, (_, i) => ({ cost: i, first: 0 }));
  let best = { cost: Infinity, first: 0, last: 0 };
  for (let j = 0; j < words.length; j++) {
    column[0] = { cost: 0, first: j }; // a match may start anywhere
    const next = [{ cost: 0, first: j + 1 }];
    for (let i = 1; i <= quote.length; i++) {
      const same = quote[i - 1] === words[j].word;
      const options = [
        { cost: column[i - 1].cost + (same ? 0 : 1), first: column[i - 1].first },
        { cost: column[i].cost + 1, first: column[i].first }, // extra word in the text
        { cost: next[i - 1].cost + 1, first: next[i - 1].first }, // extra word in the quote
      ];
      next.push(options.reduce((a, b) => (b.cost < a.cost ? b : a)));
    }
    column = next;
    const end = column[quote.length];
    if (end.cost < best.cost) best = { ...end, last: j };
  }

  const found = words.slice(best.first, best.last + 1);
  if (1 - best.cost / Math.max(quote.length, found.length) < MIN_SIMILARITY) return null;
  // However close the rest is, a changed number is not the client's quote.
  const numbers = quote.filter((word) => /\d/.test(word));
  if (!numbers.every((n) => found.some((w) => w.word === n))) return null;
  return { at: found[0].at, to: found[found.length - 1].to, match: "fuzzy" };
}

export function findQuote(request: string, quote: string): Quote | null {
  const { out, starts, ends } = normalise(request);
  const wanted = normalise(quote).out.trim();
  if (!hasWord(wanted)) return null;

  const whole = findExact(out, wanted, 0);
  const spans: Span[] = whole ? [whole] : [];
  if (!whole) {
    // "A ... B" is two passages stitched together: each must be found, in order.
    for (const part of wanted.split(/\.{3,}/).map((p) => p.trim()).filter(hasWord)) {
      const from = spans.at(-1)?.to ?? 0;
      const span = findExact(out, part, from) ?? findFuzzy(out, part, from);
      if (!span) return null;
      spans.push(span);
    }
  }

  // Passages far apart would drag everything between them into the quote, so keep the longest.
  const farApart = spans.some((s, i) => i > 0 && s.at - spans[i - 1].to > MAX_GAP);
  const kept = farApart ? [spans.reduce((a, b) => (b.to - b.at > a.to - a.at ? b : a))] : spans;

  const start = starts[kept[0].at];
  const end = ends[kept[kept.length - 1].to - 1];
  const match = kept.every((s) => s.match === "exact") ? "exact" : "fuzzy";
  // Always the client's own characters, never the model's version.
  return { text: request.slice(start, end), start, end, match, source: "request" };
}

/** Checks every quote, then applies the grounding rules. */
export function verifyItems(request: string, items: ModelOutput["items"]): Item[] {
  const vague = detectVague(request);
  // No quote at all is the AI saying "not mentioned", not a made-up quote. The checklist covers it.
  const checked: Item[] = items.filter((item) => hasWord(item.quote)).map(({ quote: claimed, ...item }, i) => {
    const base = { ...item, id: `ai-${i}`, origin: "ai" as const };
    const quote = findQuote(request, claimed);
    if (quote) return ground({ ...base, quote }, vague, request);
    return {
      ...base,
      label: "missing" as const,
      reason: "The AI's quote was not found in your request",
      rejectedQuote: claimed,
    };
  });
  return [...checked, ...mentionedAssets(request, checked)];
}

// The AI can fold "our logo is ready" into another point, and the checklist would then say no
// logo is mentioned. A mention in the text is shown instead, for the user to check.
const ASSETS = /\b(?:logos?|brand (?:colou?rs?|guidelines|assets|kit)|fonts?)\b/i;

function mentionedAssets(request: string, items: Item[]): Item[] {
  if (items.some((item) => item.decision === "brand_assets" && item.quote)) return [];
  const sentence = request.match(/[^.!?\n]+/g)?.find((part) => ASSETS.test(part))?.trim();
  const quote = sentence && findQuote(request, sentence.slice(0, 300));
  if (!quote) return [];
  return [
    {
      id: "ai-assets",
      decision: "brand_assets",
      label: "unclear",
      summary: "",
      reason: "Mentioned in your request: check what you will get",
      quote,
      origin: "ai",
    },
  ];
}
