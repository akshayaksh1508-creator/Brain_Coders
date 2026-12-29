import { expect, test, type Page } from "@playwright/test";

const KILN = "We’re opening Kiln, a pottery studio. We need a class timetable and a gallery. We might take deposits later. No online payments at launch. I’ll send photos. Can it be up soon?";

/** Notes every animation by name as it starts, so a slow computer can't miss one. */
const record = (page: Page) =>
  page.addInitScript(() => {
    const started: string[] = [];
    Object.assign(window, { started });
    document.addEventListener("animationstart", (event) => started.push(event.animationName), true);
  });
const count = (page: Page, name: string) => page.evaluate((wanted) => (window as unknown as { started: string[] }).started.filter((entry) => entry === wanted).length, name);
const dropping = (page: Page) => page.locator(".board-dropping");
/** Longer than the wait before the pottery word flips, so a second flip would be caught. */
const UNFLIP_WAIT = 1200;

async function sort(page: Page, message = KILN) {
  await page.getByLabel("Client’s message").fill(message);
  await page.getByRole("button", { name: "Sort into a board" }).click();
}

test("cards drop once for each sorted message and leave a normal board", async ({ page }) => {
  await record(page);
  await page.goto("/");
  await sort(page);
  await expect(dropping(page)).toHaveCount(0);
  const drops = await count(page, "fall");
  expect(drops).toBeGreaterThan(1);
  await expect(page.locator(".slab, [data-drop]")).toHaveCount(0);
  expect(await page.locator(".columns").evaluate((columns) => getComputedStyle(columns).transform)).toBe("none");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "New brief" }).click();
  await page.getByRole("button", { name: "Back to your board" }).click();
  await page.waitForTimeout(600);
  expect(await count(page, "fall")).toBe(drops);

  await page.getByRole("button", { name: "New brief" }).click();
  await sort(page, "We need a menu page. We might want online orders.");
  await expect.poll(() => count(page, "fall")).toBeGreaterThan(drops);
});

