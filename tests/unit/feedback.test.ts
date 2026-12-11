// Fixes from trying the app on a logo job, a website job and a video job.
import { expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { detectVague } from "../../src/lib/vague/detect";
import { verifyItems } from "../../src/lib/verify/quote";

const budget = (text: string) =>
  verifyItems(text, [{ decision: "budget", label: "confirmed", summary: "", quote: text, reason: "r" }])[0].label;

test("a budget with no amount is not Confirmed", () => {
  expect(budget("Please send a fixed-price quote.")).toBe("unclear");
  expect(budget("We can pay five hundred dollars.")).toBe("confirmed");
});

test("'responsive' asks which meaning", () => {
  expect(detectVague("The site should feel responsive.")[0].question).toContain("phones and tablets");
});

test("a logo job is asked about files, not pages or screens", () => {
  const { questions, items } = assemble("design_branding", [], []);
  const asked = questions.find((q) => q.decision === "pages_screens")!;
  expect(asked.text).toContain("Which files");
  expect(asked.reason).toBe("Files needed: missing");
  expect(items.find((i) => i.decision === "pages_screens")?.reason).toBe("The files needed aren't listed");
});
