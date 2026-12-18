import { describe, expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { changeType, relabel, removeItem } from "../../src/lib/edit";
import { briefText } from "../../src/lib/export";
import type { Item, Report } from "../../src/lib/schema";

const quoted = (id: string, decision: Item["decision"], label: Item["label"], text: string): Item => ({
  id,
  decision,
  label,
  summary: "",
  reason: "r",
  origin: "ai",
  quote: { text, start: 0, end: text.length, match: "exact", source: "request" },
});

const report = (): Report => ({
  projectType: "website",
  ...assemble("website", [quoted("a", "budget", "confirmed", "Budget is $600")], []),
  meta: { aiUsed: true, quotesChecked: 1 },
});

const has = (r: Report, decision: string) => r.items.some((i) => i.decision === decision);
const asks = (r: Report, decision: string) => r.questions.some((q) => q.decision === decision);

test("changing the project type reloads the checklist and keeps what was found", () => {
  const app = changeType(report(), "mobile_app", []);
  expect(app.projectType).toBe("mobile_app");
  expect(has(app, "platforms")).toBe(true);
  expect(asks(app, "platforms")).toBe(true);
  expect(app.brief.budget).toBe("Budget is $600");
  expect(has(changeType(app, "general", []), "platforms")).toBe(false);
});

test("typed and deleted things survive a change", () => {
  const start = report();
  const [first, second] = start.questions;
  const mine: Report = {
    ...start,
    brief: { ...start.brief, deadline: "1 February" },
    questions: [{ ...first, text: "My own question?" }, ...start.questions.slice(2)],
  };
  const app = changeType(mine, "mobile_app", []);
  expect(app.brief.deadline).toBe("1 February");
  expect(app.questions.find((q) => q.id === first.id)?.text).toBe("My own question?");
  expect(app.questions.some((q) => q.id === second.id)).toBe(false);
});

describe("relabelling and removing", () => {
  test("Unclear takes the point out of the brief and asks about it, and back again", () => {
    const unclear = relabel(report(), "a", "unclear", []);
    expect(unclear.brief.budget).toBeUndefined();
    expect(asks(unclear, "budget")).toBe(true);
    const confirmed = relabel(unclear, "a", "confirmed", []);
    expect(confirmed.brief.budget).toBe("Budget is $600");
    expect(asks(confirmed, "budget")).toBe(false);
  });

  test("a point without a quote can't be Confirmed", () => {
    const same = relabel(report(), "missing-deadline", "confirmed", []);
    expect(same.items.find((i) => i.id === "missing-deadline")?.label).toBe("missing");
  });

  test("removing a quoted point leaves the decision Missing", () => {
    const without = removeItem(report(), "a", []);
    expect(without.items.find((i) => i.decision === "budget")?.label).toBe("missing");
    expect(without.brief.budget).toBeUndefined();
  });

  test("removing a Missing point drops it and its question", () => {
    const without = removeItem(report(), "missing-approver", []);
    expect(has(without, "approver")).toBe(false);
    expect(asks(without, "approver")).toBe(false);
  });
});

test("assumptions are copied apart from the brief", () => {
  const text = briefText({ ...report(), assumptions: ["Client supplies photos", "  "] });
  expect(text).toContain("ASSUMPTIONS (NOT CONFIRMED BY THE CLIENT)\n- Client supplies photos");
  expect(briefText(report())).not.toContain("ASSUMPTIONS");
});

test("a price the user typed for a point the client hasn't confirmed is not copied as agreed", () => {
  const start = report();
  const typed = { ...start, brief: { ...start.brief, budget: "Fee now agreed at $875" } };
  // Still confirmed: the user's rewording of the client's own point is plain.
  expect(briefText(typed)).toContain("Budget: Fee now agreed at $875\n");
  const unclear = relabel(typed, "a", "unclear", []);
  const text = briefText(unclear);
  expect(text).toContain("Budget: Fee now agreed at $875 (added by you, not confirmed by the client)");
  expect(briefText(unclear, true)).toContain("**Budget:** Fee now agreed at $875 (added by you, not confirmed by the client)");
  expect(briefText(removeItem(typed, "a", []))).toContain("not confirmed by the client)");
});
