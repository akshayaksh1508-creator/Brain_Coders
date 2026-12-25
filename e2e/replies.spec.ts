import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const KILN = "We’re opening Kiln, a pottery studio. We need a class timetable and a gallery. We might take deposits later. No online payments at launch. I’ll send photos. Can it be up soon?";

const card = (page: Page, title: string | RegExp) => page.locator("li.card").filter({ has: page.getByRole("heading", { name: title }) });
const titles = (page: Page, column: string) => page.locator(`#column-${column} li.card h3`).allInnerTexts();

async function sort(page: Page, message = KILN) {
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(message);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.locator(".column")).toHaveCount(4);
}

async function paste(page: Page, replies: string) {
  await page.getByRole("button", { name: "Paste replies" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Client’s replies").fill(replies);
  await expect(sheet.locator(".reply-item").first()).toBeVisible();
  return sheet;
}

async function checklist(page: Page) {
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await page.getByRole("button", { name: /^Checklist/ }).click();
  await expect(page.getByRole("heading", { name: "Checklist copied" })).toBeVisible();
  const text = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  await page.getByRole("button", { name: "Done" }).click();
  return text;
}

test("numbered answers go where the client’s words put them", async ({ page }) => {
  await sort(page);
  const sheet = await paste(page, "Hi!\n1. Yes, take a £20 deposit on the site.\n2. 15 March 2027\n3. Around £2,000\n4. No, people can email us to book.\n\nThanks,\nPriya");
  await expect(sheet.locator(".reply-item")).toHaveCount(4);
  await sheet.getByRole("button", { name: "Approve clear answers" }).click();
  await sheet.getByRole("button", { name: "Apply 4 to board" }).click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => titles(page, "ask")).toEqual([]);
  expect((await titles(page, "confirmed")).join("\n")).toMatch(/£20 deposit[^]*£2,000|£2,000[^]*£20 deposit/);
  expect((await titles(page, "excluded")).join("\n")).toMatch(/book/i);
  await expect(card(page, /£20 deposit/)).toContainText("“Yes, take a £20 deposit on the site.”");
  // The date and the budget are agreed, but they are not work to quote.
  expect(await checklist(page)).toBe("[Confirmed] Class timetable page\n[Confirmed] Gallery page\n[Confirmed] Take a £20 deposit on the site");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#column-ask li.card")).toHaveCount(4);
});

test("Undo waits until the user has had time to read it", async ({ page }) => {
  await sort(page);
  const sheet = await paste(page, "3. £2,000");
  await sheet.getByRole("button", { name: "Approve", exact: true }).click();
  await sheet.getByRole("button", { name: "Apply 1 to board" }).click();
  await expect(card(page, "Budget: £2,000")).toHaveCount(1);
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(card(page, "Budget: £2,000")).toHaveCount(0);
});

test("a vague answer can only be kept as a note", async ({ page }) => {
  await sort(page);
  const sheet = await paste(page, "1. Looks good\n2. Yes");
  await expect(sheet.locator(".reply-item")).toHaveCount(2);
  await expect(sheet.locator(".reply-head option:not([value=ask]):not(:disabled)")).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "Approve clear answers" })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Add as a note" }).first().click();
  await sheet.getByRole("button", { name: "Apply 1 to board" }).click();
  await expect(page.locator("#column-ask li.card")).toHaveCount(4);
  await expect(card(page, /^Deposits/)).toContainText("Looks good");
  expect(await checklist(page)).toBe("[Confirmed] Class timetable page\n[Confirmed] Gallery page");
});

test("one question takes one answer", async ({ page }) => {
  await sort(page);
  const sheet = await paste(page, "3. £2,000\n3. £3,000");
  const [first, second] = [sheet.locator(".reply-item").nth(0), sheet.locator(".reply-item").nth(1)];
  // Only the user can say which of the two counts.
  for (const answer of [first, second]) await expect(answer).toContainText("There’s more than one answer to this question. Approve the one that counts.");
  await expect(sheet.getByRole("button", { name: "Approve clear answers" })).toHaveCount(0);
  await first.getByRole("button", { name: "Approve" }).click();
  await expect(second.getByRole("button", { name: "Approve" })).toBeDisabled();
  await expect(second).toContainText("You’ve already approved an answer to this question.");
  await first.getByRole("button", { name: "Approved" }).click();
  await second.getByRole("button", { name: "Approve" }).click();
  await sheet.getByRole("button", { name: "Apply 1 to board" }).click();
  await expect(card(page, "Budget: £3,000")).toHaveCount(1);
});

