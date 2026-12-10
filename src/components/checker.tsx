"use client";

import { useRef, useState } from "react";
import { assemble } from "../lib/assemble";
import { EXAMPLES } from "../lib/examples";
import { isLikelyEnglish } from "../lib/language";
import { mask } from "../lib/mask";
import { LABELS } from "../lib/names";
import { detectVague } from "../lib/vague/detect";
import { Badge, button, primary, Review, type Report, type Sent } from "./review";

const MIN = 20;
const MAX = 6000;

const MEANINGS = { confirmed: "stated clearly", unclear: "mentioned, but vague", missing: "not mentioned" };

function problemWith(text: string) {
  if (!text) return "";
  if (text.length < MIN) return "Add a little more: at least 20 characters.";
  if (text.length > MAX)
    return `This is ${text.length.toLocaleString("en")} characters; the limit is 6,000. Paste the part that describes the project.`;
  if (!isLikelyEnglish(text)) return "BriefReady checks English requests only for now.";
  return "";
}

export function Checker() {
  const [input, setInput] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [report, setReport] = useState<Report | null>(null); // null while the AI is working
  const [returned, setReturned] = useState(false);
  const latest = useRef(0); // ignores answers to requests the user has moved on from

  const length = input.trim().length;
  const problem = problemWith(input.trim());

  async function check(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed || problemWith(trimmed)) return;
    const mine = ++latest.current;
    // Contact details are hidden here, before anything leaves the browser.
    const { text, masked } = mask(trimmed);
    const vague = detectVague(text);
    setSent({ text, masked, vague });
    setReport(null);
    let answer: Report | undefined;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (response.ok) answer = await response.json();
    } catch {
      // Falls back to the rule check below.
    }
    if (mine !== latest.current) return;
    setReport(
      answer ?? {
        projectType: "general",
        ...assemble("general", null, vague),
        meta: { aiUsed: false, quotesChecked: 0 },
      },
    );
  }

  function startAgain() {
    latest.current++;
    setSent(null);
    setReturned(true);
  }

  return (
    <>
      <header className="flex min-h-[53px] items-center gap-4 border-b border-line bg-surface px-4 py-2 md:px-6">
        <span className="text-lg font-bold tracking-tight">BriefReady</span>
        <span className="hidden text-sm text-muted lg:inline">
          <b className="text-ink">1</b> Paste a client request · <b className="text-ink">2</b> Check what&apos;s
          confirmed, unclear or missing · <b className="text-ink">3</b> Send the questions
        </span>
        {sent && (
          <button type="button" onClick={startAgain} className={`${button} ml-auto border-line py-1 text-sm`}>
            New request
          </button>
        )}
      </header>

      <p role="status" className="sr-only">
        {!sent ? "" : report ? "Results ready." : "Rule check done. Asking the AI."}
      </p>

      {sent ? (
        <Review sent={sent} report={report} onRetry={() => check(input)} />
      ) : (
        <main className="mx-auto my-12 max-w-[720px] px-4 md:px-6">
          <h1 className="mb-2 text-2xl leading-tight font-bold tracking-tight">
            Know what your client actually asked for.
          </h1>
          <p className="mb-6 text-muted">
            Paste a project request. Every point is labelled with the client&apos;s own words, checked against
            the text. Nothing is invented.
          </p>
          <ul aria-label="Label legend" className="mb-4 flex flex-wrap gap-4 text-sm text-muted">
            {LABELS.map((label) => (
              <li key={label}>
                <Badge label={label} /> {MEANINGS[label]}
              </li>
            ))}
          </ul>

          <label htmlFor="request" className="mb-2 block font-semibold">
            Client request
          </label>
          <textarea
            id="request"
            value={input}
            autoFocus={returned}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) check(input);
            }}
            aria-describedby="request-problem request-help"
            placeholder="Paste the email, chat message or job post here…"
            className="min-h-[220px] w-full resize-y rounded-control border border-line bg-surface p-3 font-serif text-lg"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => check(input)} disabled={!length || !!problem} className={primary}>
              Check request
            </button>
            <span className="text-sm text-muted">{length.toLocaleString("en")} / 6,000 · Ctrl+Enter</span>
          </div>
          <p id="request-problem" aria-live="polite" className="mt-2 text-unclear">
            {problem}
          </p>
          <p id="request-help" className="mt-2 text-sm text-muted">
            Emails, phone numbers and links are masked before anything leaves your browser. Names are not
            detected, so remove them if needed. English only for now.
          </p>

          <div className="mt-6 border-t border-line pt-4">
            <p className="mb-2 text-sm text-muted">No request handy? Try one:</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example.name}
                  type="button"
                  onClick={() => {
                    setInput(example.text);
                    check(example.text);
                  }}
                  className={`${button} border-line bg-surface py-1 text-sm`}
                >
                  {example.name}
                </button>
              ))}
            </div>
          </div>
        </main>
      )}
    </>
  );
}
