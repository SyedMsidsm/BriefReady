import { describe, expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { CHECKLISTS } from "../../src/lib/checklist";
import { bothText, briefText, questionsText } from "../../src/lib/export";
import { segments } from "../../src/lib/highlight";
import { detectVague } from "../../src/lib/vague/detect";
import { verifyItems } from "../../src/lib/verify/quote";

const request = "We need a modern site ASAP. Customers pay online. Budget is $600. Mail [email].";
const vague = detectVague(request);
const aiItems = verifyItems(request, [
  { decision: "features", label: "confirmed", summary: "Online payment", quote: "Customers pay online", reason: "r" },
  { decision: "budget", label: "confirmed", summary: "Budget $600", quote: "Budget is $600", reason: "r" },
  { decision: "deadline", label: "confirmed", summary: "Soon", quote: "ASAP", reason: "r" },
  { decision: "hosting_setup", label: "confirmed", summary: "Has hosting", quote: "we have hosting", reason: "r" },
]);
const report = assemble("website", aiItems, vague);

describe("checklist", () => {
  test("every decision for the project type is covered exactly once", () => {
    expect(report.items.map((i) => i.decision).sort()).toEqual([...CHECKLISTS.website].sort());
  });

  test("each Missing item says why", () => {
    const revisions = report.items.find((i) => i.decision === "revisions");
    expect(revisions).toMatchObject({ label: "missing", reason: "No number of change rounds is mentioned" });
  });

  test("without the AI nothing is claimed as not mentioned", () => {
    const { items } = assemble("general", null, vague);
    expect(items.every((i) => i.label === "missing" && i.reason.startsWith("Not checked"))).toBe(true);
  });
});

test("a sign-off is not an approver, but a real approver is kept", () => {
  const approver = (text: string) =>
    assemble("general", verifyItems(text, [{ decision: "approver", label: "confirmed", summary: "", quote: text, reason: "r" }]), [])
      .items.find((i) => i.decision === "approver")?.label;
  expect(approver("Thanks, Priya")).toBe("missing");
  expect(approver("I'll make the final decision.")).toBe("confirmed");
  expect(approver("Our manager has to sign off on it")).toBe("confirmed");
});

describe("brief", () => {
  test("holds only Confirmed details, in the client's words", () => {
    expect(report.brief).toEqual({ features: "Customers pay online", budget: "Budget is $600" });
  });

  const full = { projectType: "website" as const, ...report, meta: { aiUsed: true, quotesChecked: 4 } };

  test("copies the user's edits, as Markdown if asked", () => {
    const edited = { ...full, brief: { ...full.brief, budget: "$700, agreed by phone", features: "  " } };
    const markdown = bothText(edited, full.questions.slice(0, 1), true);
    expect(markdown).toContain("# Project brief: Website");
    expect(markdown).toContain("- **Budget:** $700, agreed by phone");
    expect(markdown).toContain("- **Features:** To be confirmed"); // emptied by the user
    expect(markdown).toContain("- [ ] Customers pay online");
    expect(markdown).toContain("## Questions\n\n1. ");
  });

  test("copies everything else as To be confirmed", () => {
    const text = briefText(full);
    expect(text).toContain("PROJECT BRIEF: Website");
    expect(text).toContain("Budget: Budget is $600");
    expect(text).toContain("Deadline: To be confirmed");
    expect(text).toContain("Hosting and setup: To be confirmed");
    expect(text).not.toContain("we have hosting");
    expect(text).toContain("DELIVERABLES\n- List of pages: to be confirmed\n- Customers pay online");
  });
});

describe("questions", () => {
  const { questions } = report;

  test("asks about revisions, deadline and content first, Missing before Unclear", () => {
    expect(questions.slice(0, 3).map((q) => q.reason)).toEqual([
      "Content: missing",
      "Revisions: missing",
      "Deadline: unclear",
    ]);
    expect(questions.map((q) => q.priority)).toEqual(questions.map((q) => q.priority).sort());
  });

  test("quotes the client's vague word", () => {
    expect(questions.find((q) => q.decision === "deadline")?.text).toBe(
      "You said “ASAP”. What exact date do you need this by, and is that date fixed?",
    );
  });

  test("quotes the whole phrase when the vague word is only a hedge", () => {
    const text = "Probably 4-5 pages.";
    const items = verifyItems(text, [
      { decision: "pages_screens", label: "unclear", summary: "", quote: text, reason: "r" },
    ]);
    const [question] = assemble("general", items, detectVague(text)).questions.filter((q) => q.decision === "pages_screens");
    expect(question.text).toBe("You said “Probably 4-5 pages”. Which pages or screens do you need? Please list them all.");
  });

  test("asks nothing about what is Confirmed", () => {
    expect(questions.some((q) => q.decision === "budget" || q.decision === "features")).toBe(false);
  });

  test("still asks about a vague word no item quotes", () => {
    expect(questions.some((q) => q.text.startsWith("You said “modern”."))).toBe(true);
  });

  test("copies as a numbered list", () => {
    expect(questionsText(questions.slice(0, 2)).split("\n")[1]).toBe(
      "2. How many rounds of changes should be included?",
    );
  });
});

test("highlighting keeps every character and links pieces to their items", () => {
  const parts = segments(request, report.items, vague);
  expect(parts.map((p) => p.text).join("")).toBe(request);
  expect(parts.find((p) => p.text === "ASAP")).toMatchObject({ vague: { term: "ASAP" }, items: [{ decision: "deadline" }] });
  expect(parts.find((p) => p.text === "[email]")?.masked).toBe(true);
});
