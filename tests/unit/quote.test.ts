import { describe, expect, test } from "vitest";
import { findQuote, verifyItems } from "../../src/lib/verify/quote";

const request = "We need a  booking page.\nBudget is $5000 – the client’s “final” offer. 🎉 Launch in May.";

describe("findQuote", () => {
  test.each([
    ["booking page", "booking page"],
    ["WE NEED A BOOKING PAGE", "We need a  booking page"],
    ["page. Budget is", "page.\nBudget is"],
    ["$5000 - the client's \"final\" offer", "$5000 – the client’s “final” offer"],
    ["Launch in May", "Launch in May"],
  ])("finds %j and returns the client's own characters", (quote, original) => {
    const found = findQuote(request, quote)!;
    expect(found.text).toBe(original);
    expect(request.slice(found.start, found.end)).toBe(original);
  });

  test.each(["a booking system", "$500", "ooking page", "", "   "])("rejects %j", (quote) => {
    expect(findQuote(request, quote)).toBeNull();
  });
});

test("an invented quote is downgraded to Missing", () => {
  const item = { decision: "budget", label: "confirmed", summary: "s", reason: "r" } as const;
  const [real, invented] = verifyItems(request, [
    { ...item, quote: "Budget is $5000" },
    { ...item, quote: "Budget is $9000" },
  ]);
  expect(real).toMatchObject({ label: "confirmed", quote: { text: "Budget is $5000" } });
  expect(invented).toMatchObject({ label: "missing", rejectedQuote: "Budget is $9000" });
  expect(invented.quote).toBeUndefined();
});
