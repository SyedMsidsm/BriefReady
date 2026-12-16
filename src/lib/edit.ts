// The user's corrections: another project type, another label, or a point taken out.
// Brief, deliverables and questions follow, without losing anything the user typed.
import { buildBrief, buildDeliverables } from "./brief";
import { addMissing, CHECKLISTS } from "./checklist";
import { buildQuestions } from "./questions";
import type { DecisionKey, Item, ProjectType, Report, VagueHit } from "./schema";

export function withItems(report: Report, items: Item[], vague: VagueHit[], type = report.projectType): Report {
  // Brief: a field the user changed stays as they left it.
  const was = buildBrief(report.items);
  const now = buildBrief(items);
  const brief = { ...report.brief };
  for (const key of Object.keys({ ...was, ...now }) as DecisionKey[]) {
    if ((report.brief[key] ?? "") !== (was[key] ?? "")) continue;
    if (now[key]) brief[key] = now[key];
    else delete brief[key];
  }

  // Deliverables: only the lines that no longer apply go, and only new ones are added.
  const oldLines = new Set(buildDeliverables(report.items, report.projectType).map((d) => d.text));
  const newLines = buildDeliverables(items, type);
  const stillThere = new Set(newLines.map((d) => d.text));
  const deliverables = [
    ...report.deliverables.filter((d) => !oldLines.has(d.text) || stillThere.has(d.text)),
    ...newLines.filter((d) => !oldLines.has(d.text)),
  ];

  // Questions: the user's wording, choices, order and deletions are kept.
  const before = new Map(buildQuestions(report.items, vague, report.projectType).map((q) => [q.id, q]));
  const after = buildQuestions(items, vague, type);
  const byId = new Map(after.map((q) => [q.id, q]));
  const questions = report.questions.flatMap((mine) => {
    const old = before.get(mine.id);
    if (!old) return [mine];
    const fresh = byId.get(mine.id);
    if (!fresh) return [];
    // A result saved before choices existed has none, so it takes the new ones.
    const ownChoices = mine.options && mine.options.join("\n") !== old.options?.join("\n");
    return [
      { ...fresh, text: mine.text === old.text ? fresh.text : mine.text, options: ownChoices ? mine.options : fresh.options },
    ];
  });
  for (const added of after.filter((q) => !before.has(q.id))) {
    const at = questions.findIndex((q) => q.priority > added.priority);
    questions.splice(at === -1 ? questions.length : at, 0, added);
  }

  return { ...report, projectType: type, items, brief, deliverables, questions };
}

export function changeType(report: Report, projectType: ProjectType, vague: VagueHit[]): Report {
  const found = report.items.filter((item) => item.origin !== "checklist");
  const items = addMissing(projectType, found, report.meta.aiUsed);
  return withItems(report, items, vague, projectType);
}

/** Only a point that quotes the client can be Confirmed or Unclear. */
export function relabel(report: Report, id: string, label: "confirmed" | "unclear", vague: VagueHit[]): Report {
  const items = report.items.map((item) =>
    item.id === id && item.quote && !item.conflict ? { ...item, label, reason: `You marked this ${label}` } : item,
  );
  return withItems(report, items, vague);
}

/** Removing a quoted point leaves its decision Missing; removing a Missing one drops it. */
export function removeItem(report: Report, id: string, vague: VagueHit[]): Report {
  const gone = report.items.find((item) => item.id === id);
  if (!gone) return report;
  let items = report.items.filter((item) => item !== gone);
  const { decision } = gone;
  if (gone.quote && CHECKLISTS[report.projectType].includes(decision) && !items.some((i) => i.decision === decision)) {
    const missing = addMissing(report.projectType, [], true).find((i) => i.decision === decision)!;
    items = [...items, missing];
  }
  return withItems(report, items, vague);
}
