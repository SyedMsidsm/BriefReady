// Two different answers to one point, found by rules (SPEC section 11). It only compares what it
// is sure both mentions are about: a missed contradiction is better than a false alarm.
import type { DecisionKey, Item, Quote } from "./schema";

type Kind = "pages" | "screens" | "rounds" | "budget" | "date" | "duration" | "pace" | "platform";

interface Mention {
  kind: Kind;
  decision: DecisionKey;
  low: number;
  high: number;
  quote: Quote;
  clause: number; // two amounts in one breath are about two things
}

// A clause: the words around a mention that can change its meaning.
const CLAUSE = /(?:[^.;!?\n,]|[.,](?=\d))+/g;

const WORDS = "one two three four five six seven eight nine ten eleven twelve".split(" ");
const NUM = `(?:\\d+|${WORDS.join("|")})`;
const toNumber = (text: string) => Number(text) || WORDS.indexOf(text.toLowerCase()) + 1;

const COUNT = new RegExp(
  `\\b(${NUM})(?:\\s*(?:-|–|—|to)\\s*(${NUM}))?[\\s-]+(pages?|screens?|rounds? of (?:changes|revisions|feedback|edits)|revision rounds?|revisions)\\b`,
  "gi",
);
// Another thing, a part of the whole, or a limit: none of these is "the number".
const NOT_THE_COUNT =
  /\b(?:brochure|booklet|flyer|leaflet|catalog(?:ue)?|deck|presentation|document|report|pdf|book|old|current|existing|previous|had|used to|their|competitor|more|extra|additional|another|later|phase|stage|first|then|after|at least|up to|more than|under|minimum|max|or)\b/i;
const OF_SOMETHING = /^\s+(?:of|per|each|for|on|in(?! total)|a (?:week|month))\b/i;

const MONEY = "(?:[$€£₹]\\s?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?k\\b)?|\\d[\\d,]*(?:\\.\\d+)?\\s?k\\b|\\d[\\d,]*(?:\\.\\d+)?)";
const RANGE = `${MONEY}(?:\\s*(?:-|–|—|to\\b|and\\b)\\s*${MONEY})?`;
const BUDGET = new RegExp(
  `(\\b(?:budget|pay|spend|offering|max(?:imum)?)\\b[^\\d$€£₹]{0,25}?)(${RANGE})|(${RANGE})(\\s*(?:budget|max(?:imum)?)\\b)`,
  "gi",
);
const CEILING = /\b(?:max|maximum|up to|under|below|no more than|not more than)\b/i;
const OTHER_MONEY =
  /\b(?:hosting|domain|month|monthly|per|hour|hourly|ads?|maintenance|plus|each|deposit|later|phase|old|previous|last|quoted|was|upfront|up front|half|advance|rest|balance|instal?ments?|milestones?|customers?|users?|members?|visitors?)\b/i;
const FOR_A_PART = /^\s*(?:for|on)\s+(?!(?:the )?(?:whole|entire|full|project|job|work)\b|this\b|everything\b|all\b)/i;
const FIXED_PRICE = /\bfixed[- ](?:price|quote|bid|rate|fee)\b/i;

const MONTHS = "january february march april may june july august september october november december".split(" ");
const MONTH = `(?:${MONTHS.join("|")})`;
const ORDINAL = "(?:st|nd|rd|th)?";
const DATE = new RegExp(
  `\\b(?:(\\d{1,2})${ORDINAL}\\s+(?:of\\s+)?(${MONTH})|(${MONTH})\\s+(\\d{1,2})${ORDINAL}|(?:end of |mid[- ]|early |late )?(${MONTH}))\\b`,
  "gi",
);
const DURATION = new RegExp(`\\b(?:in|within)\\s+(${NUM})\\s+(day|week|month)s?\\b`, "gi");
// The date has to follow a word that makes it a due date.
const DUE = /\b(?:by|before|deadline|due|launch\w*|deliver\w*|live|need\w*|ready|finish\w*|done|complet\w*)\b.{0,20}$/i;
// A date for a part of the work, or for something else.
const MILESTONE = /\b(?:draft|first|phase|stage|prototype|mock ?ups?|content|send|start|beta|then|later|event|opens?|feedback|since|last|bids?|submissions?|submit|proposals?|apply|applications?|issued?|posted|pay\w*|invoic\w*|support|warranty)\b/i;

