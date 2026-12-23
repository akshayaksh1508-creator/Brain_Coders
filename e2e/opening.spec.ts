import { expect, test, type Page } from "@playwright/test";

const box = (page: Page) => page.getByLabel("Client’s message");
const back = (page: Page) => page.getByRole("button", { name: "Put “might” back" });
const takeOut = (page: Page) => page.getByRole("button", { name: /^Take out/ });
const change = (page: Page) => page.getByRole("button", { name: "Change “might” to “will”" });
const showArt = (page: Page) => page.locator(".art-foot button").scrollIntoViewIfNeeded();

/** Counts how often an example's word flips to the edit, so a slow computer can't miss it. */
const countLifts = (page: Page) =>
  page.addInitScript(() => {
    let up = false;
    Object.assign(window, { lifts: 0 });
    new MutationObserver(() => {
      const now = Boolean(document.querySelector(".art-flipped"));
      if (now && !up) (window as unknown as { lifts: number }).lifts += 1;
      up = now;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  });
const lifts = (page: Page) => page.evaluate(() => (window as unknown as { lifts: number }).lifts);

test("the opening sequence plays once and leaves the message alone", async ({ page }) => {
  await countLifts(page);
  await page.goto("/");
  await showArt(page);
  await expect.poll(() => lifts(page)).toBe(1);
  await expect(change(page)).toBeVisible();
  await expect(page.locator(".art-flipped")).toHaveCount(0);
  await expect(box(page)).toHaveValue("");

  await box(page).fill("We need a menu page.");
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await page.getByRole("button", { name: "New brief" }).click();
  await showArt(page);
  // Longer than the wait before the word flips, so a second run would be caught.
  await page.waitForTimeout(3200);
  expect(await lifts(page)).toBe(1);
  await expect(box(page)).toHaveValue("We need a menu page.");
});

test("typing stops the sequence", async ({ page }) => {
  await countLifts(page);
  // Types a letter the moment the word flips, then times how long the edit stays. Left alone, it is nearly three seconds.
  await page.addInitScript(() => {
    let lifted = 0;
    const watch = new MutationObserver(() => {
      const out = document.querySelector(".art-flipped");
      if (out && !lifted) {
        lifted = performance.now();
        const field = document.querySelector("textarea")!;
        field.focus();
        document.execCommand("insertText", false, "W");
      } else if (!out && lifted) {
        Object.assign(window, { away: performance.now() - lifted });
        watch.disconnect();
      }
    });
    watch.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  });
  await page.goto("/");
  await showArt(page);
  const away = () => page.evaluate(() => (window as unknown as { away?: number }).away ?? null);
  await expect.poll(away).not.toBeNull();
  expect(await away()).toBeLessThan(1000);
  await page.waitForTimeout(2500);
  expect(await lifts(page)).toBe(1);
  await expect(box(page)).toHaveValue("W");
});

test("with reduced motion nothing plays, and the button still explains it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await countLifts(page);
  await page.goto("/");
  await showArt(page);
  await page.waitForTimeout(1200);
  expect(await lifts(page)).toBe(0);
  await change(page).focus();
  await page.keyboard.press("Enter");
  await expect(back(page)).toBeFocused();
  await expect(page.locator(".art-flipped")).toHaveCount(1);
  await expect(page.locator(".art-foot p .flip-now")).toHaveText("The client wrote “might”. “Will” is an edit.");
  await expect(page.locator(".art-foot [role=status]")).toHaveText("The client wrote “might”. “Will” is an edit.");
  const moving = await page.evaluate(() => document.querySelector(".example")!.getAnimations({ subtree: true }).length);
  expect(moving).toBe(0);
  await page.keyboard.press("Enter");
  await expect(change(page)).toBeFocused();
  await expect(page.locator(".art-flipped")).toHaveCount(0);
  await expect(box(page)).toHaveValue("");

  // The other examples flip by hand too, and stay still.
  expect(await lifts(page)).toBe(1); // The manual Enter above counts as one lift.
  await page.getByRole("button", { name: "Photographer" }).click();
  await page.waitForTimeout(1200);
  expect(await lifts(page)).toBe(1); // Switching examples must not trigger another flip.
  await page.getByRole("button", { name: "Change “If budget allows” to “Please”" }).press("Enter");
  await expect(page.locator(".art-foot [role=status]")).toHaveText("The client wrote “If budget allows”. “Please” is an edit.");
  await expect(page.getByRole("button", { name: "Put “If budget allows” back" })).toBeFocused();
  expect(await page.evaluate(() => document.querySelector(".example")!.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(takeOut(page)).toHaveCount(0);
});

const EXAMPLES = [
  { name: "Pottery studio", change: "Change “might” to “will”", back: "Put “might” back" },
  { name: "Bakery", change: "Change “might” to “will”", back: "Put “might” back" },
  { name: "Hair salon", change: "Change “Maybe” to “Add”", back: "Put “Maybe” back" },
  { name: "Photographer", change: "Change “If budget allows” to “Please”", back: "Put “If budget allows” back" },
];

test("every example flips by hand without moving the sentence, the slot or the button", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const phone = (page.viewportSize()?.width ?? 0) < 900;
  const still = () =>
    page.evaluate(() =>
      [".art-before", ".art-face", ".art-after", ".art-foot p", ".art-foot button"].map((part) => {
        const found = document.querySelector(part);
        if (!found) return null;
        const { x, y, width, height } = found.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
      }),
    );
  for (const width of phone ? [320, 375] : [900, 1366]) {
    await page.setViewportSize({ width, height: phone ? 812 : 720 });
    for (const example of EXAMPLES) {
      await page.getByRole("button", { name: example.name }).click();
      await showArt(page);
      const resting = await still();
      await page.getByRole("button", { name: example.change }).click();
      await expect(page.getByRole("button", { name: example.back })).toBeVisible();
      expect(await still(), `${example.name} flipped at ${width}px`).toEqual(resting);
      await page.getByRole("button", { name: example.back }).click();
      await expect(page.getByRole("button", { name: example.change })).toBeVisible();
      expect(await still(), `${example.name} back at ${width}px`).toEqual(resting);
    }
  }
});

test("with the edit showing, the salon's trailing doubt gives way to a full stop", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // A click before the page hydrates is lost, so pick again until the example is really chosen.
  const salon = page.getByRole("button", { name: "Hair salon" });
  await expect(async () => {
    await salon.click();
    await expect(salon).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  const [trail, stop] = [page.locator(".art-trail"), page.locator(".art-stop")];
  const opacity = (part: typeof trail) => part.evaluate((element) => getComputedStyle(element).opacity);
  expect([await opacity(trail), await opacity(stop)]).toEqual(["1", "0"]);
  await page.getByRole("button", { name: "Change “Maybe” to “Add”" }).click();
  expect([await opacity(trail), await opacity(stop)]).toEqual(["0", "1"]);
  await expect(trail).toHaveText(", not sure yet.");
  await expect(page.locator(".art-after")).toContainText("appointment booking");
  // Only the picture changes. An example without a trailing doubt gets no full stop.
  await expect(box(page)).toHaveValue(/Maybe appointment booking, not sure yet\./);
  await page.getByRole("button", { name: "Bakery" }).click();
  await expect(stop).toHaveCount(0);
});

test("flipping the pottery word never moves the footer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const phone = (page.viewportSize()?.width ?? 0) < 900;
  const foot = () =>
    page.evaluate(() =>
      [".art-foot p", ".art-foot button"].map((part) => {
        const { x, y, width, height } = document.querySelector(part)!.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
      }),
    );
  for (const width of phone ? [320, 375, 430, 768] : [900, 1024, 1366]) {
    await page.setViewportSize({ width, height: phone ? 812 : 720 });
    await showArt(page);
    const resting = await foot();
    await change(page).click();
    await expect(back(page)).toBeVisible();
    expect(await foot(), `flipped at ${width}px`).toEqual(resting);
    // On a phone the caption says it, so the verdict under the sentence is hidden.
    await expect(page.locator(".art-verdict")).toBeVisible({ visible: !phone });
    await back(page).click();
    await expect(change(page)).toBeVisible();
    expect(await foot(), `back at ${width}px`).toEqual(resting);
  }
});

test("examples fill an empty box but never replace someone’s own message", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bakery" }).click();
  await expect(box(page)).toHaveValue(/Crumb & Co/);
  await change(page).click();
  await expect(box(page)).toHaveValue(/Crumb & Co/);
  await page.getByRole("button", { name: "Photographer" }).click();
  await expect(box(page)).toHaveValue(/portfolio site/);
  await expect(page.getByRole("button", { name: "Change “If budget allows” to “Please”" })).toBeVisible();

  await box(page).fill("We need a menu page.");
  await page.getByRole("button", { name: "Hair salon" }).click();
  await expect(box(page)).toHaveValue("We need a menu page.");
  await page.getByRole("button", { name: "Replace it with this example" }).click();
  await expect(box(page)).toHaveValue(/Northside Salon/);
});

test("every example fits its panel", async ({ page }) => {
  // Up to 20 resizes and clicks, which can pass 30 seconds on a busy computer.
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const phone = (page.viewportSize()?.width ?? 0) < 900;
  for (const width of phone ? [320, 375, 430, 768] : [900, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: phone ? 812 : 720 });
    for (const name of ["Pottery studio", "Bakery", "Hair salon", "Photographer"]) {
      await page.getByRole("button", { name }).click();
      const spill = await page.evaluate(() => {
        const box = (part: string) => document.querySelector(part)?.getBoundingClientRect();
        const [panel, word, foot, head, after, before] = [".example", ".art-face", ".art-foot", ".example-head", ".art-after", ".art-before"].map(box);
        // Untransformed layout: every tile sits inside its row, and every letter inside its tile.
        const tiles = [...document.querySelectorAll<HTMLElement>(".flip-tile")];
        return {
          page: document.documentElement.scrollWidth > window.innerWidth,
          right: word!.right > panel!.right,
          top: (before ?? word)!.top < head!.bottom,
          bottom: after!.bottom > foot!.top,
          tiles: tiles.some((tile) => tile.offsetLeft + tile.offsetWidth > tile.parentElement!.clientWidth + 1 || tile.scrollWidth > tile.clientWidth + 1),
        };
      });
      expect(spill, `${name} at ${width}px`).toEqual({ page: false, right: false, top: false, bottom: false, tiles: false });
    }
  }
});
