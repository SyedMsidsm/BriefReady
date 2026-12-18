// The whole journey a judge takes, with an accessibility scan at each screen (SPEC section 13).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** `only` limits the scan to an open popover: what it covers would count as too small to press. */
async function expectAccessible(page: Page, only?: string) {
  const axe = new AxeBuilder({ page });
  if (only) axe.include(only);
  const { violations } = await axe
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

  await page.getByRole("button", { name: /client's reply/ }).click();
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
  await page.getByRole("button", { name: /client's reply/ }).click();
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
  await page.getByRole("button", { name: /client's reply/ }).click();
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
  // The AI didn't look, so what isn't in the text is "Not checked", never "Missing".
  await expect(page.getByText("Not checked").first()).toBeVisible();
  await expect(page.getByText("– Missing")).toHaveCount(0);
  await chip.click();
  await expect(page.getByText("but also")).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await expectAccessible(page);

  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel(/^Question \d+$/).first()).toHaveValue(/Which is correct\?/);
  await page.getByRole("button", { name: /^Copy \d+ questions$/ }).click();
  await page.getByRole("button", { name: /client's reply/ }).click();
  await page.getByLabel("The client's reply").fill("1b");
  await page.getByRole("button", { name: "Read reply" }).click();
  await expect(chip).toHaveCount(0);
});

const start = (page: Page) => page.getByRole("heading", { name: "Know what your client actually asked for." });
const box = (page: Page) => page.getByLabel("Client request");

test("refresh, Back, New request and the same request again", async ({ page }) => {
  let asked = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/analyze")) asked++;
  });
  await page.goto("/");
  await box(page).fill("Half typed request from priya@example.com");
  await page.reload();
  await expect(box(page)).toHaveValue("Half typed request from [email]");

  await page.getByRole("button", { name: "Bakery website" }).click();
  await expect(page.getByRole("tablist")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.getByLabel("Budget", { exact: true }).fill("Typed by me");

  await page.reload();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("Typed by me");

  await page.goBack();
  await expect(start(page)).toBeVisible();
  await expect(box(page)).toHaveValue(/small bakery/);
  await page.goForward();
  await expect(page.getByRole("tablist")).toBeVisible();

  await page.getByRole("button", { name: "New request" }).click();
  await expect(box(page)).toHaveValue("");

  // The same request again opens what was saved, without asking the AI twice.
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("Typed by me");
  expect(asked).toBe(1);
});

test("bad input, a damaged save and clearing drafts", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("?!?!?!?!?!?!?!?!?!?!?!?!?!");
  await expect(page.getByText("doesn't look like a project request")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check request" })).toBeDisabled();

  // A file dropped beside the box is refused by the page, not opened by the browser.
  const prevented = await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["x"], "x.txt"));
    return !document.querySelector("h1")!.dispatchEvent(
      new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }),
    );
  });
  expect(prevented).toBe(true);

  await page.evaluate(() => {
    const report = { items: [null], meta: null };
    localStorage.setItem("briefready.drafts", JSON.stringify([{ id: "1", sent: { text: "x" }, report }, 7]));
  });
  await page.reload();
  await page.getByRole("button", { name: /Recent/ }).click();
  await expect(page.getByText("Nothing saved yet.")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Logo refresh" }).click();
  await expect(page.getByRole("tablist")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Recent/ }).click();
  await page.getByRole("button", { name: "Clear all drafts" }).click();
  await expect(page.getByText("All drafts cleared.")).toBeVisible();
  await expectAccessible(page, "#recent-drafts");
  await page.locator("#recent-drafts").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: /^Our café/ })).toBeVisible();
});

test("a slow AI says it is still working, and Retry keeps what was typed", async ({ page }) => {
  await page.clock.install();
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/turnstile/**", (route) => route.abort());
  await page.route("**/api/analyze", async (route) => {
    await held;
    await route.abort();
  });
  await page.goto("/");
  await box(page).fill("We need a website for our bakery with a booking form.");
  await page.getByRole("button", { name: "Check request" }).click();
  await expect(page.getByText("Rule check done.", { exact: true })).toBeVisible();
  await page.clock.fastForward(11_000);
  await expect(page.getByText("Still working.")).toBeVisible();
  answer();
  await page.clock.fastForward(30_000);

  await expect(page.getByRole("tablist")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.getByLabel("Budget", { exact: true }).fill("Typed by me");
  await page.getByRole("button", { name: "Retry" }).click();
  await page.clock.fastForward(30_000);
  await expect(page.getByRole("tablist")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("Typed by me");
});

test("the whole journey on the yoga example: contradiction, questions, reply, brief", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Yoga studio" }).click();
  await expect(page.getByRole("button", { name: "1 contradiction" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /^Copy \d+ questions$/ }).click();
  await expect(page.getByText("Questions copied")).toBeVisible();
  await page.getByRole("button", { name: /client's reply/ }).click();
  await page.getByRole("button", { name: "Try a sample reply" }).click();
  await page.getByRole("button", { name: "Read reply" }).click();
  await expect(page.getByText(/Revisions: Missing → Confirmed/)).toBeVisible();
  await expect(page.getByRole("button", { name: "1 contradiction" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Brief" }).click();
  await page.getByRole("button", { name: "Add a deliverable" }).click();
  const added = page.getByLabel(/^Deliverable \d+$/).last();
  await added.fill("A one-page style guide");
  const lines = await page.getByLabel(/^Deliverable \d+$/).count();
  await expectAccessible(page);
  await page.getByRole("button", { name: `Delete deliverable ${lines}` }).click();
  await expect(page.getByLabel(/^Deliverable \d+$/)).toHaveCount(lines - 1);
  expect(await noSidewaysScroll(page)).toBe(true);
});

test("on a phone the results start on the first screen", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
  await page.goto("/");
  await page.getByRole("button", { name: "Yoga studio" }).click();
  const counts = page.getByText(/\d+ Confirmed/);
  await expect(counts).toBeVisible({ timeout: 30_000 });
  expect((await counts.boundingBox())!.y).toBeLessThan(page.viewportSize()!.height - 120);
});

test("a wrong address, the tab icon and the shared-link picture", async ({ page }) => {
  const missing = await page.goto("/nothing-here");
  expect(missing!.status()).toBe(404);
  await expectAccessible(page);
  await page.getByRole("link", { name: "Go to the start" }).click();
  await expect(start(page)).toBeVisible();
  for (const selector of ['link[rel="icon"]', 'meta[property="og:image"]']) {
    const found = page.locator(selector).first();
    const address = (await found.getAttribute("href")) ?? (await found.getAttribute("content"))!;
    const url = new URL(address, "http://x"); // the path, on whichever site is under test
    const file = await page.request.get(url.pathname + url.search);
    expect(file.ok(), selector).toBe(true);
  }
});
