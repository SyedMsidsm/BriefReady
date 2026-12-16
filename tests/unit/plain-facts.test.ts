// Faults found by trying the live site on a coffee shop's request.
import { describe, expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { changeType } from "../../src/lib/edit";
import type { DecisionKey } from "../../src/lib/schema";
import { detectVague } from "../../src/lib/vague/detect";
import { verifyItems } from "../../src/lib/verify/quote";

const claim = (request: string, decision: DecisionKey, quote = request) => ({
  decision, label: "confirmed" as const, summary: "", quote, reason: "r",
});
const label = (decision: DecisionKey, quote: string) => verifyItems(quote, [claim(quote, decision)])[0].label;
const brand = (request: string) => verifyItems(request, []).find((i) => i.decision === "brand_assets");

describe("brand assets in the text are never called missing", () => {
  const request =
    "Hi there.\n\nWe have product photos and a brand logo ready, but we need help with the copy. Thanks!";

  test("the sentence that mentions them is quoted, as Unclear", () => {
    expect(brand(request)).toMatchObject({
      label: "unclear",
      quote: { text: "We have product photos and a brand logo ready, but we need help with the copy" },
    });
  });

  test("it survives a change of project type", () => {
    const vague = detectVague(request);
    const report = {
      projectType: "website" as const,
      ...assemble("website", verifyItems(request, []), vague),
      meta: { aiUsed: true, quotesChecked: 1 },
    };
    const changed = changeType(report, "mobile_app", vague);
    expect(changed.items.filter((i) => i.decision === "brand_assets")).toMatchObject([{ label: "unclear" }]);
  });

  test.each(["Please use our brand colours.", "The fonts are on the shared drive."])("%s", (text) => {
    expect(brand(text)?.label).toBe("unclear");
  });

  test("the AI's own answer is kept instead", () => {
    const text = "Our logo is ready.";
    expect(verifyItems(text, [claim(text, "brand_assets")]).map((i) => i.label)).toEqual(["confirmed"]);
  });

  test("nothing is added when they aren't mentioned", () => {
    expect(brand("We need a website about technology.")).toBeUndefined();
  });
});

describe("pages are Confirmed only when they are named or counted", () => {
  test.each([
    "upgrade to a proper e-commerce site",
    "We need a new website for our roastery",
    "Build us an online store",
    "We want a mobile app",
  ])("%s is Unclear", (quote) => expect(label("pages_screens", quote)).toBe("unclear"));

  test.each([
    "We need a 5 page website",
    "A one-page site",
    "We need a landing page",
    "The site needs home, menu and contact",
    "a website with a shop, gallery and blog",
    "Login, dashboard and settings screens",
    "A logo, a business card and a flyer",
    "Print files for the cups and the shop sign",
  ])("%s stays Confirmed", (quote) => expect(label("pages_screens", quote)).toBe("confirmed"));
});

test("'eventually' leaves a feature open", () => {
  expect(label("features", "customers can buy bags, gift boxes, and eventually coffee subscriptions")).toBe("unclear");
});
