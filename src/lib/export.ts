import type { DecisionKey, Item, Label, VagueHit } from "./schema";

export const DECISION_NAMES: Record<DecisionKey, string> = {
  pages_screens: "Pages or screens",
  features: "Features",
  content_owner: "Content",
  deadline: "Deadline",
  budget: "Budget",
  revisions: "Revisions",
  definition_of_done: "Definition of done",
  platforms: "Platforms",
  hosting_setup: "Hosting and setup",
  brand_assets: "Brand assets",
  approver: "Approval",
  other: "Other",
};

export const LABELS: Label[] = ["confirmed", "unclear", "missing"];

/** One question per vague word, however often it appears. */
export function vagueByWord(vague: VagueHit[]) {
  return [...new Map(vague.map((hit) => [hit.term.toLowerCase(), hit])).values()];
}

export function toPlainText(items: Item[], vague: VagueHit[]) {
  const sections = LABELS.map((label) => {
    const lines = items
      .filter((item) => item.label === label)
      .map((item) =>
        // Without a verified quote, the AI's summary is not passed on.
        item.quote
          ? `- ${DECISION_NAMES[item.decision]}: ${item.summary} (client: "${item.quote.text}")`
          : `- ${DECISION_NAMES[item.decision]}: to be confirmed`,
      );
    return lines.length ? `${label.toUpperCase()}\n${lines.join("\n")}` : "";
  });
  const questions = vagueByWord(vague).map((hit) => `- You said "${hit.term}". ${hit.question}`);
  if (questions.length) sections.push(`QUESTIONS\n${questions.join("\n")}`);
  return sections.filter(Boolean).join("\n\n");
}
