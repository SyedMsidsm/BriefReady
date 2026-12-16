// Improvement 2, second half: the client's "1b, 2a" updates the brief (SPEC section 11).
import { describe, expect, test } from "vitest";
import { assemble } from "../../src/lib/assemble";
import { changeType } from "../../src/lib/edit";
import { questionsText } from "../../src/lib/export";
import { segments } from "../../src/lib/highlight";
import { applyReply, asSent, readCodes } from "../../src/lib/reply";
import type { Report } from "../../src/lib/schema";
import { detectVague } from "../../src/lib/vague/detect";
import { verifyItems } from "../../src/lib/verify/quote";

const request = "We need a modern website. Add a few features.";
const vague = detectVague(request);
const items = verifyItems(request, [
  { decision: "features", label: "confirmed", summary: "", quote: "Add a few features", reason: "r" },
]);
const start: Report = {
  projectType: "website",
  ...assemble("website", items, vague),
  meta: { aiUsed: true, quotesChecked: 1 },
};
const sent = asSent(start.questions, true);
const report: Report = { ...start, sentList: sent };

const number = (decision: string) => sent.findIndex((q) => q.decision === decision) + 1;
const revisions = number("revisions");
const content = number("content_owner");
const deadline = number("deadline");
const item = (r: Report, decision: string) => r.items.find((i) => i.decision === decision)!;
const reply = (text: string, from = report) => applyReply(from, text, vague);

describe("reading codes", () => {
  const codes = (text: string) => readCodes(text, sent).codes.map((c) => `${c.number}${c.letter}`);

  test.each(["1b, 2a", "1B,2A", "1b2a", "1-b 2-a", "1) b; 2) a", "1b and 2a", "Hi, 1b 2a thanks!", "1b\n2a."])(
    "%j",
    (text) => expect(codes(text)).toEqual(["1b", "2a"]),
  );

  test.each(["3d render please", "see you at 2a.m.", "We have 2 a day", "Room 4b is where we meet", "it's 1st floor"])(
    "%j is ordinary text",
    (text) => expect(codes(text)).toEqual([]),
  );

  test("text written after a code is kept", () => {
    expect(readCodes("2d: three rounds, paid upfront", sent).codes).toEqual([
      { number: 2, letter: "d", text: "three rounds, paid upfront" },
    ]);
  });

  test("our own message sent back is not read as answers", () => {
    const message = questionsText(sent);
    expect(readCodes(message, sent).codes).toEqual([]);
    const quoted = message.split("\n").map((line) => `> ${line}`).join("\n");
    expect(readCodes(`${quoted}\n\n1b`, sent).codes).toHaveLength(1);
  });
});

