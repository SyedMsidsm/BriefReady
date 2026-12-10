"use client";

// The result screen: the client's request on the left, what we make of it on the right.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { briefDecisions, briefText, questionsText } from "../lib/export";
import { segments } from "../lib/highlight";
import type { Masked } from "../lib/mask";
import { DECISION_NAMES, LABELS, PROJECT_NAMES } from "../lib/names";
import type { Analysis, Item, Label, VagueHit } from "../lib/schema";

export interface Sent {
  text: string;
  masked: Masked[];
  vague: VagueHit[];
}

export type Report = Pick<Analysis, "projectType" | "items" | "brief" | "deliverables" | "questions"> & {
  meta: Pick<Analysis["meta"], "aiUsed" | "quotesChecked">;
};

export const button =
  "cursor-pointer rounded-control border px-4 py-2 font-semibold disabled:cursor-default disabled:opacity-50";
export const primary = `${button} border-ink bg-ink text-surface`;

const BADGES: Record<Label, { icon: string; name: string; style: string }> = {
  confirmed: { icon: "✓", name: "Confirmed", style: "bg-confirmed-bg text-confirmed" },
  unclear: { icon: "?", name: "Unclear", style: "bg-unclear-bg text-unclear" },
  missing: { icon: "–", name: "Missing", style: "bg-missing-bg text-missing" },
};

export function Badge({ label, count }: { label: Label; count?: number }) {
  const { icon, name, style } = BADGES[label];
  return (
    <span className={`inline-block rounded-badge px-2 py-px text-sm font-semibold whitespace-nowrap ${style}`}>
      {icon} {count === undefined ? name : `${count} ${name}`}
    </span>
  );
}

const TABS = [
  ["review", "Review"],
  ["brief", "Brief"],
  ["questions", "Questions"],
] as const;
type Tab = (typeof TABS)[number][0];

const TOP_QUESTIONS = 7;

/** Scrolls to the first element and marks them all for a moment. */
function show(elements: Element[]) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  elements[0]?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  // A steady mark rather than a fade, so it suits reduced motion too.
  for (const element of elements) {
    element.animate([{ backgroundColor: "var(--mark)" }, { backgroundColor: "var(--mark)" }], 1200);
  }
}

const showQuote = (id: string) => show([...document.querySelectorAll(`[data-items~="${id}"]`)]);

