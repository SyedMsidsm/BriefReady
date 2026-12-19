import { describe, expect, test } from "vitest";
import { detectVague } from "../../src/lib/vague/detect";

const terms = (text: string) => detectVague(text).map((hit) => hit.term);

describe("flags every term in SPEC section 7", () => {
  test.each([
    ["Style", "modern, clean, sleek, polished, minimalist, attractive, beautiful, professional, trendy, elegant"],
    ["Simplicity", "simple, basic, easy, intuitive, user-friendly, straightforward, uncluttered"],
    ["Speed or time", "ASAP, quickly, fast, urgent, soon, quick turnaround"],
    ["Performance", "lightweight, fast-loading, snappy, responsive, scalable"],
    ["Quantity", "some, a few, several, etc., and more, various"],
    ["Hedges", "maybe, possibly, if possible, nice to have, flexible"],
  ])("%s", (category, list) => {
    const hits = detectVague(list);
    expect(hits.map((hit) => hit.term)).toEqual(list.split(", "));
    expect(new Set(hits.map((hit) => hit.category))).toEqual(new Set([category]));
  });
});

test("catches inflections and keeps the client's capitals", () => {
  expect(terms("Cleaner and SIMPLER, easily the fastest.")).toEqual(["Cleaner", "SIMPLER", "easily", "fastest"]);
});

test("each hit points at its words and carries a reason and a question", () => {
  const text = "We want a modern site.";
  const [hit] = detectVague(text);
  expect(text.slice(hit.start, hit.end)).toBe("modern");
  expect(hit.reason).not.toBe("");
  expect(hit.question).toBe("Can you share 2–3 examples whose look you like?");
});

test("matches phrases across line breaks, longest first", () => {
  expect(terms("Need it as soon\nas possible")).toEqual(["as soon\nas possible"]);
});

test("ignores words that only contain a term", () => {
  expect(terms("Something for working professionals at a breakfast place in Somerset.")).toEqual([]);
  expect(terms("More than five pages, and more than one language.")).toEqual([]);
});

describe("responsive", () => {
  test.each([
    "It must be responsive on mobile.",
    "A mobile responsive layout.",
    "Responsive across all screen sizes.",
    "Desktop and tablet, fully responsive.",
  ])("is clear when about screens: %s", (text) => {
    expect(terms(text)).toEqual([]);
  });

  test.each([
    "The app should feel responsive.",
    "It must be responsive. We only use mobile.",
  ])("is vague otherwise: %s", (text) => {
    expect(terms(text)).toEqual(["responsive"]);
  });
});

test("'should be able to' states a requirement, so it isn't vague", () => {
  expect(detectVague("Customers should be able to pay at pickup.")).toEqual([]);
});
