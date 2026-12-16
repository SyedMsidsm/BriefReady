// What to ask the client, from templates, most-often-missing first (SPEC section 8).
import { decisionName } from "./names";
import type { DecisionKey, Item, ProjectType, Question, VagueHit } from "./schema";
import { LEXICON } from "./vague/lexicon";

// From our study: revisions, deadline and content owner were missing or unclear most often.
const PRIORITY: Partial<Record<DecisionKey, 1 | 2>> = {
  revisions: 1,
  deadline: 1,
  content_owner: 1,
  pages_screens: 2,
  definition_of_done: 2,
  approver: 2,
};

const TEMPLATES: Record<DecisionKey, string> = {
  pages_screens: "Which pages or screens do you need? Please list them all.",
  features: "What must it be able to do? Please list the features you need.",
  content_owner: "Who will provide the text and images, and when will they be ready?",
  deadline: "What exact date do you need this by, and is that date fixed?",
  budget: "What is your budget for this project?",
  revisions: "How many rounds of changes should be included?",
  definition_of_done: "What has to work for you to call the project finished?",
  platforms: "Which do you need: iPhone, Android, web, or more than one?",
  hosting_setup: "Do you already have a domain, hosting and any accounts, or should I set them up?",
  brand_assets: "Do you have a logo, brand colours and fonts I should use?",
  approver: "Who gives final approval on the work?",
  other: "Can you tell me exactly what you need here?",
};

// The answers a client can pick by letter. "Other" is added when the list is copied.
const CHOICES: Record<DecisionKey, string[]> = {
  pages_screens: ["1 to 3", "4 to 6", "7 or more", "Not decided yet"],
  features: ["Show information and take enquiries", "Take bookings or orders", "Take payments online", "Not decided yet"],
  content_owner: ["I will send it, it is ready", "I will send it later", "You write and source it", "Not decided yet"],
  deadline: ["Within 2 weeks", "Within 1 month", "No fixed date", "Not decided yet"],
  budget: ["Under $500", "$500 to $2,000", "Over $2,000", "Please suggest a price"],
  revisions: ["1 round", "2 rounds", "Unlimited until I approve", "Not decided yet"],
  definition_of_done: ["It is live and I can use it", "Everything agreed works and I approve it", "Not decided yet"],
  platforms: ["iPhone and Android", "Web only", "iPhone, Android and web", "Not decided yet"],
  hosting_setup: ["I already have them", "I have some of them", "Please set them up for me", "Not decided yet"],
  brand_assets: ["Yes, I will send them", "I only have a logo", "No, you choose them", "Not decided yet"],
  approver: ["I approve it myself", "My partner or manager", "A team together", "Not decided yet"],
  other: ["You decide what fits best", "Not decided yet"],
};

// A design job delivers files, not a working product.
const DESIGN_CHOICES: Partial<Record<DecisionKey, string[]>> = {
  pages_screens: ["Print files", "Web and social media files", "Both print and web", "Not decided yet"],
  definition_of_done: ["I approve the final design", "I receive all the final files", "Not decided yet"],
};

/** An answer like this leaves the point open. */
export const isOpenChoice = (text: string) => /not (?:decided|sure)|suggest a price/i.test(text);

const choicesFor = (decision: DecisionKey, type: ProjectType) =>
  (type === "design_branding" && DESIGN_CHOICES[decision]) || CHOICES[decision];

const wordChoices = (hit: VagueHit) => LEXICON.find((group) => group.question === hit.question)?.choices;

// For these the vague word itself is what to ask about; for the rest, the decision is.
const ASK_ABOUT_THE_WORD: DecisionKey[] = ["features", "definition_of_done", "other"];

// Vague words are positions in the request, so an answered point uses its earlier quote.
const overlaps = (hit: VagueHit, item: Item) => {
  const quote = item.quote?.source === "reply" ? item.was?.quote : item.quote;
  return !!quote && hit.start < quote.end && hit.end > quote.start;
};

function shorten(quote: string) {
  const text = quote.replace(/[.!?,;:]+$/, "");
  return text.length > 80 ? `${text.slice(0, 77).trimEnd()}…` : text;
}

export function buildQuestions(items: Item[], vague: VagueHit[], type: ProjectType = "general"): Question[] {
  const asked = new Set<string>();
  const open = items.filter((item) => {
    if (item.label === "confirmed") return false;
    // A rejected quote needs no question if the decision is answered elsewhere.
    if (item.label === "missing" && items.some((o) => o.decision === item.decision && o.label !== "missing"))
      return false;
    // One question per decision, except "other", which covers unrelated things.
    const key = item.decision === "other" ? item.id : item.decision;
    if (asked.has(key)) return false;
    asked.add(key);
    return true;
  });

  const fromItems = open.map((item) => {
    const { decision, quote, label } = item;
    let text =
      decision === "pages_screens" && type === "design_branding"
        ? "Which files do you need, in which formats, and where will they be used?"
        : TEMPLATES[decision];
    let options = choicesFor(decision, type);
    if (item.conflict && quote) {
      text = `You said “${quote.text}” and also “${item.conflict.text}”. Which is correct?`;
      options = [quote.text, item.conflict.text];
    } else if (quote?.source === "request") {
      const hits = vague.filter((v) => overlaps(v, item));
      const hit = hits[0];
      const aboutWord = !!hit && ASK_ABOUT_THE_WORD.includes(decision);
      // A hedge ("probably") means nothing alone, and with several vague words we can't
      // tell which one this decision hangs on, so quote the whole phrase.
      const quoteWord = !!hit && hit.category !== "Hedges" && (aboutWord || hits.length === 1);
      text = `You said “${quoteWord ? hit.term : shorten(quote.text)}”. ${aboutWord ? hit.question : text}`;
      if (aboutWord) options = wordChoices(hit) ?? options;
    }
    return {
      id: `q-${item.id}`,
      decision,
      text,
      priority: PRIORITY[decision] ?? 3,
      reason: `${decisionName(decision, type)}: ${label}`,
      options,
    } satisfies Question;
  });

  // Vague words that no item quotes still deserve a question.
  const loose = vague.filter((hit) => !items.some((item) => overlaps(hit, item)));
  const byWord = new Map(loose.map((hit) => [hit.term.toLowerCase(), hit]));
  const fromWords: Question[] = [...byWord.values()].map((hit) => ({
    id: `q-vague-${hit.start}`,
    decision: "other",
    text: `You said “${hit.term}”. ${hit.question}`,
    priority: 3,
    reason: "Vague wording",
    options: wordChoices(hit),
  }));

  // A contradiction is asked first. Within a priority, Missing comes before Unclear.
  const clashed = new Set(items.filter((item) => item.conflict).map((item) => `q-${item.id}`));
  const rank = (q: Question) => (clashed.has(q.id) ? 0 : q.priority * 2 + (q.reason.endsWith("missing") ? 0 : 1));
  return [...fromItems, ...fromWords].sort((a, b) => rank(a) - rank(b));
}
