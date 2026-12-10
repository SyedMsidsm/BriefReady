import { beforeEach, expect, test, vi } from "vitest";
import { clearDrafts, deleteDraft, loadDrafts, saveDraft, type Draft } from "../../src/lib/drafts";

const stored = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
});
beforeEach(() => stored.clear());

const draft = (id: string): Draft => ({
  id,
  savedAt: "2026-12-10T10:00:00Z",
  sent: { text: `Request ${id}`, masked: [{ kind: "email", value: "priya@example.com" }], vague: [] },
  report: { projectType: "general", items: [], brief: {}, deliverables: [], questions: [], meta: { aiUsed: true, quotesChecked: 0 } },
});

test("keeps the newest 10, and saving again replaces rather than repeats", () => {
  for (let i = 1; i <= 12; i++) saveDraft(draft(String(i)));
  saveDraft(draft("5"));
  expect(loadDrafts().map((d) => d.id)).toEqual(["5", "12", "11", "10", "9", "8", "7", "6", "4", "3"]);
});

test("never writes the masked contact details", () => {
  saveDraft(draft("1"));
  expect([...stored.values()].join()).not.toContain("priya@example.com");
});

test("deletes one, or all", () => {
  saveDraft(draft("1"));
  saveDraft(draft("2"));
  deleteDraft("1");
  expect(loadDrafts().map((d) => d.id)).toEqual(["2"]);
  clearDrafts();
  expect(loadDrafts()).toEqual([]);
});

test("ignores damaged storage", () => {
  stored.set("briefready.drafts", "{not json");
  expect(loadDrafts()).toEqual([]);
  stored.set("briefready.drafts", '[null, {"id": "x"}]');
  expect(loadDrafts()).toEqual([]);
});
