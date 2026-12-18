"use client";

import type { Question } from "../lib/schema";
import type { Edit } from "./brief-panel";
import { field } from "./styles";

const tool =
  "size-8 cursor-pointer rounded-control border border-line bg-surface text-muted disabled:cursor-default disabled:opacity-40";

/** `shown` is the start of the report's question list, so positions match. */
export function QuestionsPanel({
  shown,
  unchecked,
  onEdit,
  onDelete,
}: {
  shown: Question[];
  unchecked: boolean;
  onEdit: Edit;
  onDelete: (index: number) => void;
}) {
  const move = (from: number, to: number) =>
    onEdit((r) => {
      const questions = [...r.questions];
      [questions[from], questions[to]] = [questions[to], questions[from]];
      return { ...r, questions };
    });

  return (
    <ol className="mt-2">
      {shown.map((question, index) => (
        <li key={question.id} className="flex items-start gap-2 border-b border-line py-3">
          <span aria-hidden="true" className="w-5 py-1.5 font-semibold">
            {index + 1}.
          </span>
          <div className="min-w-0 flex-1">
            <textarea
              rows={2}
              value={question.text}
              aria-label={`Question ${index + 1}`}
              onChange={(e) =>
                onEdit((r) => ({
                  ...r,
                  questions: r.questions.map((q) => (q.id === question.id ? { ...q, text: e.target.value } : q)),
                }))
              }
              className={field}
            />
            <textarea
              rows={Math.max(2, question.options?.length ?? 0)}
              value={question.options?.join("\n") ?? ""}
              aria-label={`Choices for question ${index + 1}, one per line`}
              placeholder="Answer choices, one per line"
              onChange={(e) =>
                onEdit((r) => ({
                  ...r,
                  questions: r.questions.map((q) =>
                    q.id === question.id ? { ...q, options: e.target.value.split("\n") } : q,
                  ),
                }))
              }
              className={`${field} mt-1 text-sm`}
            />
            <p className="mt-1 text-sm text-muted">
              {question.priority === 1 && (
                <>
                  <span className="font-semibold text-missing">High priority</span> ·{" "}
                </>
              )}
              {unchecked ? question.reason.replace(/: missing$/, ": not checked") : question.reason}
            </p>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row">
            <button
              type="button"
              className={tool}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
              aria-label={`Move question ${index + 1} up`}
            >
              ↑
            </button>
            <button
              type="button"
              className={tool}
              disabled={index === shown.length - 1}
              onClick={() => move(index, index + 1)}
              aria-label={`Move question ${index + 1} down`}
            >
              ↓
            </button>
            <button type="button" className={tool} onClick={() => onDelete(index)} aria-label={`Delete question ${index + 1}`}>
              ✕
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}