test("an answer the client took back is never approved for them", async ({ page }) => {
  await sort(page);
  const sheet = await paste(page, "1. Yes please. Actually no, leave it out.\n2. 15 March 2027");
  await expect(sheet.locator(".reply-item")).toHaveCount(3);
  await sheet.getByRole("button", { name: "Approve clear answers" }).click();
  await expect(sheet.getByRole("button", { name: "Approved" })).toHaveCount(1);
  await sheet.getByRole("button", { name: "Apply 1 to board" }).click();
  await expect(card(page, /^Deposits/)).toHaveCount(1);
  expect(await titles(page, "ask")).toEqual(expect.arrayContaining([expect.stringMatching(/^Deposits/)]));
  expect(await checklist(page)).toBe("[Confirmed] Class timetable page\n[Confirmed] Gallery page");
});

test("a second thought in the message becomes a question", async ({ page }) => {
  await sort(page, "We need a gallery and a contact form. Sorry, a booking form. Our budget is £2,000, no wait, £3,000.");
  await expect(card(page, "Contact form or booking form")).toContainText("Which one do you want?");
  await expect(card(page, "Budget")).toContainText("You gave more than one budget figure.");
  expect(await checklist(page)).toBe("[Confirmed] Gallery page");
});

test("closing the sheet keeps the pasted replies", async ({ page }) => {
  await sort(page);
  await paste(page, "3. £2,000");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const opener = page.getByRole("button", { name: "Paste replies" });
  await expect(opener).toBeFocused();
  await opener.press("Enter");
  await expect(page.getByLabel("Client’s replies")).toHaveValue("3. £2,000");
});

test("options are offered for what is open or agreed, and never printed", async ({ page }) => {
  await sort(page, "We run a cafe called Bean. We need a menu page. Maybe table bookings. No customer accounts please.");
  const options = (title: string | RegExp) => card(page, title).getByRole("button", { name: "See options" });
  await expect(options(/^Table bookings/)).toBeVisible();
  await expect(options("Menu page")).toBeVisible();
  await expect(options("Customer accounts")).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(card(page, /^Table bookings/)).toBeVisible();
  // The client's words stay. Everything else that can be pressed goes.
  await expect(page.locator(".card button:not(.quote):visible")).toHaveCount(0);
});

test("a long reply keeps its matches and buttons in reach", async ({ page }) => {
  await sort(page);
  const sheet = await paste(page, `1. Yes, on the site.\n${"We are still thinking about the rest of it.\n".repeat(100)}`);
  await expect(sheet.getByLabel("Client’s replies")).toHaveValue(/^1\. Yes/);
  const box = await sheet.getByLabel("Client’s replies").boundingBox();
  expect(box!.height).toBeLessThan(page.viewportSize()!.height * 0.35);
  // The box takes 4,000 characters. A cut-off reply is never passed over in silence.
  await expect(sheet.getByText("the end may be cut off")).toBeVisible();
  await sheet.getByLabel("Client’s replies").fill("1. Yes, on the site.");
  await expect(sheet.getByText("the end may be cut off")).toHaveCount(0);
});

test("the downloaded file keeps every label", async ({ page }) => {
  await sort(page);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .md" }).click()]);
  expect(file.suggestedFilename()).toBe("kiln-website.md");
  const text = readFileSync(await file.path(), "utf8");
  expect(text).toContain("- [ ] [Confirmed] Gallery page");
  const rows = text.split("## Questions")[0].split("\n").filter((line) => line.startsWith("- "));
  for (const row of rows) expect(row).toMatch(/^- (?:\[ ] )?\[[A-Z][a-z ]+] /);
});

test("the project type and the edits are still there after New brief", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Branding", exact: true }).click();
  await page.getByLabel("Client’s message").fill("This is Asha from Lotus Physio. We need a logo and business cards.");
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lotus Physio branding");
  await page.getByRole("button", { name: "New brief" }).click();
  await expect(page.getByRole("button", { name: "Branding", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lotus Physio branding");
});
