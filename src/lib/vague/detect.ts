// Finds vague wording with rules only, no AI (SPEC F4). Runs in the browser and on the server.
import type { VagueHit } from "../schema";
import { LEXICON } from "./lexicon";

const rules = LEXICON.flatMap(({ terms, ...info }) =>
  terms.map((term) => ({
    ...info,
    regex: new RegExp(`(?<!\\w)(?:${term.replaceAll(" ", "\\s+")})(?!\\w)`, "gi"),
  })),
);

const screenWords = /\b(?:mobiles?|desktops?|screens?|devices?)\b/i;

/** "Responsive on mobile" is a clear requirement; "make it responsive" is not. */
function isAboutScreens(text: string, start: number, end: number) {
  // Look 40 characters each way, without leaving the sentence.
  const before = text.slice(Math.max(0, start - 40), start).split(/[.!?\n]/).at(-1)!;
  const after = text.slice(end, end + 40).split(/[.!?\n]/)[0];
  return screenWords.test(before) || screenWords.test(after);
}

/** Hits are in reading order and never overlap; the longest term wins. */
export function detectVague(text: string): VagueHit[] {
  const hits: VagueHit[] = rules.flatMap(({ regex, category, reason, question }) =>
    Array.from(text.matchAll(regex), (m) => ({
      term: m[0],
      start: m.index,
      end: m.index + m[0].length,
      category,
      reason,
      question,
    })),
  );
  hits.sort((a, b) => a.start - b.start || b.end - a.end);

  let covered = 0;
  return hits.filter((hit) => {
    if (hit.start < covered) return false;
    if (/^responsive/i.test(hit.term) && isAboutScreens(text, hit.start, hit.end)) return false;
    covered = hit.end;
    return true;
  });
}
