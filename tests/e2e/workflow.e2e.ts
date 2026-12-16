// The whole journey a judge takes, with an accessibility scan at each screen (SPEC section 13).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("example, review, edit, copy and reopen", async ({ page }) => {
  await page.goto("/");
  await expectAccessible(page);

  await page.getByRole("button", { name: "Bakery website" }).click();
  await expect(page.getByRole("tablist")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/quotes checked against your text/)).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await expectAccessible(page);

  // Correcting the result: relabel, remove and undo, change the project type.
  await page.getByRole("button", { name: "Mark unclear: Budget" }).click();
  await expect(page.getByText("You marked this unclear")).toBeVisible();
  await page.getByRole("button", { name: "Mark confirmed: Budget" }).click();
  await page.getByRole("button", { name: "Remove Budget" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Mark unclear: Budget" })).toBeVisible();
  await page.getByLabel("Project type").selectOption("mobile_app");
  await expect(page.getByRole("button", { name: "Remove Platforms" })).toBeVisible();
  await page.getByLabel("Project type").selectOption("website");
  await expectAccessible(page);

  await page.getByRole("tab", { name: "Brief" }).click();
  await page.getByLabel("Deadline", { exact: true }).fill("1 February");
  await page.getByRole("button", { name: "Add an assumption" }).click();
  await page.getByLabel("Assumption 1", { exact: true }).fill("The client supplies the photos");
  await expectAccessible(page);

  await page.getByRole("tab", { name: /Questions/ }).click();
  await page.getByLabel("Question 1", { exact: true }).fill("My own question?");
  await page.getByLabel("Choices for question 1, one per line").fill("Red\nBlue");
  await page.getByRole("button", { name: /^Copy \d+ questions$/ }).click();
  await expect(page.getByText("Questions copied")).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r", "")).toContain(
    "1. My own question?\n   a) Red\n   b) Blue\n   c) Other",
  );
  expect(await noSidewaysScroll(page)).toBe(true);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Copy both" }).click();
  await expect(page.getByText("Brief and questions copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Deadline: 1 February");
  expect(copied).toContain("- The client supplies the photos");
  expect(copied).toContain("1. My own question?");

  // The edit survives a reload, through Recent.
  await page.reload();
  await page.getByRole("button", { name: /Recent/ }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: /^Hi, we're a small bakery/ }).click();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel("Question 1", { exact: true })).toHaveValue("My own question?");
});

test("answer codes from the client fill the brief", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.getByRole("button", { name: /^Copy \d+ questions$/ }).click();
  await expect(page.getByText("Questions copied")).toBeVisible();

  await page.getByRole("button", { name: "Got the client's reply? Paste it here" }).click();
  await page.getByLabel("The client's reply").fill("1b, 2a, 9z");
  await page.getByRole("button", { name: "Read reply" }).click();
  await expect(page.getByText("Revisions: Missing → Confirmed (2 rounds)")).toBeVisible();
  await expect(page.getByText("there is no question 9")).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await expectAccessible(page);

  // What was masked in the request stays with the request, above the reply.
  const note = await page.getByText("Masked before sending").boundingBox();
  const replyTitle = await page.getByRole("heading", { name: "Client's reply" }).boundingBox();
  expect(note!.y).toBeLessThan(replyTitle!.y);

  // The same reply again changes nothing.
  await page.getByRole("button", { name: "Read reply" }).click();
  await expect(page.getByText("Nothing new")).toBeVisible();

  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByLabel("Revisions", { exact: true })).toHaveValue("2 rounds");
});

test("an uploaded text file is read into the box", async ({ page }) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "request.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("We need a website with a booking form. Our budget is $900."),
  });
  await expect(page.getByLabel("Client request")).toHaveValue(/booking form/);
  await expect(page.getByText("read in your browser, not uploaded")).toBeVisible();
  await expectAccessible(page);
});

test("a sample reply in ordinary words fills the brief", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.getByRole("button", { name: "Got the client's reply? Paste it here" }).click();
  await page.getByRole("button", { name: "Try a sample reply" }).click();
  await page.getByRole("button", { name: "Read reply" }).click();

  await expect(page.getByText(/Revisions: Missing → Confirmed/)).toBeVisible();
  await expect(page.getByText(/Deadline: Unclear → Confirmed/)).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Read reply" }).click();
  await expect(page.getByText("Nothing new: this reply was already read.")).toBeVisible();
});

test("with the reply reader down, codes still apply and the text stays", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.route("**/api/analyze", (route) => route.abort());
  // No bot check in this test, so nothing waits for it.
  await page.route("**/turnstile/**", (route) => route.abort());
  await page.getByRole("button", { name: "Got the client's reply? Paste it here" }).click();
  const box = page.getByLabel("The client's reply");
  await box.fill("1b\nand we need it live by June");
  await page.getByRole("button", { name: "Read reply" }).click();

  await expect(page.getByText("Only answer codes were read")).toBeVisible({ timeout: 30_000 });
  await expect(box).toHaveValue("1b\nand we need it live by June");
  await expect(page.getByRole("button", { name: "Read reply" })).toBeEnabled();
});

test("a request that contradicts itself is flagged, and the answer settles it", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/analyze", (route) => route.abort()); // the rules alone find it
  await page.route("**/turnstile/**", (route) => route.abort());
  await page.getByLabel("Client request").fill("We need a website with three - four pages. Our brief says 8 pages.");
  await page.getByRole("button", { name: "Check request" }).click();

  const chip = page.getByRole("button", { name: "1 contradiction" });
  await expect(chip).toBeVisible({ timeout: 30_000 });
  await chip.click();
  await expect(page.getByText("but also")).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await expectAccessible(page);

  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel(/^Question \d+$/).first()).toHaveValue(/Which is correct\?/);
  await page.getByRole("button", { name: /^Copy \d+ questions$/ }).click();
  await page.getByRole("button", { name: "Got the client's reply? Paste it here" }).click();
  await page.getByLabel("The client's reply").fill("1b");
  await page.getByRole("button", { name: "Read reply" }).click();
  await expect(chip).toHaveCount(0);
});