for (const [name, end] of [["key", (page: Page) => page.keyboard.press("Tab")], ["click", (page: Page) => page.mouse.click(5, 5)]] as const) {
  test(`a ${name} ends the drop at once`, async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.goto("/");
    // On a slow load the intro may have finished by itself already.
    await page.getByRole("button", { name: /Skip intro/ }).click({ timeout: 5000 }).catch(() => {});
    await expect(page.getByTestId("keynote-intro")).toHaveCount(0);
    // Timers stand still from here, so only the person can end it.
    await page.clock.pauseAt(600_000);
    await sort(page);
    await page.waitForTimeout(3500);
    await expect(dropping(page)).toHaveCount(1);
    await end(page);
    await expect(dropping(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Gallery page" })).toBeVisible();
  });
}

test("the pottery word flips once, keeps its slot and then rests", async ({ page }) => {
  await record(page);
  // Time only moves when the test moves it, so a slow computer can't miss the flip.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  const slot = () =>
    page.locator(".art-face").evaluate((element) => {
      const face = element as HTMLElement;
      return [face.offsetWidth, face.offsetHeight, face.offsetLeft, face.offsetTop];
    });
  const resting = await slot();
  await page.locator(".art-foot button").scrollIntoViewIfNeeded();
  await expect(async () => {
    await page.clock.runFor(100);
    expect(await page.locator(".art-flipped").count()).toBe(1);
  }).toPass();
  await expect(page.locator(".art-foot p .flip-now")).toHaveText("The client wrote “might”. “Will” is an edit.");
  await expect(page.locator(".flip-from .flip-tile")).toHaveText(["M", "I", "G", "H", "T"]);
  await expect(page.locator(".flip-to .flip-tile")).toHaveText(["W", "I", "L", "L"]);
  expect(await slot()).toEqual(resting);
  // The four tiles sit in the middle of the slot.
  const [left, right] = await page.locator(".flip-to").evaluate((row) => {
    const tiles = [...row.children].map((tile) => (tile as HTMLElement).offsetLeft);
    const last = row.lastElementChild as HTMLElement;
    return [tiles[0], row.clientWidth - last.offsetLeft - last.offsetWidth];
  });
  expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  await page.clock.runFor(5000);
  await expect(page.locator(".art-flipped")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Change “might” to “will”" })).toBeVisible();
  expect(await count(page, "spin-in")).toBe(0);
  await expect(page.getByLabel("Client’s message")).toHaveValue("");
});

test("each example flips when it is picked, and again every time it is picked again", async ({ page }) => {
  // Four full flips and four waits: close to the usual limit when the computer is busy.
  test.slow();
  await record(page);
  // The page itself notes the first flip: on a busy computer it can be over before the test gets to look.
  await page.addInitScript(() => {
    const seen = { flips: 0 };
    Object.assign(window, { seen });
    let was = false;
    new MutationObserver(() => {
      const is = Boolean(document.querySelector(".art-flipped"));
      if (is && !was) seen.flips++;
      was = is;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  });
  const flips = () => page.evaluate(() => (window as unknown as { seen: { flips: number } }).seen.flips);
  await page.goto("/", { waitUntil: "commit" });
  const flipped = page.locator(".art-flipped");
  const letters = async (row: string) => (await page.locator(`${row} .flip-tile`).allTextContents()).join("");
  // Not scrollIntoViewIfNeeded: it waits for the page to settle, and the flip can be over by then.
  await page.locator(".art-foot button").evaluate((node) => node.scrollIntoView({ block: "nearest" }));
  await expect.poll(flips).toBe(1);
  await expect(flipped).toHaveCount(0);
  for (const [name, from, to, caption] of [
    ["Bakery", "MIGHT", "WILL", "The client wrote “might”. “Will” is an edit."],
    ["Hair salon", "MAYBE", "ADD", "The client wrote “Maybe”. “Add” is an edit."],
    ["Photographer", "COULD", "WILL", "The client wrote “could”. “Will” is an edit."],
  ]) {
    await page.getByRole("button", { name }).click();
    await page.locator(".art-foot button").scrollIntoViewIfNeeded();
    await expect(flipped, name).toHaveCount(1);
    await expect(page.locator(".art-foot p .flip-now")).toHaveText(caption);
    expect(await letters(".flip-from")).toBe(from);
    expect(await letters(".flip-to")).toBe(to);
    await expect(flipped, name).toHaveCount(0);
  }
  expect(await count(page, "settle")).toBe(3);
  // The one that is already picked plays again, and so does an earlier one. It stops after one flip.
  for (const name of ["Photographer", "Photographer", "Bakery"]) {
    const before = await flips();
    await page.getByRole("button", { name }).click();
    await expect.poll(flips, `${name} again`).toBe(before + 1);
    await expect(flipped).toHaveCount(0);
    await page.waitForTimeout(UNFLIP_WAIT);
    expect(await flips()).toBe(before + 1);
  }
  expect(await count(page, "spin-in")).toBe(0);
  await expect(page.getByLabel("Client’s message")).toHaveValue(/Crumb/);
});

test("switching examples mid-flip cancels it", async ({ page }) => {
  // Presses Bakery the moment the word flips, so a slow computer can't miss it.
  await page.addInitScript(() => {
    const watch = new MutationObserver(() => {
      if (!document.querySelector(".art-flipped")) return;
      watch.disconnect();
      [...document.querySelectorAll("button")].find((button) => button.textContent === "Bakery")?.click();
      Object.assign(window, { switched: true });
    });
    watch.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  });
  await page.goto("/");
  await page.locator(".art-foot button").evaluate((node) => node.scrollIntoView({ block: "nearest" }));
  await expect.poll(() => page.evaluate(() => "switched" in window)).toBe(true);
  await expect(page.getByRole("button", { name: "Bakery" })).toHaveAttribute("aria-pressed", "true");
  // The new example starts at rest, showing the client's words.
  await expect(page.getByRole("button", { name: "Change “might” to “will”" })).toBeVisible();
  await expect(page.locator(".art-foot p .flip-now")).toHaveText("The client left this open.");
});

test("with reduced motion the word and the board are simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await record(page);
  await page.goto("/");
  await expect(page.locator(".art-face")).toBeVisible();
  await sort(page);
  await expect(page.getByRole("heading", { name: "Gallery page" })).toBeVisible();
  await expect(dropping(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { started: string[] }).started)).toEqual([]);
});

test("cards stay thick after the board settles, on both kinds of card", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await sort(page);
  const side = (selector: string) => page.locator(selector).first().evaluate((card) => [getComputedStyle(card).boxShadow, getComputedStyle(card).getPropertyValue("--edge")]);
  for (const [selector, column] of [["#column-confirmed .card", "confirmed"], ["#column-ask .card-front", "ask"]]) {
    const [shadow, edge] = await side(selector);
    expect(shadow).toContain("0px 7px 0px 0px");
    expect(edge).toBe(await page.locator("html").evaluate((html, name) => getComputedStyle(html).getPropertyValue(`--col-${name}`), column));
  }
});

test("the intro covers the screen before any script has loaded, and a refreshed board skips the start page", async ({ page }) => {
  let release = () => {};
  let held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/_next\/static\/.*\.js/, async (route) => { await held; await route.continue().catch(() => {}); });
  await page.goto("/", { waitUntil: "commit" });
  const covered = () => page.evaluate(() => [0.1, 0.5, 0.9].every((part) => document.elementFromPoint(innerWidth * part, innerHeight * part)?.closest(".keynote-intro")));
  await expect.poll(covered).toBe(true);
  release();
  await page.getByRole("button", { name: /Skip intro/ }).click({ timeout: 5000 }).catch(() => {});
  await expect(page.getByTestId("keynote-intro")).toHaveCount(0);
  await sort(page);
  await expect(page.locator("#column-ask")).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem("br.tab.1") ?? "{}").screen)).toBe("board");

  held = new Promise<void>((resolve) => { release = resolve; });
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator(".app-paste")).toBeHidden();
  release();
  await expect(page.locator("#column-ask")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-opening");
});
