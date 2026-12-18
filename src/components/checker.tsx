"use client";

import { useEffect, useRef, useState } from "react";
import { assemble } from "../lib/assemble";
import { botToken, BOX_WAITING } from "../lib/bot-token";
import { loadDrafts, saveDraft, type Draft } from "../lib/drafts";
import { keepEdits } from "../lib/edit";
import { EXAMPLES } from "../lib/examples";
import { isLikelyEnglish, isRequest } from "../lib/language";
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
const AI_WAIT_MS = 65_000; // the server gives up well before this
const TYPED = "briefready.input"; // this tab only: what is in the box survives a refresh

const MEANINGS = { confirmed: "stated clearly", unclear: "mentioned, but vague", missing: "not mentioned" };

function problemWith(text: string, max: number) {
  if (!text) return "";
  // The server counts what is sent, which masking makes shorter or longer.
  const sent = mask(text).text.length;
  if (Math.min(text.length, sent) < MIN) return "Add a little more: at least 20 characters.";
  const longest = Math.max(text.length, sent);
  if (longest > max)
    return `This is ${longest.toLocaleString("en")} characters; the limit is ${max.toLocaleString("en")}. Paste the part that describes the project.`;
  if (!isRequest(text)) return "This doesn't look like a project request. Paste the message your client sent.";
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

  /** Keeps the box's text through a refresh, with contact details masked. */
  function type(value: string) {
    setInput(value);
    try {
      sessionStorage.setItem(TYPED, mask(value).text);
    } catch {
      // Storage is blocked. Typing still works.
    }
  }

  /** A result is its own step in history, so Back goes to the start screen. */
  function remember(id: string) {
    if (history.state?.draft) history.replaceState({ draft: id }, "");
    else history.pushState({ draft: id }, "");
  }

  /** `previous` is the result being retried: what the user added to it is kept. */
  async function check(raw: string, limit: number, previous?: Report) {
    const trimmed = raw.trim();
    if (!trimmed || problemWith(trimmed, limit)) return;
    // Contact details are hidden here, before anything leaves the browser.
    const { text, masked } = previous && sent ? sent : mask(trimmed);
    const vague = detectVague(text);
    // The same request again shows what was saved, edits and all.
    const saved = !previous && loadDrafts().find((d) => d.sent.text === text && d.report.meta.aiUsed);
    if (saved) return reopen({ ...saved, sent: { text, masked, vague } });
    const mine = ++latest.current;
    const id = previous ? draftId : crypto.randomUUID();
    remember(id);
    setDraftId(id);
    setSent({ text, masked, vague });
    setReport(null);
    setBoxWaiting(false);
    let answer: Analysis | undefined;
    let notice: string | undefined;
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
        signal: AbortSignal.timeout(AI_WAIT_MS),
      });
      if (response.ok) answer = await response.json();
    } catch (error) {
      // Falls back to the rule check below.
      if ((error as Error).name === "TimeoutError") notice = "The AI took too long to answer.";
    }
    if (mine !== latest.current) return;
    const fresh: Report =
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
        : {
            projectType: "general",
            ...assemble("general", null, vague, text),
            meta: { aiUsed: false, quotesChecked: 0, notice },
          };
    setReport(previous ? keepEdits(previous, fresh, vague) : fresh);
  }

  function showStart() {
    latest.current++;
    setSent(null);
    setReturned(true);
  }

  /** "New request": an empty box. Back keeps the text; this does not. */
  function startAgain() {
    showStart();
    setFile(null);
    type("");
    if (history.state?.draft) history.back();
  }

  function reopen(draft: Draft) {
    latest.current++;
    remember(draft.id);
    setDraftId(draft.id);
    type(draft.sent.text);
    // Only a file can be longer than the typed limit, so it keeps the file limit.
    setFile(draft.sent.text.length > MAX_TYPED ? { name: "Saved request", kind: "Text" } : null);
    opened.current = draft.report;
    setSent(draft.sent);
    setReport(draft.report);
  }

  // On load, and on Back or Forward: show what this step of history holds.
  const restore = useRef(() => {});
  useEffect(() => {
    restore.current = () => {
      const draft = history.state?.draft && loadDrafts().find((d) => d.id === history.state.draft);
      if (draft) reopen(draft);
      else if (sent) showStart();
    };
  });
  useEffect(() => {
    // After mounting, so the server's page and the browser's first paint match.
    queueMicrotask(() => {
      try {
        const typed = sessionStorage.getItem(TYPED) ?? "";
        if (typed) {
          setInput(typed);
          // Only a file can be longer than the typed limit.
          if (typed.length > MAX_TYPED) setFile({ name: "Restored text", kind: "Text" });
        }
      } catch {
        // Storage is blocked.
      }
      restore.current();
    });
    const onPop = () => restore.current();
    // A file dropped beside the box would otherwise replace the page with the file.
    const keep = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("dragover", keep);
    window.addEventListener("drop", keep);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("dragover", keep);
      window.removeEventListener("drop", keep);
    };
  }, []);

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
          onRetry={() => report && check(sent.text, MAX_FILE_CHARS, report)}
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

          <div className="mb-6 border-b border-line pb-4">
            <p className="mb-2 text-sm text-muted">
              Try an example first, or paste your own below. <b className="text-ink">Yoga studio</b> shows everything in a
              minute: it contradicts itself, and has a sample client reply.
            </p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((example, index) => (
                <button
                  key={example.name}
                  type="button"
                  onClick={() => {
                    setFile(null);
                    type(example.text);
                    check(example.text, MAX_TYPED);
                  }}
                  className={`${index ? secondary : primary} py-1 text-sm`}
                >
                  {example.name}
                </button>
              ))}
            </div>
          </div>

          <PasteBox
            value={input}
            file={file}
            autoFocus={returned}
            onChange={type}
            onFile={(loaded, text) => {
              setFile(loaded);
              type(text);
            }}
            onSubmit={() => check(input, max)}
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => check(input, max)} disabled={!length || !!problem} className={primary}>
              Check request
            </button>
            <span className="text-sm text-muted">
              {length.toLocaleString("en")} / {max.toLocaleString("en")}
              <span className="hidden [@media(hover:hover)]:inline"> · Ctrl+Enter</span>
            </span>
          </div>
          <p id="request-problem" aria-live="polite" className="mt-2 text-unclear">
            {problem}
          </p>
          <p id="request-help" className="mt-2 text-sm text-muted">
            At least 20 characters. Emails, phone numbers and links are masked before anything leaves your browser.
            Names are not detected, so remove them if needed. English only for now.
          </p>

        </main>
      )}
    </>
  );
}
