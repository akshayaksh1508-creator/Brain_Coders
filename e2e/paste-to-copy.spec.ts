import { expect, test, type Page } from "@playwright/test";

const KILN = "We’re opening Kiln, a pottery studio. We need a class timetable and a gallery. We might take deposits later. No online payments at launch. I’ll send photos. Can it be up soon?";
const CLINIC = "Hello, this is Asha from Lotus Physio. We need a page for our treatments and a contact form. We might want online booking. No blog. I’ll send the staff photos. Our old site is slow. Budget is around 60k.";

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 900;
const clipboard = async (page: Page) => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
const card = (page: Page, title: string | RegExp) => page.locator("li.card").filter({ has: page.getByRole("heading", { name: title }) });

async function sort(page: Page, message: string) {
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(message);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByRole("heading", { name: "Confirmed", exact: false }).first()).toBeVisible();
}

async function edit(page: Page, title: string, text: string) {
  await page.getByRole("button", { name: `Edit ${title}` }).click();
  await page.getByLabel("Edit this card").fill(text);
  await page.getByRole("button", { name: "Save", exact: true }).click();
}

async function copy(page: Page, kind: string) {
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(`^${kind}`) }).click();
  await expect(page.getByRole("heading", { name: `${kind} copied` })).toBeVisible();
  const text = await clipboard(page);
  await page.getByRole("button", { name: "Done" }).click();
  return text;
}

