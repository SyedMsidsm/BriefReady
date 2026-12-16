// The draft brief holds only Confirmed details, in the client's own words (SPEC section 6).
import type { Analysis, Brief, Item, ProjectType } from "./schema";

/** The words to show for a point. A reply's quote is only the code ("1b"), so it shows the choice. */
const wording = ({ quote, summary }: Item) => (quote!.source === "reply" ? summary : quote!.text);

export function buildBrief(items: Item[]): Brief {
  const brief: Brief = {};
  for (const item of items) {
    const { decision, label, quote } = item;
    if (label !== "confirmed" || !quote) continue;
    brief[decision] = brief[decision] ? `${brief[decision]}; ${wording(item)}` : wording(item);
  }
  return brief;
}

export function buildDeliverables(items: Item[], type: ProjectType = "general"): Analysis["deliverables"] {
  return (["pages_screens", "features"] as const).flatMap((decision) => {
    const related = items.filter((item) => item.decision === decision);
    const confirmed = related.flatMap((item) =>
      item.label === "confirmed" && item.quote ? [{ text: wording(item), confirmed: true }] : [],
    );
    if (!related.some((item) => item.label !== "confirmed")) return confirmed;
    const what = decision === "features" ? "feature" : type === "design_branding" ? "file" : "page";
    const text = confirmed.length ? `Other ${what}s: to be confirmed` : `List of ${what}s: to be confirmed`;
    return [...confirmed, { text, confirmed: false }];
  });
}