const URGENT = /\b(?:asap|as soon as possible|urgent(?:ly)?|immediately|right away)\b/gi;
const NO_RUSH = /\b(?:no (?:big |real )?(?:rush|hurry)|not urgent|no deadline|take your time)\b/gi;
const ABOUT_ANSWERING = /\b(?:reply|respond|get back|let (?:me|us) know|apply|contact)\b|\bnot\b/i;

const PLATFORM = "(?:iOS|iPhone|iPad|Android|web)";
const ONLY = new RegExp(
  `\\b(?:(${PLATFORM})[- ]only|only (?:on |for )?(${PLATFORM}))(?=\\s*(?:$|[.,;!?)\\n]|app\\b))`,
  "gi",
);
const PHONE = /\b(?:iOS|iPhone|iPad|Android)\b/gi;
const NOT_WANTED = /\b(?:no|not|never|later|phase|then|first|eventually|have|existing|current|and|or)\b/i;
const platformOf = (name: string) => (/android/i.test(name) ? 2 : /web/i.test(name) ? 3 : 1);

export function mentions(text: string, source: Quote["source"] = "request") {
  const found: Mention[] = [];
  for (const clause of text.matchAll(CLAUSE)) {
    const words = clause[0];
    const add = (kind: Kind, decision: DecisionKey, at: number, said: string, low: number, high = low) => {
      const start = clause.index + at;
      const quote: Quote = { text: said, start, end: start + said.length, match: "exact", source };
      found.push({ kind, decision, low, high, quote, clause: clause.index });
    };

    for (const m of words.matchAll(COUNT)) {
      if (NOT_THE_COUNT.test(words) || OF_SOMETHING.test(words.slice(m.index + m[0].length))) continue;
      const kind = /^page/i.test(m[3]) ? "pages" : /^screen/i.test(m[3]) ? "screens" : "rounds";
      const decision = kind === "rounds" ? "revisions" : "pages_screens";
      add(kind, decision, m.index, m[0], toNumber(m[1]), toNumber(m[2] ?? m[1]));
    }

    for (const m of words.matchAll(BUDGET)) {
      if (OTHER_MONEY.test(words) || FOR_A_PART.test(words.slice(m.index + m[0].length))) continue;
      const amounts = Array.from((m[2] ?? m[3]).matchAll(new RegExp(MONEY, "gi")), ([amount]) => {
        const k = /k$/i.test(amount) ? 1000 : 1;
        return Number(amount.replace(/[^\d.]/g, "")) * k;
      });
      // "1 budget" is not money.
      if (amounts.every((n) => n < 20)) continue;
      const ceiling = CEILING.test(m[0]) && amounts.length === 1;
      add("budget", "budget", m.index, m[0].trim(), ceiling ? 0 : amounts[0], amounts.at(-1));
    }

    if (!MILESTONE.test(words)) {
      for (const m of words.matchAll(DATE)) {
        const month = m[2] ?? m[3] ?? m[5];
        if (!DUE.test(words.slice(0, m.index))) continue;
        // "may" is usually not the month.
        if (month === "may" && !m[1] && !m[4]) continue;
        const base = (MONTHS.indexOf(month.toLowerCase()) + 1) * 100;
        const day = Number(m[1] ?? m[4] ?? 0);
        add("date", "deadline", m.index, m[0], base + (day || 1), base + (day || 31));
      }
      for (const m of words.matchAll(DURATION)) {
        // "within 3 days of signing" counts from something else.
        if (/^\s+of\b/i.test(words.slice(m.index + m[0].length))) continue;
        const unit = { day: 1, week: 7, month: 30 }[m[2].toLowerCase() as "day" | "week" | "month"];
        add("duration", "deadline", m.index, m[0], toNumber(m[1]) * unit);
      }
    }

    for (const m of words.matchAll(NO_RUSH)) {
      // "No rush on the logo" is about one part; "no rush on our side" is about the whole job.
      if (/^\s+(?:for|on)\s+(?!our\b|my\b|this\b|it\b)/i.test(words.slice(m.index + m[0].length)) || /\b(?:phase|later|second)\b/i.test(words)) continue;
      add("pace", "deadline", m.index, m[0], 0);
    }
    if (!ABOUT_ANSWERING.test(words)) {
      for (const m of words.matchAll(URGENT)) add("pace", "deadline", m.index, m[0], 1);
    }
  }
  return found;
}

