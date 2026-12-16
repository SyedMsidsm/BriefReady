// The last 10 analyses, kept only in this browser (SPEC F12, F20).
import type { Report, Sent } from "./schema";

export interface Draft {
  id: string;
  savedAt: string;
  sent: Sent;
  report: Report;
}

const KEY = "briefready.drafts";
const MAX_DRAFTS = 10;

const PROJECTS = ["website", "mobile_app", "design_branding", "general"];
const LABELS = ["confirmed", "unclear", "missing"];
const isText = (value: unknown) => typeof value === "string";
const every = <T>(list: unknown, ok: (entry: T) => unknown) =>
  Array.isArray(list) && list.every((entry) => entry && ok(entry as T));

/** Everything the screen reads without checking. Something edited or half-written is left out. */
function isDraft(value: unknown): value is Draft {
  const d = value as Partial<Draft> | null;
  const sent = d?.sent;
  const report = d?.report;
  return !!(
    d &&
    isText(d.id) &&
    isText(sent?.text) &&
    Array.isArray(sent?.masked) &&
    every<{ start: unknown }>(sent?.vague, (v) => typeof v.start === "number") &&
    report &&
    PROJECTS.includes(report.projectType) &&
    report.meta &&
    report.brief &&
    every<{ id: unknown; decision: unknown; label: string; quote?: { text: unknown } }>(
      report.items,
      (i) => isText(i.id) && isText(i.decision) && LABELS.includes(i.label) && (!i.quote || isText(i.quote.text)),
    ) &&
    every<{ id: unknown; text: unknown }>(report.questions, (q) => isText(q.id) && isText(q.text)) &&
    every<{ text: unknown }>(report.deliverables, (x) => isText(x.text))
  );
}

export function loadDrafts(): Draft[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isDraft) : [];
  } catch {
    return [];
  }
}

function store(drafts: Draft[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(drafts));
  } catch {
    // Storage is full or blocked. The work on screen is unaffected.
  }
}

/** Newest first. Saving a draft again replaces it. */
export function saveDraft(draft: Draft) {
  // What was masked (emails, phone numbers) is never written to disk.
  const safe = { ...draft, sent: { ...draft.sent, masked: [] } };
  store([safe, ...loadDrafts().filter((d) => d.id !== draft.id)].slice(0, MAX_DRAFTS));
}

export function deleteDraft(id: string) {
  store(loadDrafts().filter((d) => d.id !== id));
}

/** Returns what was cleared, for Undo. */
export function clearDrafts() {
  const cleared = loadDrafts();
  store([]);
  return cleared;
}

export function restoreDrafts(drafts: Draft[]) {
  store(drafts);
}
