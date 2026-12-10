import { expect, test } from "vitest";
import { modelOutput } from "../../src/lib/schema";

const item = { decision: "budget", label: "confirmed", summary: "Budget is $500", quote: "budget is $500", reason: "Stated" };

test("accepts a well-formed model answer, and rejects a model that claims 'missing'", () => {
  expect(modelOutput.safeParse({ projectType: "website", items: [item] }).success).toBe(true);
  expect(
    modelOutput.safeParse({ projectType: "website", items: [{ ...item, label: "missing" }] }).success,
  ).toBe(false);
});
