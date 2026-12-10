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

  test.each(["a booking system", "$500", "ooking page", "", "   ", "...", "."])("rejects %j", (quote) => {
    expect(findQuote(request, quote)).toBeNull();
  });

  test("matches an accented letter however it was typed", () => {
    const typed = "Our café needs a menu page.";
    const found = findQuote(typed, "Our café needs")!;
    expect(found).toMatchObject({ text: "Our café needs", match: "exact" });
  });
});

describe("near matches", () => {
  const long =
    "Hello there. We would like a small website for our family bakery with an online order form and a gallery. Thanks.";

  test.each([
    ["added punctuation", "We would like a small website, for our family bakery.", "We would like a small website for our family bakery"],
    ["quote marks around it", '"our family bakery with an online order form"', "our family bakery with an online order form"],
    ["one word changed in twelve", "We would like a small website for our family bakery with a online", "We would like a small website for our family bakery with an online"],
    ["one word left out", "would like a small website for family bakery with an online order form", "would like a small website for our family bakery with an online order form"],
  ])("accepts %s, and shows the client's words", (_name, quote, original) => {
    expect(findQuote(long, quote)).toMatchObject({ text: original, match: "fuzzy" });
  });

  test.each([
    ["too much changed", "We want a large website for our family restaurant"],
    ["a short quote that is not exact", "family bakery, shop"],
    ["invented text", "The budget is two thousand dollars in total"],
  ])("rejects %s", (_name, quote) => {
    expect(findQuote(long, quote)).toBeNull();
  });

  test("rejects a changed number even when every other word matches", () => {
    const text = "The total budget for the whole of this website project is 5000 dollars.";
    expect(findQuote(text, "The total budget for the whole of this website project is 9000 dollars")).toBeNull();
  });
});

describe("stitched quotes", () => {
  const text = "We need a booking page for classes. Our colours are red. Payment must be online too.";

  test.each(["...", "…", " ... "])("finds both halves around %j and shows the whole passage", (gap) => {
    expect(findQuote(text, `a booking page${gap}Payment must be online`)).toMatchObject({
      text: "a booking page for classes. Our colours are red. Payment must be online",
      match: "exact",
    });
  });

  test.each([
    ["in the wrong order", "Payment must be online ... a booking page"],
    ["with one half invented", "a booking page ... payment by cheque only"],
  ])("rejects them %s", (_name, quote) => {
    expect(findQuote(text, quote)).toBeNull();
  });

  test("an ellipsis the client typed still matches as one quote", () => {
    expect(findQuote("A blog... maybe later.", "A blog... maybe later")?.match).toBe("exact");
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
