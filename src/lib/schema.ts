// The data shapes from SPEC section 5.
import { z } from "zod";
import type { Masked } from "./mask";

export type Label = "confirmed" | "unclear" | "missing";

const projectType = z.enum(["website", "mobile_app", "design_branding", "general"]);
export type ProjectType = z.infer<typeof projectType>;

const decisionKey = z.enum([
  "pages_screens", "features", "content_owner", "deadline", "budget",
  "revisions", "definition_of_done", "platforms", "hosting_setup",
  "brand_assets", "approver", "other",
]);
export type DecisionKey = z.infer<typeof decisionKey>;

/** What the model must return for a client's reply. Untrusted until this parses it. */
export const replyOutput = z.object({
  answers: z.array(
    z.object({ question: z.number().int(), label: z.enum(["confirmed", "unclear"]), quote: z.string().max(300) }),
  ),
});
export type ReplyOutput = z.infer<typeof replyOutput>;

/** A question as it is sent for reading a reply. */
export const askedQuestion = z.object({
  number: z.number().int().min(1).max(99),
  decision: z.enum([
    "pages_screens", "features", "content_owner", "deadline", "budget", "revisions",
    "definition_of_done", "platforms", "hosting_setup", "brand_assets", "approver", "other",
  ]),
  text: z.string().min(1).max(600),
});
export type Asked = z.infer<typeof askedQuestion>;

/** What the model must return. It is untrusted until this parses it. */
export const modelOutput = z.object({
  projectType,
  items: z.array(
    z.object({
      decision: decisionKey,
      label: z.enum(["confirmed", "unclear"]), // the model never proposes "missing"
      summary: z.string().max(140),
      quote: z.string().max(300),
      reason: z.string(),
    }),
  ),
});
export type ModelOutput = z.infer<typeof modelOutput>;

export interface Quote {
  text: string;
  start: number;
  end: number;
  match: "exact" | "fuzzy";
  source: "request" | "reply"; // positions are within that text
}

export interface Item {
  id: string;
  decision: DecisionKey;
  label: Label;
  summary: string;
  reason: string;
  quote?: Quote;
  origin: "ai" | "checklist" | "reply";
  was?: { label: Label; quote?: Quote; conflict?: Quote }; // before the client's reply
  conflict?: Quote; // the other answer, when the client gave two different ones
  rejectedQuote?: string; // the model's quote that failed verification
}

export interface VagueHit {
  term: string;
  start: number;
  end: number;
  category: string;
  reason: string;
  question: string;
}

export interface Question {
  id: string;
  decision: DecisionKey;
  text: string;
  priority: 1 | 2 | 3;
  reason: string;
  options?: string[]; // Round 3
}

export interface Conflict {
  decision: DecisionKey;
  quotes: Quote[];
  question: string;
}

/** A decision with no entry reads "To be confirmed". */
export type Brief = Partial<Record<DecisionKey, string>>;

/** What /api/analyze returns to the browser. */
export interface Analysis {
  id: string;
  createdAt: string;
  projectType: ProjectType;
  maskedText: string;
  items: Item[];
  vague: VagueHit[];
  brief: Brief;
  deliverables: { text: string; confirmed: boolean; done?: boolean }[]; // `done` is ticked by the user
  questions: Question[];
  conflicts: Conflict[]; // always [] until Round 3
  meta: {
    provider: string;
    model: string;
    latencyMs: number;
    aiUsed: boolean;
    cached: boolean;
    notice?: string; // why the AI was not asked
    quotesChecked: number;
    downgraded: number;
    retries: number;
    promptVersion: string;
  };
}

/** What the browser sent: the masked text, what was hidden, and the instant rule check. */
export interface Sent {
  text: string;
  masked: Masked[];
  vague: VagueHit[];
}

/** The part of an analysis the screen shows, and the user can edit. */
export type Report = Pick<Analysis, "projectType" | "items" | "brief" | "deliverables" | "questions"> & {
  assumptions?: string[]; // the user's own guesses, kept apart from the brief
  sentList?: Question[]; // the questions as last copied, which answer codes refer to
  reply?: string; // what the client wrote back, contact details masked
  repliesRead?: string[]; // replies already handled in full, so reading one again changes nothing
  removed?: DecisionKey[]; // missing points the user took out, so they stay out
  meta: Pick<Analysis["meta"], "aiUsed" | "quotesChecked" | "notice">;
};
