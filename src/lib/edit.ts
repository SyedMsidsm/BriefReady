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
  const items = addMissing(projectType, found, report.meta.aiUsed).filter(
    (item) => item.origin !== "checklist" || !report.removed?.includes(item.decision),
  );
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
  if (!gone.quote) report = { ...report, removed: [...(report.removed ?? []), decision] };
  if (gone.quote && CHECKLISTS[report.projectType].includes(decision) && !items.some((i) => i.decision === decision)) {
    const missing = addMissing(report.projectType, [], true).find((i) => i.decision === decision)!;
    items = [...items, missing];
  }
  return withItems(report, items, vague);
}

/** Undoes one removal. Everything changed since stays. */
export function restoreItem(report: Report, before: Report, id: string, vague: VagueHit[]): Report {
  const at = before.items.findIndex((item) => item.id === id);
  if (at === -1 || report.items.some((item) => item.id === id)) return report;
  const gone = before.items[at];
  // The stand-in Missing line that took its place goes again.
  const items = report.items.filter((i) => i.quote || i.decision !== gone.decision);
  items.splice(at, 0, gone);
  const removed = report.removed?.filter((decision) => decision !== gone.decision);
  return withItems({ ...report, removed }, items, vague);
}

/** A new check of the same request (Retry) keeps what the user typed and what the client answered. */
export function keepEdits(old: Report, fresh: Report, vague: VagueHit[]): Report {
  const replied = old.items.filter((item) => item.origin === "reply");
  const decisions = new Set(replied.map((item) => item.decision));
  const next = replied.length
    ? withItems(fresh, [...fresh.items.filter((i) => !decisions.has(i.decision)), ...replied], vague)
    : fresh;

  const brief = { ...next.brief };
  const made = buildBrief(old.items);
  for (const key of Object.keys({ ...made, ...old.brief }) as DecisionKey[]) {
    if ((old.brief[key] ?? "") !== (made[key] ?? "")) brief[key] = old.brief[key];
  }
  const written = new Set(buildDeliverables(old.items, old.projectType).map((d) => d.text));
  const mine = old.deliverables.filter((d) => d.done || !written.has(d.text));
  const have = new Set(mine.map((d) => d.text));
  return {
    ...next,
    brief,
    deliverables: [...next.deliverables.filter((d) => !have.has(d.text)), ...mine],
    assumptions: old.assumptions,
    sentList: old.sentList,
    reply: old.reply,
    repliesRead: old.repliesRead,
  };
}
