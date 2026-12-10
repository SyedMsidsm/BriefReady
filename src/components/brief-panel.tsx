"use client";

import { briefDecisions } from "../lib/export";
import { DECISION_NAMES } from "../lib/names";
import type { Report } from "../lib/schema";
import { field } from "./styles";

export type Edit = (change: (report: Report) => Report) => void;

export function BriefPanel({ report, onEdit }: { report: Report; onEdit: Edit }) {
  const { projectType, brief, deliverables } = report;

  const editDeliverable = (index: number, change: { text: string } | { done: boolean }) =>
    onEdit((r) => ({
      ...r,
      deliverables: r.deliverables.map((d, i) => (i === index ? { ...d, ...change } : d)),
    }));

  return (
    <>
      <p className="text-sm text-muted">
        Built only from Confirmed points, in the client&apos;s words. You can edit any field.
      </p>
      <div className="mt-2">
        {briefDecisions(projectType, brief).map((decision) => (
          <div key={decision} className="grid items-start gap-x-3 border-b border-line py-2 sm:grid-cols-[150px_1fr]">
            <label htmlFor={`brief-${decision}`} className="py-1.5 font-semibold">
              {DECISION_NAMES[decision]}
            </label>
            <textarea
              id={`brief-${decision}`}
              rows={1}
              value={brief[decision] ?? ""}
              placeholder="To be confirmed"
              onChange={(e) => onEdit((r) => ({ ...r, brief: { ...r.brief, [decision]: e.target.value } }))}
              className={`${field} font-serif`}
            />
          </div>
        ))}
      </div>
      {deliverables.length > 0 && (
        <>
          <h3 className="mt-6 mb-1 font-bold">Deliverables</h3>
          <ul>
            {deliverables.map((deliverable, index) => (
              <li key={index} className="flex items-start gap-2 py-1">
                <input
                  type="checkbox"
                  checked={!!deliverable.done}
                  onChange={(e) => editDeliverable(index, { done: e.target.checked })}
                  aria-label={`Done: ${deliverable.text}`}
                  className="mt-2.5 size-4"
                />
                <textarea
                  rows={1}
                  value={deliverable.text}
                  onChange={(e) => editDeliverable(index, { text: e.target.value })}
                  aria-label={`Deliverable ${index + 1}`}
                  className={`${field} ${deliverable.confirmed ? "font-serif" : "text-muted italic"}`}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
