"use client";

import { buildBrief } from "../lib/brief";
import { briefDecisions, NOT_CONFIRMED } from "../lib/export";
import { decisionName } from "../lib/names";
import type { Report } from "../lib/schema";
import { field, secondary } from "./styles";

export type Edit = (change: (report: Report) => Report) => void;

export function BriefPanel({ report, onEdit }: { report: Report; onEdit: Edit }) {
  const { projectType, brief, deliverables, assumptions = [] } = report;
  const confirmed = buildBrief(report.items);
  const setAssumptions = (change: (list: string[]) => string[]) =>
    onEdit((r) => ({ ...r, assumptions: change(r.assumptions ?? []) }));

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
              {decisionName(decision, projectType)}
            </label>
            <div>
              <textarea
                id={`brief-${decision}`}
                rows={1}
                value={brief[decision] ?? ""}
                placeholder="To be confirmed"
                onChange={(e) => onEdit((r) => ({ ...r, brief: { ...r.brief, [decision]: e.target.value } }))}
                className={`${field} font-serif`}
              />
              {brief[decision]?.trim() && !confirmed[decision] && (
                <p className="mt-1 text-sm text-muted">Added by you. Copied as {NOT_CONFIRMED}.</p>
              )}
            </div>
          </div>
        ))}
      </div>
          <h3 className="mt-6 mb-1 font-bold">Deliverables</h3>
          {deliverables.length === 0 && <p className="text-sm text-muted">None yet.</p>}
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
                  autoFocus={!deliverable.text}
                  placeholder="What you will hand over"
                  className={`${field} ${deliverable.confirmed ? "font-serif" : "text-muted italic"}`}
                />
                <button
                  type="button"
                  onClick={() => onEdit((r) => ({ ...r, deliverables: r.deliverables.filter((_, i) => i !== index) }))}
                  aria-label={`Delete deliverable ${index + 1}`}
                  className={`${secondary} py-1.5`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onEdit((r) => ({ ...r, deliverables: [...r.deliverables, { text: "", confirmed: true }] }))}
            className={`${secondary} mt-1 py-1 text-sm`}
          >
            Add a deliverable
          </button>
      <h3 className="mt-6 mb-1 font-bold">Assumptions</h3>
      <p className="text-sm text-muted">
        Your own guesses. They are copied under their own heading, marked as not confirmed by the client.
      </p>
      <ul>
        {assumptions.map((assumption, index) => (
          <li key={index} className="flex items-start gap-2 py-1">
            <textarea
              rows={1}
              value={assumption}
              autoFocus={!assumption}
              placeholder="For example: the client will supply all photos"
              onChange={(e) => setAssumptions((list) => list.map((a, i) => (i === index ? e.target.value : a)))}
              aria-label={`Assumption ${index + 1}`}
              className={field}
            />
            <button
              type="button"
              onClick={() => setAssumptions((list) => list.filter((_, i) => i !== index))}
              aria-label={`Delete assumption ${index + 1}`}
              className={`${secondary} py-1.5`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setAssumptions((list) => [...list, ""])}
        className={`${secondary} mt-1 py-1 text-sm`}
      >
        Add an assumption
      </button>
    </>
  );
}
