// Plain text and Markdown for copying.
import { CHECKLISTS } from "./checklist";
import { decisionName, PROJECT_NAMES } from "./names";
import type { Analysis, DecisionKey, ProjectType, Question, Report } from "./schema";

/** Every decision the brief should show, whether or not it has been confirmed. */
export function briefDecisions(projectType: ProjectType, brief: Analysis["brief"]): DecisionKey[] {
  return [...new Set([...CHECKLISTS[projectType], ...(Object.keys(brief) as DecisionKey[])])];
}

export function questionsText(questions: Question[]) {
  return questions
    .filter((q) => q.text.trim())
    .map((q, i) => `${i + 1}. ${q.text.trim()}`)
    .join("\n");
}

export function briefText({ projectType, brief, deliverables, assumptions = [] }: Report, markdown = false) {
  const fields = briefDecisions(projectType, brief).map((decision) => {
    const name = decisionName(decision, projectType);
    const value = brief[decision]?.trim() || "To be confirmed";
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

export function bothText(report: Report, questions: Question[], markdown = false) {
  const asked = questionsText(questions);
  const heading = markdown ? "## Questions\n\n" : "QUESTIONS\n";
  return [briefText(report, markdown), asked && heading + asked].filter(Boolean).join("\n\n");
}