test("paste, edit, warning, copy", async ({ page }) => {
  await sort(page, KILN);
  await edit(page, "Deposits, maybe later", "Take deposits online");
  await expect(page.getByText("Your edit turns “might” into a promise.", { exact: false }).and(page.locator(".warning:visible")).first()).toBeVisible();
  if (isPhone(page)) await page.keyboard.press("Escape");
  expect(await copy(page, "Checklist")).toBe("[Confirmed] Class timetable page\n[Confirmed] Gallery page");
  const brief = await copy(page, "Brief");
  expect(brief).toContain("[Needs review] Take deposits online.");
  for (const line of brief.split("\n")) expect(line).toMatch(/^\[[A-Z]/);
});

test("the three ways out of a flagged edit", async ({ page }) => {
  await sort(page, CLINIC);
  const title = "Online booking, maybe";
  const flagged = () => (isPhone(page) ? page.getByRole("dialog") : card(page, "Online booking"));

  await edit(page, title, "Online booking");
  await flagged().getByRole("button", { name: "Undo" }).click();
  await expect(card(page, title)).toBeVisible();

  await edit(page, title, "Online booking");
  await flagged().getByRole("button", { name: "Ask Lotus Physio" }).click();
  await expect(page.getByText("Nothing was sent")).toBeVisible();
  await expect(card(page, title)).toContainText("Still off the checklist");

  await edit(page, title, "Online booking");
  await flagged().getByRole("button", { name: "Keep as our idea" }).click();
  await expect(card(page, "Online booking")).toContainText("Proposed by us");
  expect(await copy(page, "Brief")).toContain("[Proposed by us] Online booking. Our idea. Lotus Physio wrote “We might want online booking.”");
  expect(await copy(page, "Checklist")).not.toMatch(/booking/i);
});

test("an edit still being typed cannot slip into the copy", async ({ page }) => {
  test.skip(isPhone(page), "On a phone the edit sheet covers the copy bar");
  await sort(page, KILN);
  await page.getByRole("button", { name: "Edit Gallery page" }).click();
  await page.getByLabel("Edit this card").fill("Gallery page with online shop");
  expect(await copy(page, "Checklist")).toBe("[Confirmed] Class timetable page");
});

test("a chat with emoji is quoted as typed and says what is left over", async ({ page }) => {
  await sort(page, "[22/12/26, 9:14 pm] Priya: hey 👋 we need a menu page\n[22/12/26, 9:15 pm] Priya: also a blog 🙂\n[22/12/26, 9:15 pm] Priya: that can wait tho\n[22/12/26, 9:16 pm] Priya: we open on 5 May and need a gallery 🙏\n[22/12/26, 9:17 pm] Priya: ❌ online payments");
  await expect(card(page, "Blog page")).toContainText("then wrote “that can wait tho”");
  expect(await copy(page, "Checklist")).toBe("[Confirmed] Menu page\n[Confirmed] Gallery page");
  expect(await copy(page, "Brief")).toContain("[Confirmed exclusion] No online payments. Priya wrote “❌ online payments”");
  if (isPhone(page)) await page.getByRole("button", { name: "Review", exact: true }).click();
  await expect(page.getByText("Only part of this is on a card. Check the rest yourself.")).toBeVisible();
});

test("an unused sentence stays visible and can be added", async ({ page }) => {
  await sort(page, KILN);
  if (isPhone(page)) await page.getByRole("button", { name: "Review", exact: true }).click();
  await expect(page.getByText("Not used yet. It’s background, not a task.")).toBeVisible();
  await page.getByRole("button", { name: "Add as context" }).click();
  await expect(page.getByText("Kiln is a new pottery studio.").first()).toBeVisible();
  if (isPhone(page)) await page.getByRole("button", { name: "Close" }).click();
  expect(await copy(page, "Brief")).toContain("[Project context] Kiln is a new pottery studio.");
  expect(await copy(page, "Checklist")).not.toContain("pottery");
});

test("questions lead when there is no room for four columns", async ({ page }) => {
  await sort(page, KILN);
  const names = () => page.locator(".column h2").allInnerTexts().then((all) => all.map((text) => text.replace(/\s*\d+$/, "")));
  if (!isPhone(page)) {
    expect(await names()).toEqual(["Confirmed", "Kiln provides", "Ask Kiln", "Not included"]);
    await page.setViewportSize({ width: 1024, height: 768 });
  }
  await expect.poll(names).toEqual(["Ask Kiln", "Confirmed", "Kiln provides", "Not included"]);
});

test("columns line up and short cards stay short", async ({ page }) => {
  test.skip(isPhone(page), "Four columns are for wide screens");
  await sort(page, CLINIC);
  await expect(page.locator(".board-dropping")).toHaveCount(0);
  const tops = await page.locator(".column .cards").evaluateAll((lists) => lists.map((list) => Math.round(list.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  expect((await card(page, "Blog").boundingBox())!.height).toBeLessThan(120);
});

test("the folded list shows where each sentence went", async ({ page }) => {
  await sort(page, KILN);
  if (isPhone(page)) await page.getByRole("button", { name: "Review", exact: true }).click();
  const row = page.getByRole("button", { name: /We need a class timetable and a gallery.*Confirmed: Class timetable page, Gallery page/ });
  await expect(row).toBeHidden();
  await page.getByText("Where each sentence went").click();
  await row.click();
  await expect(page.locator("li.card-lit")).toHaveCount(2);
});

test("showing a tentative card draws a line under its exact word, and leaves the text alone", async ({ page }) => {
  await sort(page, KILN);
  await card(page, "Deposits, maybe later").locator(".quote-link").click();
  const bubble = page.locator(".bubble:visible");
  const cue = bubble.locator(".cue");
  await expect(cue).toHaveCount(1);
  await expect(cue).toHaveText("might");
  // Inside the clause that is already marked, which keeps its column underline.
  await expect(bubble.locator("mark .cue")).toHaveCount(1);
  await expect(cue.locator("xpath=ancestor::mark[1]")).toHaveClass("went-ask");
  await expect(cue.locator("xpath=ancestor::mark[1]")).toContainText("We might take deposits later");
  expect((await bubble.innerText()).replace(/\s+/g, " ").trim()).toBe(KILN);
  // A card without a tentative word gets the mark but no line.
  if (isPhone(page)) await page.getByRole("button", { name: "Close" }).click();
  await card(page, "Gallery page").locator(".quote-link").click();
  await expect(page.locator(".bubble:visible mark").first()).toBeVisible();
  await expect(page.locator(".bubble:visible .cue")).toHaveCount(0);
});

test("picking a sentence draws the line only inside that sentence", async ({ page }) => {
  await sort(page, KILN);
  if (isPhone(page)) await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByText("Where each sentence went").click();
  await page.locator("button.place").filter({ hasText: "“We might take deposits later.”" }).click();
  if (isPhone(page)) await page.getByRole("button", { name: "View", exact: true }).or(page.getByRole("button", { name: "Review", exact: true })).click();
  const cue = page.locator(".bubble:visible .cue");
  await expect(cue).toHaveText("might");
  await expect(cue.locator("xpath=ancestor::mark[1]")).toContainText("might take deposits");
});

test("with reduced motion the line is simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sort(page, KILN);
  await card(page, "Deposits, maybe later").locator(".quote-link").click();
  const cue = page.locator(".bubble:visible .cue");
  await expect(cue).toHaveText("might");
  expect(await cue.evaluate((element) => [element.getAnimations().length, getComputedStyle(element).backgroundSize])).toEqual([0, "100% 1.5px"]);
});

test("every card shows the client’s words or says there are none", async ({ page }) => {
  await sort(page, CLINIC);
  for (const text of await page.locator("li.card .quote").allInnerTexts()) {
    const quote = /“([^”]+)”/.exec(text)?.[1];
    if (quote) expect(CLINIC).toContain(quote);
    else expect(text).toBe("Not in Lotus Physio’s message");
  }
  expect(await page.locator("li.card").count()).toBe(await page.locator("li.card .quote").count());
});

test("Move to explains a blocked move and changes nothing", async ({ page }) => {
  await sort(page, KILN);
  const before = await copy(page, "Everything");
  await page.getByRole("button", { name: "More for Deposits, maybe later" }).click();
  await card(page, "Deposits, maybe later").getByRole("button", { name: "Confirmed", exact: true }).click();
  await expect(card(page, "Deposits, maybe later")).toContainText("Kiln wrote “might”");
  expect(await copy(page, "Everything")).toBe(before);
});

test("dragging follows the same rules", async ({ page }) => {
  test.skip(isPhone(page), "Phones use Move to");
  await sort(page, KILN);
  await card(page, "Deposits, maybe later").dragTo(page.locator("#column-confirmed"));
  await expect(page.locator("#column-confirmed li.card")).toHaveCount(2);
  await expect(page.getByText("Deposits is still open.")).toBeVisible();
  await card(page, "Gallery page").dragTo(page.locator("#column-ask"));
  await expect(page.locator("#column-confirmed li.card")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#column-confirmed li.card")).toHaveCount(2);
});

test("a blocked clipboard is never called copied", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) } }));
  await sort(page, KILN);
  await page.getByRole("button", { name: "Copy questions" }).click();
  await expect(page.getByRole("heading", { name: "Copy questions yourself" })).toBeVisible();
  await expect(page.getByText("Questions copied")).toHaveCount(0);
  await expect(page.getByLabel("Text to copy")).toHaveValue(/^Hi Kiln team/);
});

