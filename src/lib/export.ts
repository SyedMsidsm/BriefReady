// Plain text and Markdown for copying.
import { buildBrief } from "./brief";
import { CHECKLISTS } from "./checklist";
import { decisionName, PROJECT_NAMES } from "./names";
import type { Analysis, DecisionKey, ProjectType, Question, Report } from "./schema";

/** Every decision the brief should show, whether or not it has been confirmed. */
export function briefDecisions(projectType: ProjectType, brief: Analysis["brief"]): DecisionKey[] {
  return [...new Set([...CHECKLISTS[projectType], ...(Object.keys(brief) as DecisionKey[])])];
}

const letter = (index: number) => String.fromCharCode(97 + index);

/** The message for the client: numbered questions, lettered choices and how to answer in one line. */
export function questionsText(questions: Question[], { choices = true, markdown = false, opening = true } = {}) {
  const asked = questions.filter((q) => q.text.trim());
  if (!asked.length) return "";
  const example: string[] = [];
  const blocks = asked.map((question, i) => {
    const title = `${i + 1}. ${question.text.trim()}`;
    const options = choices ? (question.options ?? []).map((o) => o.trim()).filter(Boolean) : [];
    if (!options.length) return title;
    if (example.length < 3) example.push(`${i + 1}${"bac"[example.length]}`);
    const lines = [...options, "Other"].map((o, at) => `   ${markdown ? "- " : ""}${letter(at)}) ${o}`);
    return [title, ...lines].join("\n");
  });
  return [
    opening ? "A few quick questions before I start:" : "",
    // A blank line between questions only when they have choices under them.
    blocks.join(example.length ? "\n\n" : "\n"),
    example.length ? `Reply with the letters, for example: ${example.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export const NOT_CONFIRMED = "(added by you, not confirmed by the client)";

export function briefText({ projectType, brief, items, deliverables, assumptions = [] }: Report, markdown = false) {
  const confirmed = buildBrief(items);
  const fields = briefDecisions(projectType, brief).map((decision) => {
    const name = decisionName(decision, projectType);
    const typed = brief[decision]?.trim();
    // Something the user wrote, for a point the client has not confirmed, is not shown as agreed.
    const value = typed ? (confirmed[decision] ? typed : `${typed} ${NOT_CONFIRMED}`) : "To be confirmed";
    return markdown ? `- **${name}:** ${value}` : `${name}: ${value}`;
  });
  const list = deliverables
    .filter((d) => d.text.trim())
    .map((d) => (markdown ? `- [${d.done ? "x" : " "}] ${d.text.trim()}` : `- ${d.text.trim()}`));
  const guesses = assumptions.filter((a) => a.trim()).map((a) => `- ${a.trim()}`);
  const guessTitle = "Assumptions (not confirmed by the client)";
  const type = PROJECT_NAMES[projectType];
  return [
    markdown ? `# Project brief: ${type}` : `PROJECT BRIEF: ${type}`,
    fields.join("\n"),
    list.length ? `${markdown ? "## Deliverables\n\n" : "DELIVERABLES\n"}${list.join("\n")}` : "",
    guesses.length ? `${markdown ? `## ${guessTitle}\n\n` : `${guessTitle.toUpperCase()}\n`}${guesses.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function bothText(report: Report, questions: Question[], markdown = false, choices = true) {
  const asked = questionsText(questions, { choices, markdown, opening: false });
  const heading = markdown ? "## Questions\n\n" : "QUESTIONS\n";
  return [briefText(report, markdown), asked && heading + asked].filter(Boolean).join("\n\n");
}
