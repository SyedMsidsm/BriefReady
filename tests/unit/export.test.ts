import { expect, test } from "vitest";
import { toPlainText } from "../../src/lib/export";
import { detectVague } from "../../src/lib/vague/detect";
import { verifyItems } from "../../src/lib/verify/quote";

test("copies verified quotes, and never an unverified summary", () => {
  const request = "Budget is $2000. Make it modern, really Modern.";
  const items = verifyItems(request, [
    { decision: "budget", label: "confirmed", summary: "Budget of $2000", quote: "Budget is $2000", reason: "r" },
    { decision: "deadline", label: "confirmed", summary: "Due Friday", quote: "by Friday", reason: "r" },
  ]);
  expect(toPlainText(items, detectVague(request))).toBe(
    `CONFIRMED
- Budget: Budget of $2000 (client: "Budget is $2000")

MISSING
- Deadline: to be confirmed

QUESTIONS
- You said "Modern". Can you share 2–3 sites or apps whose look you like?`,
  );
});
