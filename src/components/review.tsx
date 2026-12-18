"use client";

// The result screen: the client's request on the left, what we make of it on the right.
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BOX_WAITING } from "../lib/bot-token";
import { changeType, relabel, removeItem, restoreItem } from "../lib/edit";
import { asSent } from "../lib/reply";
import { bothText, briefText, questionsText } from "../lib/export";
import { segments } from "../lib/highlight";
import { decisionName, LABELS, PROJECT_NAMES } from "../lib/names";
import type { Item, Label, ProjectType, Report, Sent, VagueHit } from "../lib/schema";
import { BriefPanel, type Edit } from "./brief-panel";
import { QuestionsPanel } from "./questions-panel";
import { ReplyBox } from "./reply-box";
import { primary, secondary } from "./styles";

const BADGES: Record<Label, { icon: string; name: string; style: string }> = {
  confirmed: { icon: "✓", name: "Confirmed", style: "bg-confirmed-bg text-confirmed" },
  unclear: { icon: "?", name: "Unclear", style: "bg-unclear-bg text-unclear" },
  missing: { icon: "–", name: "Missing", style: "bg-missing-bg text-missing" },
};

const UNCHECKED = { icon: "·", name: "Not checked", style: "bg-line text-muted" };

/** `unchecked`: the AI didn't look, so a point that isn't in the text is not "Missing", just not checked. */
export function Badge({ label, count, unchecked }: { label: Label; count?: number; unchecked?: boolean }) {
  const { icon, name, style } = unchecked ? UNCHECKED : BADGES[label];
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

export function Review({
  sent,
  report,
  boxWaiting,
  onEdit,
  onRetry,
  onExamples,
}: {
  sent: Sent;
  report: Report | null;
  boxWaiting: boolean;
  onEdit: Edit;
  onRetry: () => void;
  onExamples: () => void;
}) {
  const [tab, setTab] = useState<Tab>("review");
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that was pressed is gone, so keyboard and screen reader users start here.
  useEffect(() => heading.current?.focus(), []);

  function showItem(id: string) {
    flushSync(() => setTab("review"));
    const item = document.getElementById(`item-${id}`);
    if (!item) return;
    item.focus({ preventScroll: true });
    show([item]);
  }

  return (
    <main className="lg:grid lg:min-h-[calc(100vh-53px)] lg:grid-cols-[42%_1fr]">
      <h1 ref={heading} tabIndex={-1} className="sr-only">
        Check of the client request
      </h1>
      <Source sent={sent} items={report?.items ?? []} reply={report?.reply} onPick={showItem} />
      <div className="w-full max-w-[820px] min-w-0 p-4 md:px-8 md:py-6">
        {report ? (
          <Results
            report={report}
            sent={sent}
            vague={sent.vague}
            tab={tab}
            setTab={setTab}
            onShow={showItem}
            onEdit={onEdit}
            onRetry={onRetry}
            onExamples={onExamples}
          />
        ) : (
          <>
            <StillWorking />
            <p className="text-sm text-muted">
              <strong className="text-ink">Rule check done.</strong>{" "}
              {sent.vague.length === 1 ? "1 vague word" : `${sent.vague.length} vague words`} found · {boxWaiting ? "Waiting for the bot check." : "Asking the AI…"}
            </p>
            {boxWaiting && (
              <p className="mt-3 rounded-control bg-unclear-bg p-3 text-unclear">
                {BOX_WAITING}
              </p>
            )}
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

/** Shown while the AI works: after 10 seconds, say that it still is. */
function StillWorking() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p role="status" className="text-sm text-muted">
      {slow && "Still working. This can take up to a minute."}
    </p>
  );
}

function Source({
  sent,
  items,
  reply,
  onPick,
}: {
  sent: Sent;
  items: Item[];
  reply?: string;
  onPick: (id: string) => void;
}) {
  const reachable = new Set<string>(); // one tab stop per quote, even when it is split into pieces

  return (
    <section
      aria-labelledby="source-title"
      className="border-b border-line p-4 md:p-6 lg:sticky lg:top-0 lg:max-h-screen lg:self-start lg:overflow-auto lg:border-r lg:border-b-0"
    >
      <h2 id="source-title" className="mb-3 text-sm font-semibold tracking-wider text-muted uppercase">
        Client request
      </h2>
      {/* Short on phones so the results are on the first screen. Focusable, so it can be scrolled by keyboard. */}
      <p
        tabIndex={0}
        aria-label="Request text"
        role="group"
        className="rounded-control border border-line bg-surface px-5 py-4 font-serif text-lg leading-8 break-words whitespace-pre-wrap max-sm:max-h-44 max-sm:overflow-y-auto max-sm:px-3 max-sm:py-2 max-sm:text-base max-sm:leading-7"
      >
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
      {reply && (
        <>
          <h2 className="mt-5 mb-3 text-sm font-semibold tracking-wider text-muted uppercase">Client&apos;s reply</h2>
          <p className="rounded-control border border-line bg-surface px-5 py-4 font-serif text-lg leading-8 break-words whitespace-pre-wrap">
            {segments(reply, items, [], "reply").map((part) => (
              <span
                key={part.start}
                className={part.items.length ? "underline decoration-2 underline-offset-4" : undefined}
                data-items={part.items.map((i) => i.id).join(" ") || undefined}
              >
                {part.text}
              </span>
            ))}
          </p>
        </>
      )}
    </section>
  );
}

function Results({
  report,
  sent,
  vague,
  tab,
  setTab,
  onShow,
  onEdit,
  onRetry,
  onExamples,
}: {
  report: Report;
  sent: Sent;
  vague: VagueHit[];
  tab: Tab;
  setTab: (tab: Tab) => void;
  onShow: (id: string) => void;
  onEdit: Edit;
  onRetry: () => void;
  onExamples: () => void;
}) {
  const { projectType, items, questions, meta } = report;
  const [allQuestions, setAllQuestions] = useState(false);
  const [markdown, setMarkdown] = useState(false);
  const [withChoices, setWithChoices] = useState(true);
  const [replying, setReplying] = useState(false);
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = allQuestions ? questions : questions.slice(0, TOP_QUESTIONS);
  const toCopy = shown.filter((q) => q.text.trim()).length;
  const rejected = items.filter((item) => item.rejectedQuote !== undefined);
  const conflicts = items.filter((item) => item.conflict);

  function notify(message: string, undo?: () => void) {
    setToast({ message, undo });
    clearTimeout(timer.current);
    // Longer when there is something to undo.
    timer.current = setTimeout(() => setToast(null), undo ? 8000 : 2000);
  }

  /** `asked`: the text holds the questions, so answer codes will refer to this list. */
  async function copy(text: string, done: string, asked = false) {
    try {
      await navigator.clipboard.writeText(text);
      if (asked) onEdit((r) => ({ ...r, sentList: asSent(shown, withChoices) }));
      notify(done);
    } catch {
      notify("Your browser blocked copying");
    }
  }

  function applyReplied(next: Report, before: Report) {
    onEdit(() => next);
    // Nothing to undo when the reply only got noted as read.
    if (next.items === before.items) return;
    notify("Reply read", () => {
      onEdit(() => before);
      setToast(null);
    });
  }

  function deleteQuestion(index: number) {
    const removed = questions[index];
    onEdit((r) => ({ ...r, questions: r.questions.filter((q) => q.id !== removed.id) }));
    notify("Question deleted", () => {
      onEdit((r) => ({ ...r, questions: r.questions.toSpliced(index, 0, removed) }));
      setToast(null);
    });
  }

  function setLabel(id: string, label: "confirmed" | "unclear") {
    // The point moves to its new group, so focus follows it.
    flushSync(() => onEdit((r) => relabel(r, id, label, vague)));
    document.getElementById(`item-${id}`)?.focus();
  }

  function remove(id: string) {
    const before = report;
    flushSync(() => onEdit((r) => removeItem(r, id, vague)));
    document.getElementById("tab-review")?.focus();
    notify("Point removed", () => {
      onEdit((r) => restoreItem(r, before, id, vague));
      setToast(null);
    });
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
          The AI check is unavailable right now, so this shows the rule-based check only. {meta.notice}{" "}
          <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">
            Retry
          </button>{" "}
          ·{" "}
          <button type="button" onClick={onExamples} className="cursor-pointer font-semibold underline">
            See the examples
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="sr-only">Results</h2>
        {!meta.aiUsed && <span className="text-lg font-bold">Rule check</span>}
        <select
          aria-label="Project type"
          value={projectType}
          onChange={(e) => {
            const type = e.target.value as ProjectType;
            onEdit((r) => changeType(r, type, vague));
          }}
          className="mr-1 cursor-pointer rounded-control border border-line bg-surface px-2 py-1 text-lg font-bold"
        >
          {Object.entries(PROJECT_NAMES).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
        {meta.aiUsed &&
          LABELS.map((label) => (
            <Badge key={label} label={label} count={items.filter((i) => i.label === label).length} />
          ))}
        {conflicts.length > 0 && (
          <button
            type="button"
            onClick={() => onShow(conflicts[0].id)}
            className="cursor-pointer rounded-badge bg-missing-bg px-2 py-px text-sm font-semibold text-missing underline"
          >
            {conflicts.length === 1 ? "1 contradiction" : `${conflicts.length} contradictions`}
          </button>
        )}
      </div>

      {meta.aiUsed && items.every((item) => !item.quote) && (
        <p className="mt-3 rounded-control bg-unclear-bg p-3 text-unclear">
          Nothing in this text was recognised as part of a project request. Check that you pasted your client&apos;s
          message.
        </p>
      )}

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
                  <b>{decisionName(item.decision, projectType)}</b>. Those words are not in the request, so they were thrown out.
                </li>
              ))}
            </ul>
          </details>
        ))}

      {replying && <ReplyBox sent={sent} report={report} onApply={applyReplied} />}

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
                <Badge label={item.label} unchecked={!meta.aiUsed && item.origin === "checklist"} />
              </span>
              <div>
                <h3 className="font-semibold">{decisionName(item.decision, projectType)}</h3>
                {item.quote && (
                  <blockquote className="mt-1 font-serif">
                    <button
                      type="button"
                      onClick={() => showQuote(item.id)}
                      title="Show in the request"
                      className="cursor-pointer border-b border-ink text-left"
                    >
                      {/* Inside the button, or a long quote pushes its marks onto lines of their own. */}
                      “{item.quote.text}”
                    </button>
                    {item.quote.source === "reply" && (
                      <span className="font-sans text-sm text-muted">
                        {" "}
                        in the reply{item.was && `, was ${item.was.label}`}
                      </span>
                    )}
                  </blockquote>
                )}
                {item.conflict && (
                  <blockquote className="mt-1 font-serif">
                    <span className="font-sans text-sm text-muted">but also </span>
                    <button
                      type="button"
                      onClick={() => showQuote(item.id)}
                      title="Show in the request"
                      className="cursor-pointer border-b border-ink text-left"
                    >
                      “{item.conflict.text}”
                    </button>
                    {item.conflict.source === "reply" && <span className="font-sans text-sm text-muted"> in the reply</span>}
                  </blockquote>
                )}
                <p className="mt-1 text-sm text-muted">{item.reason}</p>
                {item.rejectedQuote === undefined && (
                  <p className="mt-1 flex gap-4 text-sm text-muted">
                    {item.quote && !item.conflict && (
                      <button
                        type="button"
                        onClick={() => setLabel(item.id, item.label === "confirmed" ? "unclear" : "confirmed")}
                        aria-label={`Mark ${item.label === "confirmed" ? "unclear" : "confirmed"}: ${decisionName(item.decision, projectType)}`}
                        className="cursor-pointer underline"
                      >
                        Mark {item.label === "confirmed" ? "unclear" : "confirmed"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      aria-label={`Remove ${decisionName(item.decision, projectType)}`}
                      className="cursor-pointer underline"
                    >
                      Remove
                    </button>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief" hidden={tab !== "brief"}>
        <BriefPanel report={report} onEdit={onEdit} />
      </div>

      <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions" hidden={tab !== "questions"}>
        <p className="text-sm text-muted">
          {questions.length
            ? "Most-often-missing first, based on our study of 20 real job posts. Edit the questions and their choices, reorder or delete before copying."
            : "No questions to send."}
        </p>
        {questions.length > 0 && (
          <label className="mt-2 flex cursor-pointer items-center gap-1.5 text-sm">
            <input type="checkbox" checked={withChoices} onChange={(e) => setWithChoices(e.target.checked)} />
            Copy with answer choices (“Other” is added to each list)
          </label>
        )}
        <QuestionsPanel shown={shown} unchecked={!meta.aiUsed} onEdit={onEdit} onDelete={deleteQuestion} />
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

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-2 border-t border-line bg-paper py-3 max-sm:gap-1.5 max-sm:py-2 max-sm:text-sm max-sm:[&>button]:px-2.5 max-sm:[&>button]:py-1.5">
        {toCopy > 0 && (
          <button
            type="button"
            onClick={() => copy(questionsText(shown, { choices: withChoices }), "Questions copied", true)}
            className={primary}
          >
            Copy {toCopy} {toCopy === 1 ? "question" : "questions"}
          </button>
        )}
        <button type="button" onClick={() => copy(briefText(report, markdown), "Brief copied")} className={secondary}>
          Copy brief
        </button>
        <button
          type="button"
          onClick={() => copy(bothText(report, shown, markdown, withChoices), "Brief and questions copied", true)}
          className={secondary}
        >
          Copy both
        </button>
        <button
          type="button"
          aria-expanded={replying}
          onClick={() => {
            // The box is at the top of the results; its field takes the focus and scrolls there.
            if (replying) document.getElementById("reply")?.focus();
            else setReplying(true);
          }}
          className={secondary}
        >
          <span className="max-sm:hidden">Got the client&apos;s reply? Paste it here</span>
          <span className="sm:hidden">Paste client&apos;s reply</span>
        </button>
        <label className="flex cursor-pointer items-center gap-1.5 text-sm text-muted">
          <input type="checkbox" checked={markdown} onChange={(e) => setMarkdown(e.target.checked)} />
          as Markdown
        </label>
      </div>
      <div
        role="status"
        className={
          toast
            ? "fixed bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-4 rounded-control bg-ink px-4 py-2 whitespace-nowrap text-surface"
            : "sr-only"
        }
      >
        {toast?.message}
        {toast?.undo && (
          <button type="button" onClick={toast.undo} className="cursor-pointer font-semibold underline">
            Undo
          </button>
        )}
      </div>
    </>
  );
}
