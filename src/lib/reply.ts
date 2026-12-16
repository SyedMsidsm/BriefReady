// The client's answer codes ("1b, 2a") put into the report. Code rules only, so it works with
// the AI down.
import { withItems } from "./edit";
import { questionsText } from "./export";
import { againstRequest, withConflicts } from "./conflicts";
import { decisionName } from "./names";
import { isOpenChoice } from "./questions";
import type { Asked, Item, Label, Question, Report, VagueHit } from "./schema";
import { detectVague } from "./vague/detect";
import type { Answer } from "./verify/reply";

export type { Answer };

/** The list as the client received it, so codes still match after it is reordered or edited. */
export const asSent = (questions: Question[], choices: boolean): Question[] =>
  questions
    .filter((q) => q.text.trim())
    .map((q) => ({ ...q, options: choices ? (q.options ?? []).map((o) => o.trim()).filter(Boolean) : [] }));

export interface Code {
  number: number;
  letter: string;
  text?: string; // written after the code, as in "2d: three rounds"
}

// "1b", "1-b", "1) b". Not "3d render" or "2a.m.": the whole line has to be codes.
const CODE = /^[\s,;&/]*(?:and\s+)?(\d{1,2})\s?[-.)]?\s?([a-z])(?![a-z]|\.[a-z])/i;
const TEXT_AFTER = /^\s*(?::|\s[-–—]\s|\()\s*/;
const NEXT_CODE = /[,;]\s*(?=\d{1,2}\s?[-.)]?\s?[a-z](?![a-z]))/i;
const GREETING = /^(?:(?:hi|hey|hello|ok(?:ay)?|sure|yes|answers?)\b[\s,!:.-]*)+/i;
const SIGN_OFF = /^[\s,.;!]*(?:thanks|thank you|cheers|please)?[\s.!]*$/i;

function lineCodes(line: string): Code[] | null {
  let rest = line.replace(GREETING, "");
  const codes: Code[] = [];
  for (;;) {
    const match = CODE.exec(rest);
    if (!match) break;
    const code: Code = { number: Number(match[1]), letter: match[2].toLowerCase() };
    codes.push(code);
    rest = rest.slice(match[0].length);
    const lead = TEXT_AFTER.exec(rest);
    if (!lead) continue;
    rest = rest.slice(lead[0].length);
    const next = NEXT_CODE.exec(rest);
    code.text = rest.slice(0, next?.index).replace(/[\s).]+$/, "") || undefined;
    rest = next ? rest.slice(next.index) : "";
  }
  return codes.length && SIGN_OFF.test(rest) ? codes : null;
}

/**
 * Clients often send our own message back. Our lines go, and our question text inside a line,
 * before anything is read: "1 round" from our list must not count as their answer.
 */
