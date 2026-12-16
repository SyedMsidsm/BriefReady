// Improvement 2, first half: answer choices on every question, and the message that is copied.
import { describe, expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { CHECKLISTS } from "../../src/lib/checklist";
import { changeType, relabel } from "../../src/lib/edit";
import { cachedExample } from "../../src/lib/example-cache";
import { EXAMPLES } from "../../src/lib/examples";
import { questionsText } from "../../src/lib/export";
import { mask } from "../../src/lib/mask";
import { isOpenChoice } from "../../src/lib/questions";
import type { DecisionKey, Item, ProjectType, Question, Report } from "../../src/lib/schema";
import { detectVague } from "../../src/lib/vague/detect";
import { LEXICON } from "../../src/lib/vague/lexicon";
import { verifyItems } from "../../src/lib/verify/quote";

const TYPES = Object.keys(CHECKLISTS) as ProjectType[];
const ALL: DecisionKey[] = [...new Set(Object.values(CHECKLISTS).flat()), "other"];

const expectChoices = (questions: Question[]) => {
  for (const q of questions) {
    expect(q.options?.length, q.text).toBeGreaterThanOrEqual(2);
    expect(q.options?.length, q.text).toBeLessThanOrEqual(4);
    expect(q.options, q.text).not.toContain("Other"); // added when copied
  }
};

describe("choices", () => {
  test.each(TYPES)("every decision of a %s project has 2 to 4", (type) => {
    const unclear = ALL.map(
      (decision): Item => ({ id: decision, decision, label: "unclear", summary: "", reason: "", origin: "ai" }),
    );
    const { questions } = assemble(type, unclear, []);
    expect(questions.length).toBeGreaterThanOrEqual(ALL.length);
    expectChoices(questions);
  });

  test("every group of vague words has 2 to 4", () => {
    for (const group of LEXICON) {
      expect(group.choices.length, group.question).toBeGreaterThanOrEqual(2);
      expect(group.choices.length, group.question).toBeLessThanOrEqual(4);
    }
  });

  test("a question about a vague word has that word's choices", () => {
    const { questions } = assemble("general", [], detectVague("Make it responsive."));
    const asked = questions.find((q) => q.text.includes("responsive"))!;
    expect(asked.options).toContain("Both");
  });

  test("a design job gets its own choices about files", () => {
    const files = (type: ProjectType) =>
      assemble(type, [], []).questions.find((q) => q.decision === "pages_screens")!.options;
    expect(files("design_branding")).not.toEqual(files("website"));
  });

  test.each(EXAMPLES)("the top 7 questions of $name have them", ({ text }) => {
    const masked = mask(text).text;
    const { output } = cachedExample(masked)!;
    const { questions } = assemble(output.projectType, verifyItems(masked, output.items), detectVague(masked));
    expectChoices(questions.slice(0, 7));
  });

  test("'not decided yet' and asking for a price don't settle a point", () => {
    expect(isOpenChoice("Not decided yet")).toBe(true);
    expect(isOpenChoice("Please suggest a price")).toBe(true);
    expect(isOpenChoice("2 rounds")).toBe(false);
  });
});

describe("the copied message", () => {
  const q = (text: string, options?: string[]) => ({ id: text, decision: "other", text, priority: 3, reason: "", options }) as Question;
  const questions = [q("How many rounds?", ["1 round", " 2 rounds ", ""]), q("  "), q("Which date?", ["Soon", "Later"])];

  test("numbers the questions, letters the choices and puts Other last", () => {
    expect(questionsText(questions)).toBe(
      [
        "A few quick questions before I start:",
        "",
        "1. How many rounds?",
        "   a) 1 round",
        "   b) 2 rounds",
        "   c) Other",
        "",
        "2. Which date?",
        "   a) Soon",
        "   b) Later",
        "   c) Other",
        "",
        "Reply with the letters, for example: 1b, 2a",
      ].join("\n"),
    );
  });

  test("can leave the choices out", () => {
    expect(questionsText(questions, { choices: false })).toBe(
      "A few quick questions before I start:\n\n1. How many rounds?\n2. Which date?",
    );
  });

  test("no questions, no message", () => {
    expect(questionsText([])).toBe("");
  });
});

describe("editing the result", () => {
  const { questions, ...rest } = assemble("website", [], []);
  const report: Report = { projectType: "website", ...rest, questions, meta: { aiUsed: true, quotesChecked: 0 } };
  const edited: Report = {
    ...report,
    questions: questions.map((x) => (x.decision === "revisions" ? { ...x, options: ["Just one"] } : x)),
  };
  const optionsOf = (r: Report, decision: DecisionKey) => r.questions.find((x) => x.decision === decision)!.options;

  test("an edited choice is copied as edited, also after changing the project type", () => {
    const changed = changeType(edited, "mobile_app", []);
    expect(optionsOf(changed, "revisions")).toEqual(["Just one"]);
    expect(questionsText(changed.questions)).toContain("a) Just one");
  });

  test("unedited choices follow the project type", () => {
    const changed = changeType(report, "design_branding", []);
    expect(optionsOf(changed, "pages_screens")).toContain("Print files");
  });

  test("a result saved before choices existed still opens and gains them on a change", () => {
    const old: Report = { ...report, questions: questions.map((x) => ({ ...x, options: undefined })) };
    expect(questionsText(old.questions)).not.toContain("a) ");
    expect(optionsOf(changeType(old, "mobile_app", []), "revisions")).toContain("1 round");
    expect(() => relabel(old, "missing-budget", "confirmed", [])).not.toThrow();
  });
});