test("a double-click opens a panel once and presses nothing inside it", async ({ page }) => {
  await sort(page, KILN);
  const panel = page.getByRole("dialog");
  for (const [button, title] of [["Copy", /^Copy/], ["Paste replies", "Paste Kiln’s replies"]] as const) {
    await page.getByRole("button", { name: button, exact: true }).dblclick();
    await expect(panel.getByRole("heading", { name: title })).toBeVisible();
    // A real click outside still closes it.
    await page.mouse.click(4, 4);
    await expect(panel, button).toHaveCount(0);
  }
  await page.getByRole("button", { name: "See options" }).first().dblclick();
  await expect(panel).toBeVisible();
  await expect(panel.locator('[aria-pressed="true"]')).toHaveCount(0);
});

test("a double-click on Copy questions copies them once", async ({ page }) => {
  await sort(page, KILN);
  await expect(page.locator(".board-dropping")).toHaveCount(0);
  await page.getByRole("button", { name: "Copy questions", exact: true }).dblclick();
  await expect(page.locator(".qcopy-popover")).toContainText("Ready to paste to your client");
  expect(await clipboard(page)).toMatch(/^Hi Kiln team/);
});

// The intro covers the page from the start, so only the keyboard reaches Sort behind it. With reduced motion there is no intro.
for (const reducedMotion of ["reduce", "no-preference"] as const) test(`a message pasted before the page has loaded is kept, even if Sort is pressed too soon (motion: ${reducedMotion})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion });
  let load = () => {};
  const loading = new Promise<void>((resolve) => { load = resolve; });
  await page.route("**/*.js*", async (route) => {
    await loading;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const box = page.getByLabel("Client’s message");
  await box.fill(KILN);
  const early = page.getByRole("button", { name: "Sort into a board" });
  await (reducedMotion === "reduce" ? early.click() : early.press("Enter"));
  await expect(box).toHaveValue(KILN);
  load();
  // The opening animation starts once the page is ready. On a slow load it may have finished by itself already.
  await page.getByRole("button", { name: /Skip intro/ }).click({ timeout: 5000 }).catch(() => {});
  await expect(box).toHaveValue(KILN);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(card(page, "Gallery page")).toBeVisible();
});

test("empty and overlong messages are explained and kept", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByText("Paste what your client sent you")).toBeVisible();
  await expect(page.getByLabel("Client’s message")).toBeFocused();
  const long = "We need a menu. ".repeat(260);
  await page.getByLabel("Client’s message").fill(long);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByText("That’s 160 characters too long.")).toBeVisible();
  await expect(page.getByLabel("Client’s message")).toHaveValue(long);
  await page.getByLabel("Client’s message").fill(long.slice(0, 4001));
  await expect(page.getByText("That’s 1 character too long.")).toBeVisible();
});

test("the whole path works from the keyboard", async ({ page }) => {
  test.skip(isPhone(page), "Checked on desktop");
  await page.goto("/");
  await page.keyboard.insertText(CLINIC);
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByRole("button", { name: "Edit Online booking, maybe" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("Online booking");
  await page.keyboard.press("Enter");
  await expect(card(page, "Online booking")).toContainText("Needs review");
  await expect(card(page, "Online booking")).toBeFocused();
  await page.getByRole("button", { name: "Copy", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeFocused();
});

test("nothing is sent anywhere and nothing scrolls sideways", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const outside: string[] = [];
  page.on("request", (request) => new URL(request.url()).origin !== origin && outside.push(request.url()));
  page.on("request", (request) => request.method() !== "GET" && outside.push(request.url()));
  const widths = isPhone(page) ? [320, 375, 430, 768] : [900, 1024, 1240, 1366, 1440, 1920];
  await sort(page, `${KILN} We need ${"averyveryverylongpagename".repeat(5)} page.`);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("li.card")).toHaveCount(9);
    await expect(page.locator(".board-dropping")).toHaveCount(0);
    const wide = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll(".message, .board, .column, .card")].filter((part) => part.scrollWidth > part.clientWidth).map((part) => part.className || "page"));
    expect(wide, `too wide at ${width}px`).toEqual([]);
  }
  expect(outside).toEqual([]);
});

test("a refresh keeps an unsaved message and board", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(KILN);
  await page.reload();
  await expect(page.getByLabel("Client’s message")).toHaveValue(KILN);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.locator(".board-dropping")).toHaveCount(0, { timeout: 15_000 });
  await edit(page, "Gallery page", "Photo gallery page");
  const before = await page.locator("li.card").allInnerTexts();
  await page.reload();
  await expect(page.locator("li.card")).toHaveCount(before.length);
  expect(await page.locator("li.card").allInnerTexts()).toEqual(before);
  await expect(page.locator(".press-stage, .board-dropping")).toHaveCount(0);
  // Another tab starts empty.
  const other = await context.newPage();
  await other.goto(baseURL!);
  await expect(other.getByLabel("Client’s message")).toHaveValue("");
});
