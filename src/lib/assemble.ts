// Everything code derives from the verified items. Runs on the server, and in the browser
// if the server can't be reached.
import { buildBrief, buildDeliverables } from "./brief";
import { addMissing } from "./checklist";
import { findConflicts, plainFacts, withConflicts } from "./conflicts";
import { buildQuestions } from "./questions";
import type { DecisionKey, Item, ProjectType, VagueHit } from "./schema";

// The AI sometimes adds a point the client never raised ("No deadline mentioned") and pins an
// unrelated sentence on it. For these decisions the quoted words have to be about the subject.
const ABOUT: Partial<Record<DecisionKey, RegExp>> = {
  // A sign-off ("Thanks, Priya") doesn't name an approver.
  approver: /approv|decid|decision|sign(?:s|ed)?[ -]off|final say|review/i,
  // A mention of text doesn't say who has it.
  content_owner:
    /\b(?:suppl|provid|send|shar|giv|writ|creat|licen[cs]|placeholder|upload|attach|handl|prepar)\w*|\b(?:have|has|ready)\b/i,
  deadline: new RegExp(
    "\\b(?:dead ?lines?|time ?lines?|time ?frames?|timing|turn ?around|schedul\\w*|how long|(?:completion|delivery) time|" +
      "asap|urgent\\w*|immediate\\w*|right away|soon\\w*|quick\\w*|fast|rush\\w*|" +
      "date|today|tonight|tomorrow|weekend|weeks?|months?|days|hours|\\d+[\\s-]*(?:day|hour|week|month)s?|" +
      "(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|june|july|august|" +
      "september|october|november|december|may \\d+|\\d+ may|\\d+(?:st|nd|rd|th)|" +
      "(?:by|before) (?:the )?end|(?:it|this|site|app|live|ready|done|finished|launch\\w*) (?:by|before))\\b",
    "i",
  ),
  revisions: new RegExp(
    "\\b(?:revis\\w*|chang\\w*|amend\\w*|correct\\w*|fix\\w*|bugs?|tweak\\w*|iterat\\w*|rounds?|" +
      "feedback|adjust\\w*|modif\\w*|rework\\w*|refine\\w*|warranty|post[- ]launch|(?:ongoing|free) support|" +
      "until (?:i|we)\\b[^.]{0,20}(?:happy|satisfied))\\b",
    "i",
  ),
};
// No word list covers every way of giving a date or a change policy ("15/01", "unlimited edits"),
// so for those two the AI's summary also has to admit there was nothing.
const SAYS_NOTHING =
  /\bno\b[^.;,]*\b(?:mention\w*|specified|stated|provided|given|defined|details)\b|\bnot (?:\w+ )?(?:mentioned|specified|stated|addressed|defined|provided|given)\b/i;

function offTopic({ decision, quote, summary }: Item) {
  if (!quote || ABOUT[decision]?.test(quote.text) !== false) return false;
  return decision === "deadline" || decision === "revisions" ? SAYS_NOTHING.test(summary) : true;
}

/** `aiItems` is null when the AI didn't answer. */
export function assemble(projectType: ProjectType, aiItems: Item[] | null, vague: VagueHit[], text = "") {
  const onTopic = (aiItems ?? []).filter((item) => !offTopic(item));
  const found = withConflicts(plainFacts(onTopic, text), findConflicts(text));
  const items = addMissing(projectType, found, aiItems !== null);
  return {
    items,
    brief: buildBrief(items),
    deliverables: buildDeliverables(items, projectType),
    questions: buildQuestions(items, vague, projectType),
  };
}
