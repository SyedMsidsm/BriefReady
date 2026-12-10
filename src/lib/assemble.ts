// Everything code derives from the verified items. Runs on the server, and in the browser
// if the server can't be reached.
import { buildBrief, buildDeliverables } from "./brief";
import { addMissing } from "./checklist";
import { buildQuestions } from "./questions";
import type { Item, ProjectType, VagueHit } from "./schema";

// The model reads a sign-off ("Thanks, Priya") as the approver, so the quote has to say so.
const ABOUT_APPROVAL = /approv|decid|decision|sign(?:s|ed)?[ -]off|final say|review/i;
const isSignOff = ({ decision, quote }: Item) =>
  decision === "approver" && !!quote && !ABOUT_APPROVAL.test(quote.text);

// It also files any mention of text under "content owner", so the quote has to say who has it.
const ABOUT_SUPPLY = /\b(?:suppl|provid|send|shar|giv|writ|creat|licen[cs]|placeholder)\w*|\b(?:have|has|ready)\b/i;
const namesNoSupplier = ({ decision, quote }: Item) =>
  decision === "content_owner" && !!quote && !ABOUT_SUPPLY.test(quote.text);

/** `aiItems` is null when the AI didn't answer. */
export function assemble(projectType: ProjectType, aiItems: Item[] | null, vague: VagueHit[]) {
  const found = (aiItems ?? []).filter((item) => !isSignOff(item) && !namesNoSupplier(item));
  const items = addMissing(projectType, found, aiItems !== null);
  return {
    items,
    brief: buildBrief(items),
    deliverables: buildDeliverables(items),
    questions: buildQuestions(items, vague),
  };
}
