"use client";

import { useEffect, useRef, useState } from "react";
import { assemble } from "../lib/assemble";
import { botToken, BOX_WAITING } from "../lib/bot-token";
import { saveDraft, type Draft } from "../lib/drafts";
import { EXAMPLES } from "../lib/examples";
import { isLikelyEnglish } from "../lib/language";
import { mask } from "../lib/mask";
import { LABELS } from "../lib/names";
import type { Analysis, Report, Sent } from "../lib/schema";
import { MAX_FILE_CHARS } from "../lib/upload";
import { detectVague } from "../lib/vague/detect";
import { PasteBox, type LoadedFile } from "./paste-box";
import { Recent } from "./recent";
import { Badge, Review } from "./review";
import { primary, secondary } from "./styles";

const MIN = 20;
const MAX_TYPED = 6000;

const MEANINGS = { confirmed: "stated clearly", unclear: "mentioned, but vague", missing: "not mentioned" };

function problemWith(text: string, max: number) {
  if (!text) return "";
  // The server counts what is sent, which masking makes shorter or longer.
  const sent = mask(text).text.length;
  if (Math.min(text.length, sent) < MIN) return "Add a little more: at least 20 characters.";
  const longest = Math.max(text.length, sent);
  if (longest > max)
    return `This is ${longest.toLocaleString("en")} characters; the limit is ${max.toLocaleString("en")}. Paste the part that describes the project.`;
  if (!isLikelyEnglish(text)) return "BriefReady checks English requests only for now.";
  return "";
}

export function Checker() {
  const [input, setInput] = useState("");
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [report, setReport] = useState<Report | null>(null); // null while the AI is working
  const [draftId, setDraftId] = useState("");
  const [returned, setReturned] = useState(false);
  const [boxWaiting, setBoxWaiting] = useState(false); // Cloudflare's tick box is on screen
  const latest = useRef(0); // ignores answers to requests the user has moved on from

  const max = file ? MAX_FILE_CHARS : MAX_TYPED;
  const length = input.trim().length;
  const problem = problemWith(input.trim(), max);

  // Every result, and every edit to it, is kept in this browser. Just opening one changes nothing.
  const opened = useRef<Report | null>(null);
  useEffect(() => {
    if (sent && report && report !== opened.current)
      saveDraft({ id: draftId, savedAt: new Date().toISOString(), sent, report });
  }, [draftId, sent, report]);

  async function check(raw: string, limit: number, id: string = crypto.randomUUID()) {
    const trimmed = raw.trim();
    if (!trimmed || problemWith(trimmed, limit)) return;
    const mine = ++latest.current;
    // Contact details are hidden here, before anything leaves the browser.
    const { text, masked } = mask(trimmed);
    const vague = detectVague(text);
    setDraftId(id);
    setSent({ text, masked, vague });
    setReport(null);
    setBoxWaiting(false);
    let answer: Analysis | undefined;
    try {
      // The examples are answered from a saved copy, so they need no bot check.
      const token = EXAMPLES.some((e) => e.text === trimmed)
        ? undefined
        : await botToken(() => mine === latest.current && setBoxWaiting(true));
      if (mine === latest.current) setBoxWaiting(false);
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, token }),
      });
      if (response.ok) answer = await response.json();
    } catch {
      // Falls back to the rule check below.
    }
    if (mine !== latest.current) return;
    setReport(
      answer
        ? // Only what the screen needs, so the saved draft stays small.
          {
            projectType: answer.projectType,
            items: answer.items,
            brief: answer.brief,
            deliverables: answer.deliverables,
            questions: answer.questions,
            meta: {
              aiUsed: answer.meta.aiUsed,
              quotesChecked: answer.meta.quotesChecked,
              notice: answer.meta.notice,
            },
          }
        : { projectType: "general", ...assemble("general", null, vague, text), meta: { aiUsed: false, quotesChecked: 0 } },
    );
  }

  function startAgain() {
    latest.current++;
    setSent(null);
    setReturned(true);
  }

  function reopen(draft: Draft) {
    latest.current++;
    setDraftId(draft.id);
    setInput(draft.sent.text);
    // Only a file can be longer than the typed limit, so it keeps the file limit.
    setFile(draft.sent.text.length > MAX_TYPED ? { name: "Saved request", kind: "Text" } : null);
    opened.current = draft.report;
    setSent(draft.sent);
    setReport(draft.report);
  }

  return (
    <>
      <header className="flex min-h-[53px] items-center gap-4 border-b border-line bg-surface px-4 py-2 md:px-6">
        <span className="text-lg font-bold tracking-tight">BriefReady</span>
        <span className="hidden text-sm text-muted lg:inline">
          <b className="text-ink">1</b> Paste a client request · <b className="text-ink">2</b> Check what&apos;s
          confirmed, unclear or missing · <b className="text-ink">3</b> Send the questions
        </span>
        <div className="ml-auto flex gap-2">
          <Recent onOpen={reopen} />
          {sent && (
            <button type="button" onClick={startAgain} className={`${secondary} py-1 text-sm`}>
              New request
            </button>
          )}
        </div>
      </header>

      <p role="status" className="sr-only">
        {!sent ? "" : report ? "Results ready." : boxWaiting ? BOX_WAITING : "Rule check done. Asking the AI."}
      </p>

      {sent ? (
        <Review
          key={draftId}
          sent={sent}
          report={report}
          boxWaiting={boxWaiting}
          onEdit={(change) => setReport((current) => current && change(current))}
          onRetry={() => check(input, MAX_FILE_CHARS, draftId)}
          onExamples={startAgain}
        />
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

          <PasteBox
            value={input}
            file={file}
            autoFocus={returned}
            onChange={setInput}
            onFile={(loaded, text) => {
              setFile(loaded);
              setInput(text);
            }}
            onSubmit={() => check(input, max)}
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => check(input, max)} disabled={!length || !!problem} className={primary}>
              Check request
            </button>
            <span className="text-sm text-muted">
              {length.toLocaleString("en")} / {max.toLocaleString("en")} · Ctrl+Enter
            </span>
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
                    setFile(null);
                    setInput(example.text);
                    check(example.text, MAX_TYPED);
                  }}
                  className={`${secondary} py-1 text-sm`}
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
