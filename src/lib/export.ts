// Plain text for copying. Markdown comes in Part 7.
import { CHECKLISTS } from "./checklist";
import { DECISION_NAMES, PROJECT_NAMES } from "./names";
import type { Analysis, DecisionKey, ProjectType, Question } from "./schema";

/** Every decision the brief should show, whether or not it has been confirmed. */
export function briefDecisions(projectType: ProjectType, brief: Analysis["brief"]): DecisionKey[] {
  return [...new Set([...CHECKLISTS[projectType], ...(Object.keys(brief) as DecisionKey[])])];
}

export function questionsText(questions: Question[]) {
  return questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
}

export function briefText({ projectType, brief, deliverables }: Pick<Analysis, "projectType" | "brief" | "deliverables">) {
  const fields = briefDecisions(projectType, brief).map(
    (decision) => `${DECISION_NAMES[decision]}: ${brief[decision] ?? "To be confirmed"}`,
  );
  const list = deliverables.map((d) => `- ${d.text}`);
  return [
    `PROJECT BRIEF: ${PROJECT_NAMES[projectType]}`,
    fields.join("\n"),
    list.length ? `DELIVERABLES\n${list.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