describe("applying a reply", () => {
  test("'1b 2a' updates exactly the two matching points", () => {
    const { report: after, changes } = reply("1b 2a");
    const answered = [sent[0], sent[1]].map((q) => q.id.slice(2));
    for (const id of answered) {
      const now = after.items.find((i) => i.id === id)!;
      expect(now.label).toBe("confirmed");
      expect(now.was?.label).not.toBeUndefined();
      expect(now.quote?.source).toBe("reply");
      expect(after.questions.some((q) => q.id === `q-${id}`)).toBe(false);
    }
    const untouched = (r: Report) => r.items.filter((i) => !answered.includes(i.id));
    expect(untouched(after)).toEqual(untouched(report));
    expect(after.items.map((i) => i.id)).toEqual(report.items.map((i) => i.id)); // same places
    expect(changes).toHaveLength(2);
  });

  test("the brief shows the choice's words, not the code", () => {
    const { report: after } = reply(`${revisions}b`);
    expect(after.brief.revisions).toBe("2 rounds");
  });

  test("a choice for a vague phrase keeps the phrase", () => {
    const { report: after } = reply(`${number("features")}a`);
    expect(after.brief.features).toBe("Add a few features: Only the items I named");
    expect(after.deliverables.map((d) => d.text)).toContain("Add a few features: Only the items I named");
  });

  test("moving questions after copying still maps correctly", () => {
    const moved = { ...report, questions: report.questions.toReversed() };
    expect(reply(`${revisions}b`, moved).report.brief.revisions).toBe("2 rounds");
  });

  test("typed fields, the user's question wording and deletions survive", () => {
    const mine: Report = {
      ...report,
      brief: { ...report.brief, deadline: "My own date" },
      questions: report.questions
        .filter((q) => q.decision !== "approver")
        .map((q) => (q.decision === "content_owner" ? { ...q, text: "My wording?" } : q)),
    };
    const { report: after } = reply(`${revisions}b`, mine);
    expect(after.brief.deadline).toBe("My own date");
    expect(after.questions.find((q) => q.decision === "content_owner")?.text).toBe("My wording?");
    expect(after.questions.some((q) => q.decision === "approver")).toBe(false);
  });

  test.each([
    ["99b", "no question 99"],
    ["1z", "no choice z"],
  ])("%s is reported as unmatched", (text, why) => {
    const { report: after, changes } = reply(text);
    expect(after.items).toEqual(report.items);
    expect(changes.join()).toContain(why);
  });

  test.each([
    [`${revisions}a ${revisions}b`, "two different answers"],
    [`${revisions}d`, "Not decided yet"],
    [`${revisions}e`, "write the answer after the letter"],
    ["3d render", "No answers found"],
  ])("%s leaves the point open", (text, why) => {
    const { report: after, changes } = reply(text);
    expect(item(after, "revisions").label).toBe("missing");
    expect(changes.join()).toContain(why);
  });

  test("'Other' with text takes the text, and a hedge in it stays Unclear", () => {
    expect(reply(`${revisions}e: three rounds`).report.brief.revisions).toBe("three rounds");
    const hedged = reply(`${revisions}e: maybe three`).report;
    expect(item(hedged, "revisions").label).toBe("unclear");
    expect(hedged.brief.revisions).toBeUndefined();
  });

  test("a question about a loose vague word can be answered", () => {
    const at = sent.findIndex((q) => q.id.startsWith("q-vague-")) + 1;
    const { report: after } = reply(`${at}a`);
    expect(after.questions.some((q) => q.id === sent[at - 1].id)).toBe(false);
    expect(after.brief.other).toBe("modern: Plain, with lots of white space");
    expect(reply(`${at}a`, after).report).toBe(after);
  });

  test("the same reply twice changes nothing", () => {
    const once = reply(`${revisions}b, ${content}a`).report;
    const twice = reply(`${revisions}b, ${content}a`, once);
    expect(twice.report).toBe(once);
    expect(twice.changes.join()).toContain("Nothing new");
  });

  test("a second reply adds to the first", () => {
    const once = reply(`${revisions}b`).report;
    const after = reply(`${deadline}a`, once).report;
    expect(after.brief).toMatchObject({ revisions: "2 rounds", deadline: "Within 2 weeks" });
    for (const i of after.items.filter((x) => x.quote?.source === "reply"))
      expect(after.reply!.slice(i.quote!.start, i.quote!.end)).toBe(i.quote!.text);
  });

  test("an answered point survives a change of project type", () => {
    const changed = changeType(reply(`${revisions}b`).report, "mobile_app", vague);
    expect(item(changed, "revisions")).toMatchObject({ label: "confirmed", origin: "reply" });
    expect(changed.items.filter((i) => i.decision === "revisions")).toHaveLength(1);
    expect(changed.questions.some((q) => q.decision === "revisions")).toBe(false);
  });

  test("reply quotes are never highlighted in the request", () => {
    const { report: after } = reply(`${number("features")}a`);
    const pieces = segments(request, after.items, vague);
    expect(pieces.map((p) => p.text).join("")).toBe(request);
    const underlined = pieces.filter((p) => p.items.length).map((p) => p.text).join("");
    expect(underlined).toBe("Add a few features"); // the old quote stays where it was
  });

  test("works before anything was copied", () => {
    expect(reply(`${revisions}b`, start).report.brief.revisions).toBe("2 rounds");
  });

  test("choices left out of the message can't be picked by letter", () => {
    const bare = { ...report, sentList: asSent(start.questions, false) };
    expect(reply(`${revisions}b`, bare).changes.join()).toContain("no choices");
  });
});