/** "iOS only" or "only Android", next to another platform that is wanted too. */
function platforms(text: string, source: Quote["source"]) {
  const only = Array.from(text.matchAll(ONLY))[0];
  if (!only) return null;
  const mine = platformOf(only[1] ?? only[2]);
  for (const clause of text.matchAll(CLAUSE)) {
    const from = clause.index;
    const inside = only.index >= from && only.index < from + clause[0].length;
    if (inside || NOT_WANTED.test(clause[0])) continue;
    const other = Array.from(clause[0].matchAll(PHONE)).find((m) => platformOf(m[0]) !== mine);
    if (!other) continue;
    const quote = (said: string, start: number): Quote => ({
      text: said,
      start,
      end: start + said.length,
      match: "exact",
      source,
    });
    return { quotes: [quote(only[0], only.index), quote(other[0], from + other.index)] };
  }
  return null;
}

// "4-5 pages" and "5 pages" agree. "3 pages" and "5 pages" don't.
const clash = (a: Mention, b: Mention) =>
  a.kind === b.kind && (a.quote.source !== b.quote.source || a.clause !== b.clause) && !(a.low <= b.low && a.high >= b.high) && !(b.low <= a.low && b.high >= a.high);

export interface Conflict {
  decision: DecisionKey;
  quotes: Quote[]; // the two that disagree
}

/** At most one per decision. */
export function findConflicts(text: string): Conflict[] {
  const all = mentions(text);
  const found = new Map<DecisionKey, Quote[]>();
  for (const [i, a] of all.entries()) {
    const b = all.slice(i + 1).find((b) => clash(a, b));
    if (b && !found.has(a.decision)) found.set(a.decision, [a.quote, b.quote]);
  }
  const range = all.find((m) => m.kind === "budget" && m.low > 0 && m.high > m.low);
  const fixed = FIXED_PRICE.exec(text);
  if (range && fixed && !found.has("budget")) {
    const quote: Quote = {
      text: fixed[0],
      start: fixed.index,
      end: fixed.index + fixed[0].length,
      match: "exact",
      source: "request",
    };
    found.set("budget", [range.quote, quote]);
  }
  const platform = platforms(text, "request");
  if (platform) found.set("platforms", platform.quotes);
  return [...found].map(([decision, quotes]) => ({ decision, quotes }));
}

/** The reply against what the request had settled. */
export function againstRequest(items: Item[], reply: string): Conflict[] {
  const said = mentions(reply, "reply");
  return items.flatMap((item) => {
    if (item.label !== "confirmed" || item.quote?.source !== "request") return [];
    const before = mentions(item.quote.text);
    for (const a of before) {
      const b = said.find((b) => clash(a, b));
      if (b) return [{ decision: a.decision, quotes: [item.quote, b.quote] }];
    }
    return [];
  });
}

const overlaps = (item: Item, quote: Quote) =>
  item.quote?.source === quote.source && item.quote.start < quote.end && item.quote.end > quote.start;

/** Each contradiction becomes one Unclear point that holds both quotes. It goes first, so it is asked about. */
export function withConflicts(items: Item[], conflicts: Conflict[]) {
  let out = items;
  for (const { decision, quotes } of conflicts) {
    const same = out.filter((i) => i.decision === decision && (!i.quote || quotes.some((q) => overlaps(i, q))));
    const old = same.find((i) => i.quote);
    const point: Item = {
      id: old?.id ?? `conflict-${decision}`,
      decision,
      label: "unclear",
      summary: "",
      reason: "Two different answers",
      origin: "ai",
      quote: quotes[0],
      conflict: quotes[1],
      was: old?.was,
    };
    out = [point, ...out.filter((i) => !same.includes(i))];
  }
  return out;
}

/** A budget or deadline that is plainly in the text is never left out. */
export function plainFacts(items: Item[], text: string): Item[] {
  const all = mentions(text);
  const added = (["budget", "deadline"] as const).flatMap((decision) => {
    if (items.some((i) => i.decision === decision && i.quote)) return [];
    const first = all.find((m) => m.decision === decision);
    if (!first) return [];
    const reason = "Found in your request: check it";
    return [{ id: `found-${decision}`, decision, label: "unclear", summary: "", reason, origin: "ai", quote: first.quote } as Item];
  });
  return added.length ? [...items, ...added] : items;
}