export function Review({ sent, report, onRetry }: { sent: Sent; report: Report | null; onRetry: () => void }) {
  const [tab, setTab] = useState<Tab>("review");

  function showItem(id: string) {
    flushSync(() => setTab("review"));
    const item = document.getElementById(`item-${id}`);
    if (!item) return;
    item.focus({ preventScroll: true });
    show([item]);
  }

  return (
    <main className="lg:grid lg:min-h-[calc(100vh-53px)] lg:grid-cols-[42%_1fr]">
      <h1 className="sr-only">Check of the client request</h1>
      <Source sent={sent} items={report?.items ?? []} onPick={showItem} />
      <div className="w-full max-w-[820px] min-w-0 p-4 md:px-8 md:py-6">
        {report ? (
          <Results report={report} tab={tab} setTab={setTab} onRetry={onRetry} />
        ) : (
          <>
            <p className="text-sm text-muted">
              <strong className="text-ink">Rule check done.</strong>{" "}
              {sent.vague.length === 1 ? "1 vague word" : `${sent.vague.length} vague words`} found · Asking the AI…
            </p>
            <div aria-hidden="true">
              {["w-2/3", "w-full", "w-5/6", "w-3/5"].map((width) => (
                <div key={width} className={`my-4 h-3.5 rounded-badge bg-line ${width}`} />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Source({ sent, items, onPick }: { sent: Sent; items: Item[]; onPick: (id: string) => void }) {
  const reachable = new Set<string>(); // one tab stop per quote, even when it is split into pieces

  return (
    <section
      aria-labelledby="source-title"
      className="border-b border-line p-4 md:p-6 lg:sticky lg:top-0 lg:max-h-screen lg:self-start lg:overflow-auto lg:border-r lg:border-b-0"
    >
      <h2 id="source-title" className="mb-3 text-sm font-semibold tracking-wider text-muted uppercase">
        Client request
      </h2>
      <p className="rounded-control border border-line bg-surface px-5 py-4 font-serif text-lg leading-8 break-words whitespace-pre-wrap">
        {segments(sent.text, items, sent.vague).map((part) => {
          const item = part.items[0];
          const tabStop = !!item && !reachable.has(item.id);
          if (item) reachable.add(item.id);
          const style = [
            part.masked && "rounded-badge bg-line px-1 font-sans text-sm text-muted",
            item && "cursor-pointer underline decoration-2 underline-offset-4",
            item?.label === "confirmed" && "decoration-confirmed decoration-solid",
            item?.label === "unclear" && "decoration-unclear decoration-dotted",
            part.vague && "rounded-badge outline-1 outline-offset-1 outline-unclear outline-dashed",
            tabStop && "focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-solid",
          ];
          return (
            <span
              key={part.start}
              className={style.filter(Boolean).join(" ") || undefined}
              title={part.vague && `Vague: ${part.vague.reason}`}
              data-items={part.items.map((i) => i.id).join(" ") || undefined}
              onClick={item && (() => onPick(item.id))}
              role={tabStop ? "button" : undefined}
              tabIndex={tabStop ? 0 : undefined}
              onKeyDown={
                tabStop
                  ? (e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      onPick(item.id);
                    }
                  : undefined
              }
            >
              {part.text}
              {part.vague && part.start + part.text.length === part.vague.end && (
                <span className="sr-only"> (vague)</span>
              )}
            </span>
          );
        })}
      </p>
      <p className="mt-3 text-sm text-muted">
        Solid underline: confirmed. Dotted underline: unclear. Dashed box: vague word.
      </p>
      {sent.masked.length > 0 && (
        <p className="mt-1 text-sm break-words text-muted">
          Masked before sending: {sent.masked.map((m) => m.value).join(", ")}
        </p>
      )}
    </section>
  );
}

function Results({
  report,
  tab,
  setTab,
  onRetry,
}: {
  report: Report;
  tab: Tab;
  setTab: (tab: Tab) => void;
  onRetry: () => void;
}) {
  const { projectType, items, brief, deliverables, questions, meta } = report;
  const [allQuestions, setAllQuestions] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = allQuestions ? questions : questions.slice(0, TOP_QUESTIONS);
  const rejected = items.filter((item) => item.rejectedQuote !== undefined);

  async function copy(text: string, done: string) {
    let message = done;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      message = "Your browser blocked copying";
    }
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2000);
  }

  const checked = (
    <strong className="text-ink">
      {meta.quotesChecked === 1 ? "1 quote" : `${meta.quotesChecked} quotes`} checked against your text
    </strong>
  );

  return (
    <>
      {!meta.aiUsed && (
        <div className="mb-4 rounded-control bg-unclear-bg p-3 text-unclear">
          The AI check is unavailable right now, so this shows the rule-based check only.{" "}
          <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-1 text-lg font-bold">{meta.aiUsed ? PROJECT_NAMES[projectType] : "Rule check"}</h2>
        {meta.aiUsed &&
          LABELS.map((label) => (
            <Badge key={label} label={label} count={items.filter((i) => i.label === label).length} />
          ))}
      </div>

      {meta.quotesChecked > 0 &&
        (rejected.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{checked} · all found</p>
        ) : (
          <details className="mt-3 text-sm text-muted">
            <summary className="cursor-pointer">
              {checked} · {rejected.length} rejected (not found)
            </summary>
            <ul className="mt-2">
              {rejected.map((item) => (
                <li key={item.id} className="mt-1">
                  The AI quoted “<span className="font-serif">{item.rejectedQuote}</span>” for{" "}
                  <b>{DECISION_NAMES[item.decision]}</b>. Those words are not in the request, so they were thrown out.
                </li>
              ))}
            </ul>
          </details>
        ))}

      <div role="tablist" aria-label="Result views" className="mt-5 mb-4 flex gap-6 border-b border-line">
        {TABS.map(([id, name], index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-controls={`panel-${id}`}
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!step) return;
              const [next] = TABS[(index + step + TABS.length) % TABS.length];
              setTab(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}
            className="-mb-px cursor-pointer border-b-2 border-transparent py-2 font-semibold text-muted aria-selected:border-ink aria-selected:text-ink"
          >
            {name}
            {id === "questions" && <span className="font-normal"> {questions.length}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="panel-review" aria-labelledby="tab-review" hidden={tab !== "review"}>
        <ul>
          {LABELS.flatMap((label) => items.filter((item) => item.label === label)).map((item) => (
            <li
              key={item.id}
              id={`item-${item.id}`}
              tabIndex={-1}
              className="grid items-start gap-x-4 gap-y-1 border-b border-line py-3.5 sm:grid-cols-[104px_1fr]"
            >
              <span>
                <Badge label={item.label} />
              </span>
              <div>
                <h3 className="font-semibold">{DECISION_NAMES[item.decision]}</h3>
                {item.quote && (
                  <blockquote className="mt-1 font-serif">
                    “
                    <button
                      type="button"
                      onClick={() => showQuote(item.id)}
                      title="Show in the request"
                      className="cursor-pointer border-b border-ink text-left"
                    >
                      {item.quote.text}
                    </button>
                    ”
                  </blockquote>
                )}
                <p className="mt-1 text-sm text-muted">{item.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief" hidden={tab !== "brief"}>
        <p className="text-sm text-muted">
          Built only from Confirmed points, in the client&apos;s words. Everything else reads “To be confirmed”.
        </p>
        <dl className="mt-2">
          {briefDecisions(projectType, brief).map((decision) => (
            <div key={decision} className="grid gap-x-3 border-b border-line py-2.5 sm:grid-cols-[150px_1fr]">
              <dt className="font-semibold">{DECISION_NAMES[decision]}</dt>
              <dd className={brief[decision] ? "font-serif" : "text-muted italic"}>
                {brief[decision] ?? "To be confirmed"}
              </dd>
            </div>
          ))}
        </dl>
        {deliverables.length > 0 && (
          <>
            <h3 className="mt-6 mb-1 font-bold">Deliverables</h3>
            <ul>
              {deliverables.map((deliverable, index) => (
                <li key={index} className="py-1">
                  {deliverable.confirmed ? (
                    <label className="flex gap-2">
                      <input type="checkbox" />
                      <span className="font-serif">{deliverable.text}</span>
                    </label>
                  ) : (
                    <span className="text-muted italic">{deliverable.text}</span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions" hidden={tab !== "questions"}>
        <p className="text-sm text-muted">
          {questions.length
            ? "Most-often-missing first, based on our study of 20 real job posts."
            : "Nothing left to ask: every point is confirmed."}
        </p>
        <ol className="mt-2 list-decimal pl-6">
          {shown.map((question) => (
            <li key={question.id} className="border-b border-line py-3 marker:font-semibold">
              {question.text}
              <p className="mt-1 text-sm text-muted">
                {question.priority === 1 && (
                  <>
                    <span className="font-semibold text-missing">High priority</span> ·{" "}
                  </>
                )}
                {question.reason}
              </p>
            </li>
          ))}
        </ol>
        {questions.length > TOP_QUESTIONS && (
          <button
            type="button"
            onClick={() => setAllQuestions(!allQuestions)}
            className="mt-3 cursor-pointer text-sm underline"
          >
            {allQuestions ? `Show the top ${TOP_QUESTIONS}` : `Show all ${questions.length} questions`}
          </button>
        )}
      </div>

      <div className="sticky bottom-0 mt-6 flex flex-wrap gap-2 border-t border-line bg-paper py-3">
        {questions.length > 0 && (
          <button type="button" onClick={() => copy(questionsText(shown), "Questions copied")} className={primary}>
            Copy questions
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            copy(
              [briefText(report), shown.length ? `QUESTIONS\n${questionsText(shown)}` : ""].filter(Boolean).join("\n\n"),
              "Brief and questions copied",
            )
          }
          className={`${button} border-line bg-surface`}
        >
          Copy brief + questions
        </button>
      </div>
      <p
        role="status"
        className={toast ? "fixed bottom-20 left-1/2 -translate-x-1/2 rounded-control bg-ink px-4 py-2 text-surface" : "sr-only"}
      >
        {toast}
      </p>
    </>
  );
}
