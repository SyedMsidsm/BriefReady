// The decisions every project of a type needs (SPEC section 8). Code, not the AI, decides
// what is missing.
import type { DecisionKey, Item, ProjectType } from "./schema";

const ALWAYS: DecisionKey[] = ["content_owner", "deadline", "budget", "revisions", "definition_of_done"];

export const CHECKLISTS: Record<ProjectType, DecisionKey[]> = {
  website: ["pages_screens", "features", ...ALWAYS, "hosting_setup", "brand_assets", "approver"],
  mobile_app: ["pages_screens", "features", ...ALWAYS, "platforms", "hosting_setup", "brand_assets", "approver"],
  design_branding: ["pages_screens", ...ALWAYS, "brand_assets", "approver"],
  general: ["features", ...ALWAYS, "approver"],
};

const NOT_MENTIONED: Record<DecisionKey, string> = {
  pages_screens: "No pages, screens or items are listed",
  features: "No features are described",
  content_owner: "Doesn't say who supplies the text and images",
  deadline: "No date or deadline is mentioned",
  budget: "No budget is mentioned",
  revisions: "No number of change rounds is mentioned",
  definition_of_done: "Nothing says what “finished” means",
  platforms: "No platform is mentioned (iPhone, Android or web)",
  hosting_setup: "Doesn't say who handles hosting, domain or accounts",
  brand_assets: "No logo, colours or fonts are mentioned",
  approver: "No approver is named",
  other: "Not mentioned",
};

/** Adds a Missing item for each decision on the checklist that no item covers. */
export function addMissing(projectType: ProjectType, items: Item[], aiUsed: boolean): Item[] {
  const covered = new Set(items.map((item) => item.decision));
  // An app with clear features does have screens; the client just hasn't listed them.
  const screensImplied =
    projectType === "mobile_app" && items.some((i) => i.decision === "features" && i.label === "confirmed");
  const missing = CHECKLISTS[projectType]
    .filter((decision) => !covered.has(decision))
    .map((decision): Item => {
      const implied = decision === "pages_screens" && screensImplied;
      let reason = NOT_MENTIONED[decision];
      if (implied) reason = "Features are described, but the screens aren't listed";
      if (decision === "pages_screens" && projectType === "design_branding") reason = "The files needed aren't listed";
      return {
        id: `missing-${decision}`,
        decision,
        label: implied ? "unclear" : "missing",
        summary: "",
        reason: aiUsed ? reason : "Not checked, because the AI is unavailable",
        origin: "checklist",
      };
    });
  return [...items, ...missing];
}
