// What a judge does to break it: nothing typed is lost, nothing damaged crashes (round3-plan part 5).
import { describe, expect, test, vi } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { loadDrafts } from "../../src/lib/drafts";
import { changeType, keepEdits, removeItem, restoreItem } from "../../src/lib/edit";
import { isRequest } from "../../src/lib/language";
import { applyReply } from "../../src/lib/reply";
import type { Report } from "../../src/lib/schema";

const fresh = (): Report => ({
  projectType: "website",
  ...assemble("website", [], [], "We need a website."),
  meta: { aiUsed: true, quotesChecked: 0 },
});
const missing = (r: Report, decision: string) => r.items.find((i) => i.decision === decision);

describe("removed points", () => {
  test("stay removed when the project type changes", () => {
    const gone = removeItem(fresh(), missing(fresh(), "budget")!.id, []);
    const changed = changeType(gone, "mobile_app", []);
    expect(missing(changed, "budget")).toBeUndefined();
    expect(changed.questions.some((q) => q.decision === "budget")).toBe(false);
  });

  test("Undo brings back that point alone, and keeps what was typed since", () => {
    const start = fresh();
    const id = missing(start, "budget")!.id;
    const later = { ...removeItem(start, id, []), brief: { deadline: "1 May" }, assumptions: ["Mine"] };
    const back = restoreItem(later, start, id, []);
    expect(missing(back, "budget")).toBeDefined();
    expect(back.questions.some((q) => q.decision === "budget")).toBe(true);
    expect(back.brief.deadline).toBe("1 May");
    expect(back.assumptions).toEqual(["Mine"]);
    expect(missing(changeType(back, "mobile_app", []), "budget")).toBeDefined();
  });
});

test("Retry keeps typed fields, assumptions and the reply's answers", () => {
  const old = applyReply(fresh(), "1b", []).report;
  const mine = { ...old, brief: { ...old.brief, budget: "Typed by me" }, assumptions: ["Mine"] };
  const after = keepEdits(mine, fresh(), []);
  expect(after.brief.budget).toBe("Typed by me");
  expect(after.assumptions).toEqual(["Mine"]);
  expect(after.reply).toBe("1b");
  expect(after.items.filter((i) => i.origin === "reply")).toHaveLength(1);
  expect(after.brief.revisions).toBe(old.brief.revisions);
});

test.each(["!!!!!!!!!!!!!!!!!!!!!!!!!", "12345678901234567890 123", "????????? ....... -------- ok"])(
  "%j is not a request",
  (text) => expect(isRequest(text)).toBe(false),
);
test("a short plain request is one", () => expect(isRequest("need a logo for my cafe")).toBe(true));

test("damaged saved results are left out, good ones kept", () => {
  const good = {
    id: "1",
    savedAt: "2026-12-17T00:00:00Z",
    sent: { text: "A request", masked: [], vague: [] },
    report: fresh(),
  };
  const bad = [
    null,
    5,
    { ...good, sent: { text: "x" } },
    { ...good, report: { ...good.report, items: [null] } },
    { ...good, report: { ...good.report, questions: undefined } },
    { ...good, report: { ...good.report, meta: undefined } },
    { ...good, report: { ...good.report, projectType: "nonsense" } },
    { ...good, report: { ...good.report, items: [{ id: "a", decision: "budget", label: "sure" }] } },
  ];
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify([...bad, good]) });
  expect(loadDrafts().map((d) => d.id)).toEqual(["1"]);
  vi.unstubAllGlobals();
});