export function cleanReply(reply: string, sent: Question[]) {
  const message = new Set(questionsText(sent).split("\n").map((line) => line.trim()));
  return reply
    .split("\n")
    .map((line) => {
      const bare = line.replace(/^[>\s]+/, "").trim();
      if (bare.startsWith("Reply with the letters") || message.has(bare.replace(/^- /, ""))) return "";
      const asked = sent.find((q) => bare.includes(q.text.trim()));
      return asked ? bare.replace(asked.text.trim(), "").replace(/^\s*\d+[.)]\s*/, "").trim() : line;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The codes in a reply, and whether it also holds text that wasn't read. */
export function readCodes(reply: string, sent: Question[]) {
  const codes: Code[] = [];
  let other = false;
  for (const line of cleanReply(reply, sent).split("\n")) {
    if (!line.trim()) continue;
    const found = lineCodes(line.replace(/^[>\s]+/, ""));
    if (found) codes.push(...found);
    else other = true;
  }
  return { codes, other };
}

/**
 * The questions the AI is asked about: the list that was sent, plus any other open one, minus
 * those already settled or answered by a code. Codes keep their numbers.
 */
export function openQuestions(report: Report, reply: string) {
  const sent = report.sentList ?? asSent(report.questions, true);
  const coded = new Set(readCodes(reply, sent).codes.map((c) => c.number));
  const unsent = report.questions.filter((q) => q.text.trim() && !sent.some((s) => s.id === q.id));
  return [...sent, ...unsent].flatMap((question, at): (Asked & { id: string })[] => {
    const id = question.id.replace(/^q-/, "");
    const item = report.items.find((i) => i.id === id || i.id === `reply-${id}`);
    const settled = item ? item.label === "confirmed" : !question.id.startsWith("q-vague-");
    if (settled || coded.has(at + 1)) return [];
    return [{ id: question.id, number: at + 1, decision: question.decision, text: question.text.trim().slice(0, 600) }];
  });
}

interface Pick {
  answer: string;
  label: "confirmed" | "unclear";
  reason: string;
  written: string; // how the reply put it, for messages
  start: number;
  end: number;
}

const WORDS: Record<Label, string> = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing" };
// Here the choice alone loses what was asked about, so the client's earlier words stay with it.
const KEEP_QUOTE = ["features", "definition_of_done", "other"];

/**
 * `answers` are the AI's checked answers from the free text. `report` comes back unchanged (the
 * same object) when the reply adds nothing.
 */
export function applyReply(report: Report, text: string, vague: VagueHit[], answers: (Answer & { id?: string })[] = []) {
  const sent = report.sentList ?? asSent(report.questions, true);
  const { codes } = readCodes(text, sent);
  const changes: string[] = [];
  const base = report.reply ? `${report.reply}\n\n` : "";
  let items = report.items;
  const list = [...sent, ...report.questions.filter((q) => q.text.trim() && !sent.some((s) => s.id === q.id))];
  const answered = new Set<string>();
  let repeated = 0;
  let cursor = 0;

  /** Puts one answer on its point. */
  function put(number: number, question: Question, pick: Pick) {
    const { answer, label, reason, written, start, end } = pick;
    // A vague phrase that stays vague adds nothing to a point we don't have.
    if (label === "unclear" && question.id.startsWith("q-vague-")) {
      changes.push(`${written}: still unclear (${answer}).`);
      return;
    }
    const id = question.id.replace(/^q-/, "");
    const current = items.find((i) => i.id === id);
    const loose = question.id.startsWith("q-vague-");
    if (!current && !loose) {
      // Already answered, or removed by the user since the list was sent.
      const earlier = items.find((i) => i.id === `reply-${id}`);
      if (!earlier) changes.push(`${written}: that point is no longer in the list.`);
      return;
    }

    const was = current?.was ?? (current && { label: current.label, quote: current.quote, conflict: current.conflict });
    const word = /“([^”]+)”/.exec(question.text)?.[1];
    const asked = was?.quote?.text ?? word;
    const summary = asked && KEEP_QUOTE.includes(question.decision) ? `${asked}: ${answer}` : answer;
    const done = current ?? items.find((i) => i.id === `reply-${id}`);
    if (done?.origin === "reply" && done.summary === summary) {
      repeated++;
      return;
    }
    const next: Item = {
      id: current ? id : `reply-${id}`,
      decision: question.decision,
      label,
      summary,
      reason,
      origin: "reply",
      quote: {
        text: text.slice(start, end),
        start: base.length + start,
        end: base.length + end,
        match: "exact",
        source: "reply",
      },
      was,
    };
    items = current ? items.map((i) => (i === current ? next : i)) : [...items, next];
    if (next.label === "confirmed") answered.add(question.id);
    const name = loose ? `“${word ?? "vague wording"}”` : decisionName(question.decision, report.projectType);
    const from = current ? WORDS[current.label] : "Unclear";
    changes.push(`${name}: ${from} → ${WORDS[next.label]} (${answer})`);
  }

  for (const number of [...new Set(codes.map((c) => c.number))]) {
    const mine = codes.filter((c) => c.number === number);
    const { letter, text: typed } = mine[0];
    const question = sent[number - 1];
    const written = `${number}${letter}`;
    if (!question) {
      changes.push(`${written}: there is no question ${number} in the list you sent.`);
      continue;
    }
    if (mine.some((c) => c.letter !== letter)) {
      changes.push(`Question ${number} stays open: two different answers.`);
      continue;
    }
    const options = question.options ?? [];
    const at = letter.charCodeAt(0) - 97;
    if (!options.length) {
      changes.push(`${written}: question ${number} was sent with no choices.`);
      continue;
    }
    if (at > options.length) {
      changes.push(`${written}: question ${number} has no choice ${letter}.`);
      continue;
    }
    const isOther = at === options.length;
    if (isOther && !typed) {
      changes.push(`Question ${number} stays open: write the answer after the letter, as in "${written}: ...".`);
      continue;
    }
    const choice = isOther ? typed! : options[at];
    if (!isOther && isOpenChoice(choice)) {
      changes.push(`Question ${number} stays open: the client picked "${choice}".`);
      continue;
    }
    const answer = !isOther && typed ? `${choice} (${typed})` : choice;
    // Where the code sits in the reply, so it can be shown and underlined there.
    const found = text.slice(cursor).search(new RegExp(`${number}\\s?[-.)]?\\s?${letter}`, "i"));
    const start = cursor + Math.max(0, found);
    const length = new RegExp(`^${number}\\s?[-.)]?\\s?${letter}`, "i").exec(text.slice(start))?.[0].length ?? 0;
    cursor = start + length;
    const hedged = detectVague(typed ?? "").some((v) => v.category === "Hedges" || v.category === "Quantity");
    put(number, question, {
      answer,
      label: hedged ? "unclear" : "confirmed",
      reason: `The client picked “${answer}”`,
      written,
      start,
      end: cursor,
    });
  }

  for (const { id, number, label, quote } of answers) {
    const question = id ? list.find((q) => q.id === id) : list[number - 1];
    if (!question) continue;
    put(number, question, {
      answer: quote.text,
      label,
      reason: `The client wrote “${quote.text}”`,
      written: `Question ${number}`,
      start: quote.start,
      end: quote.end,
    });
  }

  if (!codes.length && !answers.length) changes.push("No answers found in the reply. Codes look like 1b, 2a.");

  // What the reply says against what the request had settled.
  const clashes = againstRequest(items, text).map(({ decision, quotes: [mine, theirs] }) => {
    changes.push(`${decisionName(decision, report.projectType)}: you now have two answers, “${mine.text}” and “${theirs.text}”.`);
    return { decision, quotes: [mine, { ...theirs, start: base.length + theirs.start, end: base.length + theirs.end }] };
  });
  if (clashes.length) items = withConflicts(items, clashes);

  if (items === report.items) {
    if (repeated) changes.unshift("Nothing new: these answers are already in.");
    return { report, changes, changed: false };
  }
  const updated = withItems(report, items, vague);
  return {
    report: {
      ...updated,
      questions: updated.questions.filter((q) => !answered.has(q.id)),
      sentList: sent,
      reply: base + text,
    },
    changes,
    changed: true,
  };
}
