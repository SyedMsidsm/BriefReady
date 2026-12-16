// Improvement 3: a request that says two different things (SPEC section 11).
import { describe, expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { segments } from "../../src/lib/highlight";
import { applyReply, asSent } from "../../src/lib/reply";
import type { DecisionKey, Item, Report } from "../../src/lib/schema";
import { detectVague } from "../../src/lib/vague/detect";

function reportFor(text: string, ai: Item[] | null = []) {
  const vague = detectVague(text);
  const report: Report = {
    projectType: "website",
    ...assemble("website", ai, vague, text),
    meta: { aiUsed: true, quotesChecked: 0 },
  };
  return { report, vague };
}
const conflicts = (text: string) => reportFor(text).report.items.filter((i) => i.conflict);

const SEEDED: [string, DecisionKey, string, string][] = [
  [
    "We need a website with three - four pages. Further down our brief: the site is 8 pages.",
    "pages_screens",
    "three - four pages",
    "8 pages",
  ],
  ["We expect three - four pages. The quote should cover 2–3 pages.", "pages_screens", "three - four pages", "2–3 pages"],
  ["This is urgent, we need it ASAP. Honestly there is no rush on our side.", "deadline", "urgent", "no rush"],
  ["Our budget is $500. Please note we can only pay $900.", "budget", "budget is $500", "pay $900"],
  ["We want an app for iPhone only. It has to work well on Android too.", "platforms", "iPhone only", "Android"],
];
const MORE: [string, DecisionKey][] = [
  ["Include two rounds of revisions. The price covers 5 revisions.", "revisions"],
  ["It must be live by 1 March. We are launching on 20 April.", "deadline"],
  ["We need it within 2 weeks. Delivery in 3 months is fine.", "deadline"],
  ["Budget is $300 - $500. Send us a fixed-price quote.", "budget"],
];

const CLEAN = [
  "We need 3 pages now, 2 more later.",
  "Our old site had 10 pages, we want 5 pages.",
  "We want iOS first, Android later.",
  "The budget is $500 plus $50 hosting.",
  "We need 2 landing pages and 5 pages.",
  "Probably 4-5 pages. Yes, 5 pages.",
  "Budget around 10k, max 25000.",
  "Please reply ASAP. There is no rush for the site itself.",
  "First draft by 10 February. It must be live by 1 March.",
  "It is not urgent, no rush.",
  "An app for Android and iPhone only.",
  "Two rounds of changes on the logo and 3 rounds of changes on the site.",
  "At least 5 pages, maybe up to 8 pages.",
  "Budget is $2,000. We can pay $1,000 upfront and the rest on delivery.",
  "Customers pay $25 to book. Budget is $800.",
  "Budget is $600 for design and budget $900 for development.",
  "Launch by 1 June. The wedding is on 20 June and the site must be live before 1 June.",
  "The brochure is 8 pages and the website is 5 pages.",
  "We need it urgently. No rush on the second phase.",
  "Deliver in 2 weeks. Payment within 30 days.",
  "I need it within 3 days of signing. The whole project should be done in 2 months.",
  "Bid Submission Deadline: 19 May\nTarget Completion Date: 31 May",
];

describe("contradictions", () => {
  test.each(SEEDED)("%j", (text, decision, first, second) => {
    const found = conflicts(text);
    expect(found).toHaveLength(1);
    const [item] = found;
    expect(item).toMatchObject({ decision, label: "unclear" });
    expect(item.quote!.text).toContain(first);
    expect(item.conflict!.text).toContain(second);
  });

  test.each(MORE)("%j", (text, decision) => {
    expect(conflicts(text).map((i) => i.decision)).toEqual([decision]);
  });

  test.each(CLEAN)("nothing in %j", (text) => {
    expect(conflicts(text)).toEqual([]);
  });

  test("the point is asked about with both as choices, kept out of the brief, and both underlined", () => {
    const text = SEEDED[0][0];
    const { report, vague } = reportFor(text);
    const [question] = report.questions;
    expect(question.text).toBe("You said “three - four pages” and also “8 pages”. Which is correct?");
    expect(question.options).toEqual(["three - four pages", "8 pages"]);
    expect(report.brief.pages_screens).toBeUndefined();
    const marked = segments(text, report.items, vague).filter((s) => s.items.some((i) => i.conflict));
    expect(marked.map((s) => s.text)).toEqual(["three - four pages", "8 pages"]);
  });

  test("the client's pick settles it", () => {
    const { report, vague } = reportFor(SEEDED[0][0]);
    const number = asSent(report.questions, true).findIndex((q) => q.decision === "pages_screens") + 1;
    const after = applyReply(report, `${number}b`, vague).report;
    expect(after.items.filter((i) => i.conflict)).toEqual([]);
    expect(after.brief.pages_screens).toBe("8 pages");
    // Both stay underlined in the request: the answer may be either one.
    const marked = segments(SEEDED[0][0], after.items, vague).filter((s) => s.items.length);
    expect(marked.map((s) => s.text)).toEqual(["three - four pages", "8 pages"]);
  });

  test("a reply that goes against the request is flagged", () => {
    const text = "We need a website. Our budget is $600.";
    const { report, vague } = reportFor(text, [
      {
        id: "ai-1",
        decision: "budget",
        label: "confirmed",
        summary: "$600",
        reason: "Stated",
        origin: "ai",
        quote: { text: "Our budget is $600", start: 19, end: 37, match: "exact", source: "request" },
      },
    ]);
    const after = applyReply(report, "Sorry, our budget is $400.", vague).report;
    const [item] = after.items.filter((i) => i.conflict);
    expect(item).toMatchObject({ decision: "budget", label: "unclear" });
    expect(item.conflict!.source).toBe("reply");
    expect(after.reply!.slice(item.conflict!.start, item.conflict!.end)).toBe(item.conflict!.text);
    expect(after.brief.budget).toBeUndefined();
  });
});

describe("a budget or deadline that is plainly there is never Missing", () => {
  test.each([
    ["Budget around 10k for the whole thing, max 25000.", "budget"],
    ["We need it live by 15 January.", "deadline"],
    ["This is urgent.", "deadline"],
  ] as [string, DecisionKey][])("%j", (text, decision) => {
    const items = reportFor(text).report.items.filter((i) => i.decision === decision);
    expect(items).toHaveLength(1);
    expect(items[0].label).not.toBe("missing");
    expect(text).toContain(items[0].quote!.text);
  });

  test("hosting money is not the budget", () => {
    const { report } = reportFor("Hosting costs us $50 per month.");
    expect(report.items.find((i) => i.decision === "budget")!.label).toBe("missing");
  });
});
