// Rules applied after a quote is verified (SPEC section 6). They only ever lower trust.
import type { Item, VagueHit } from "../schema";

const NUMBER_WORDS = "one two three four five six seven eight nine ten eleven twelve".split(" ");

// Date and duration words, each with the short form they are compared by.
const TIME_WORDS = new Map(
  (
    "january:jan jan:jan february:feb feb:feb march:mar mar:mar april:apr apr:apr june:jun jun:jun " +
    "july:jul jul:jul august:aug aug:aug september:sep sept:sep sep:sep october:oct oct:oct " +
    "november:nov nov:nov december:dec dec:dec monday:mon tuesday:tue wednesday:wed thursday:thu " +
    "friday:fri saturday:sat sunday:sun hour:hour hours:hour day:day days:day week:week " +
    "weeks:week month:month months:month year:year years:year"
  )
    .split(" ")
    .map((pair) => pair.split(":") as [string, string]),
);

/** The numbers, dates and durations in a text, written one way: "Two Weeks" -> ["2", "week"]. */
function facts(text: string): string[] {
  return Array.from(text.matchAll(/\d+(?:,\d+)*(?:\.\d+)?(?:[kK](?![A-Za-z]))?|[A-Za-z]+/g), ([token]) => {
    // "$5k" and "$5,000" are the same number.
    if (/\d/.test(token)) return String(Number(token.replace(/[,kK]/g, "")) * (/k$/i.test(token) ? 1000 : 1));
    if (token === "May") return "may"; // capitalised only: "may" is usually not the month
    const word = token.toLowerCase();
    const number = NUMBER_WORDS.indexOf(word) + 1;
    return number ? String(number) : (TIME_WORDS.get(word) ?? "");
  }).filter(Boolean);
}

// "we haven't written the text yet" or "budget not decided" is not an answer.
const UNSETTLED =
  /\b(?:no|not|never|\w+n['’]t)\b[^.!?]{0,40}\byet\b|\bnot (?:sure|decided|certain)\b|\b(?:haven|hasn)['’]t decided\b|\bto be (?:decided|confirmed|determined)\b|\bTB[CD]\b/i;

// "3–5 pages" doesn't say how many pages.
const NUMBER = `(?:\\d+|${NUMBER_WORDS.join("|")})`;
const PAGE_RANGE = new RegExp(`\\b${NUMBER}\\s*(?:-|–|—|to\\b|or\\b)\\s*${NUMBER}[\\s-]+(?:pages?|screens?)\\b`, "i");

// "Upgrade to an e-commerce site" names the product, not its pages. A list of files to deliver
// ("a logo and a flyer") has no product word, so it isn't touched.
const PRODUCT = /\b(?:web ?site|site|app|application|online (?:store|shop)|platform|e-?commerce)\b/i;
const PAGE_WORD = /\b(?:pages?|screens?)\b/i;
const PAGE_NAMES =
  /\b(?:home|about|contact|menu|gallery|blog|shop|services|pricing|faq|log ?in|sign ?up|dashboard|profile|settings|check ?out|cart|portfolio)\b/gi;
const listsNoPages = (quote: string) =>
  PRODUCT.test(quote) && !PAGE_WORD.test(quote) && (quote.match(PAGE_NAMES)?.length ?? 0) < 2;

// A listed price isn't the budget if the client also says the price is open.
// "Not negotiable" and "non-negotiable" say the opposite.
const PRICE_OPEN =
  /(?<!\bnot )\bopen to (?:proposals|offers|quotes)\b|\b(?:budget|price)\b(?:(?!\bno[tn]\b|n['’]t\b)[^.\n]){0,20}\bnegotiable\b/i;

// "Send me a fixed-price quote" talks about money without giving an amount.
const AMOUNT = /\d|[$€£₹]|\b(?:hundred|thousand|lakhs?|grand|dollars?|rupees?|euros?|pounds?|free|unpaid)\b/i;

// "Make it modern" is vague. "A simple page that lists our terms, linked from the footer" is not:
// in a sentence this long, a describing word doesn't hide what is being asked for.
const DETAILED_WORDS = 12;

// "No rush" and "whenever" are not dates.
const NO_DATE = /\b(?:no (?:big |real )?(?:rush|hurry)|whenever|flexible|any ?time)\b/i;

/** Does this vague word leave the point open? */
function leavesItOpen({ category }: VagueHit, decision: Item["decision"], quote: string) {
  // "maybe" and "a few" leave it open however much else is said, and "soon" is never a date.
  if (category === "Hedges" || category === "Quantity") return true;
  if (category === "Speed or time" && decision === "deadline") return true;
  return quote.trim().split(/\s+/).length < DETAILED_WORDS;
}

export function ground(item: Item, vague: VagueHit[], request: string): Item {
  const { quote } = item;
  if (!quote) return item;

  // "need it soon" must not become "Deadline: 2 weeks".
  const said = new Set(facts(quote.text));
  // "one" in a summary is ordinary English ("one page" for "a page"), not a new detail.
  const claimed = facts(item.summary.replace(/\bone\b/gi, ""));
  if (claimed.some((fact) => !said.has(fact))) {
    // The summary is dropped, so the made-up detail is never shown or copied.
    return { ...item, label: "unclear", summary: "", reason: "Summary adds a detail not in the client's words" };
  }

  if (item.label === "confirmed" && UNSETTLED.test(quote.text)) {
    return { ...item, label: "unclear", reason: "The client says this isn't settled yet" };
  }

  if (item.label === "confirmed" && item.decision === "pages_screens" && PAGE_RANGE.test(quote.text)) {
    return { ...item, label: "unclear", reason: "The number of pages isn't fixed" };
  }

  if (item.label === "confirmed" && item.decision === "pages_screens" && listsNoPages(quote.text)) {
    return { ...item, label: "unclear", reason: "No pages or screens are named" };
  }

  if (item.label === "confirmed" && item.decision === "budget" && PRICE_OPEN.test(request)) {
    return { ...item, label: "unclear", reason: "The request also says the price is open" };
  }

  if (item.label === "confirmed" && item.decision === "budget" && !AMOUNT.test(quote.text)) {
    return { ...item, label: "unclear", reason: "No amount is given" };
  }

  if (item.label === "confirmed" && item.decision === "deadline" && NO_DATE.test(quote.text) && !facts(quote.text).length) {
    return { ...item, label: "unclear", reason: "No date is given" };
  }

  // Vague wins: the AI can't call something Confirmed that the rules flag as vague.
  const hit = vague.find(
    (v) => v.start < quote.end && v.end > quote.start && leavesItOpen(v, item.decision, quote.text),
  );
  if (hit && item.label === "confirmed") {
    return { ...item, label: "unclear", reason: `Uses vague wording: '${hit.term}'` };
  }
  return item;
}
