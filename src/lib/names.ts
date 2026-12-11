import type { DecisionKey, Label, ProjectType } from "./schema";

export const DECISION_NAMES: Record<DecisionKey, string> = {
  pages_screens: "Pages or screens",
  features: "Features",
  content_owner: "Content",
  deadline: "Deadline",
  budget: "Budget",
  revisions: "Revisions",
  definition_of_done: "Definition of done",
  platforms: "Platforms",
  hosting_setup: "Hosting and setup",
  brand_assets: "Brand assets",
  approver: "Who approves",
  other: "Other",
};

/** A design job has files to deliver, not pages or screens. */
export const decisionName = (decision: DecisionKey, type: ProjectType) =>
  decision === "pages_screens" && type === "design_branding" ? "Files needed" : DECISION_NAMES[decision];

export const PROJECT_NAMES: Record<ProjectType, string> = {
  website: "Website",
  mobile_app: "Mobile app",
  design_branding: "Design or branding",
  general: "General project",
};

export const LABELS: Label[] = ["confirmed", "unclear", "missing"];
