// The AI never has the last word on a reply either: each answer's quote must be in the reply,
// an answer that puts a question off leaves it open, and the same rules can only lower trust.
import type { Asked, Quote, ReplyOutput } from "../schema";
import { detectVague } from "../vague/detect";
import { ground } from "./ground";
import { findQuote } from "./quote";

const PUT_OFF =
  /\b(?:let you know|get back to you|(?:will|i['’]ll|we['’]ll) (?:confirm|decide|check)|not (?:sure|decided|certain)|no idea|haven['’]t decided|decide (?:that )?later|to be (?:decided|confirmed)|TB[CD])\b/i;
// One point of the reply: a sentence, or a part between commas (not the comma in "15,000").
const PARTS = /(?:[^.;!?\n,]|,(?=\d))+/g;

export interface Answer {
  number: number;
  label: "confirmed" | "unclear";
  quote: Quote;
}

export function verifyReply(reply: string, asked: Asked[], claimed: ReplyOutput["answers"]) {
  const vague = detectVague(reply);
  const answers: Answer[] = [];
  const open: number[] = [];
  const seen = new Set<number>();
  let rejected = 0;

  for (const { question, label, quote: words } of claimed) {
    const about = asked.find((q) => q.number === question);
    if (!about || seen.has(question)) continue;
    seen.add(question);
    const found = findQuote(reply, words);
    if (!found) {
      rejected++;
      continue;
    }
    const quote: Quote = { ...found, source: "reply" };
    const around = Array.from(reply.matchAll(PARTS)).filter(
      (part) => part.index < quote.end && part.index + part[0].length > quote.start,
    );
    if (around.some((part) => PUT_OFF.test(part[0]))) {
      open.push(question);
      continue;
    }
    const item = ground(
      { id: "", decision: about.decision, label, summary: "", reason: "", quote, origin: "reply" },
      vague,
      reply,
    );
    answers.push({ number: question, label: item.label === "confirmed" ? "confirmed" : "unclear", quote });
  }
  return { answers, rejected, open };
}
