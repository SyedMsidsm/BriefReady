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

export function loadDrafts(): Draft[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((d: Partial<Draft>) => d?.sent?.text && d.report?.items) : [];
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

export function clearDrafts() {
  store([]);
}
