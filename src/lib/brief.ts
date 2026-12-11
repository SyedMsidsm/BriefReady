// The draft brief holds only Confirmed details, in the client's own words (SPEC section 6).
import type { Analysis, Brief, Item, ProjectType } from "./schema";

export function buildBrief(items: Item[]): Brief {
  const brief: Brief = {};
  for (const { decision, label, quote } of items) {
    if (label !== "confirmed" || !quote) continue;
    brief[decision] = brief[decision] ? `${brief[decision]}; ${quote.text}` : quote.text;
  }
  return brief;
}

export function buildDeliverables(items: Item[], type: ProjectType = "general"): Analysis["deliverables"] {
  return (["pages_screens", "features"] as const).flatMap((decision) => {
    const related = items.filter((item) => item.decision === decision);
    const confirmed = related.flatMap((item) =>
      item.label === "confirmed" && item.quote ? [{ text: item.quote.text, confirmed: true }] : [],
    );
    if (!related.some((item) => item.label !== "confirmed")) return confirmed;
    const what = decision === "features" ? "feature" : type === "design_branding" ? "file" : "page";
    const text = confirmed.length ? `Other ${what}s: to be confirmed` : `List of ${what}s: to be confirmed`;
    return [...confirmed, { text, confirmed: false }];
  });
}
