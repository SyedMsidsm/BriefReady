// The core guarantee (SPEC section 6): code, not the AI, finds each quote in the request.
// Basic version: exact match after normalising. Fuzzy and stitched quotes come in Part 4.
import type { Item, ModelOutput, Quote } from "../schema";

/** Normalises text, remembering which original characters each new character came from. */
function normalise(text: string) {
  let out = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  for (const char of text) {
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

const isWordChar = (char = "") => /[\p{L}\p{N}]/u.test(char);

export function findQuote(request: string, quote: string): Quote | null {
  const { out, starts, ends } = normalise(request);
  const wanted = normalise(quote).out.trimEnd();
  if (!wanted) return null;

  for (let at = out.indexOf(wanted); at !== -1; at = out.indexOf(wanted, at + 1)) {
    const after = at + wanted.length;
    // "$500" must not be found inside "$5000".
    const cutsWord =
      (isWordChar(wanted[0]) && isWordChar(out[at - 1])) ||
      (isWordChar(wanted.at(-1)) && isWordChar(out[after]));
    if (cutsWord) continue;

    const start = starts[at];
    const end = ends[after - 1];
    // Always the client's own characters, never the model's version.
    return { text: request.slice(start, end), start, end, match: "exact", source: "request" };
  }
  return null;
}

/** An item whose quote is not in the request is downgraded to Missing. */
export function verifyItems(request: string, items: ModelOutput["items"]): Item[] {
  return items.map(({ quote: claimed, ...item }, i) => {
    const base = { ...item, id: `ai-${i}`, origin: "ai" as const };
    const quote = findQuote(request, claimed);
    if (quote) return { ...base, quote };
    return {
      ...base,
      label: "missing" as const,
      reason: "The AI's quote was not found in your request",
      rejectedQuote: claimed,
    };
  });
}
