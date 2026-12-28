import { expect, test, type Page } from "@playwright/test";

async function photograph(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Photographer" }).click();
  await page.locator(".paste-sort").click();
  await page.locator(".app-board").waitFor();
  await page.keyboard.press("Escape");
}

test("the board traces evidence, including opposite decisions in one sentence", async ({ page, isMobile }) => {
  test.skip(isMobile, "Both panels must be visible");
  await photograph(page);
  const phrase = (text: string) => page.locator(".bubble [data-source]").filter({ hasText: text });
  const active = page.locator(".card[data-traced]");
  await phrase("portfolio site").hover();
  await expect(page.locator(".thread-confirmed path.thread-ink")).toHaveCount(4);
  await expect(active).toHaveCount(4);
  await phrase("Staff must").hover();
  await expect(active).toHaveCount(1);
  await expect(active).toContainText("Staff must");
  await phrase("no login").hover();
  await expect(active).toContainText("Login for visitors");
  await expect(page.locator(".thread-excluded circle")).toHaveCount(1);
  await expect(page.locator(".thread-ink")).toHaveCSS("animation-name", "trace-ink");
  await phrase("assistant").hover();
  await expect(page.locator(".thread-provides circle")).toHaveCount(1);
  await phrase("add a blog").hover();
  await expect(page.locator(".thread-ask circle")).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(page.locator(".threads, [data-traced]")).toHaveCount(0);
});

test("hover finds offscreen cards, click pins the thread and Escape clears it", async ({ page, isMobile }) => {
  test.skip(isMobile, "Both panels must be visible");
  await page.setViewportSize({ width: 1080, height: 680 });
  await photograph(page);
  const phrase = page.locator(".bubble [data-source]").filter({ hasText: "assistant" });
  await phrase.hover();
  await expect(page.locator(".thread-provides circle")).toHaveCount(1);
  await phrase.click();
  await page.mouse.move(0, 0);
  await expect(page.locator(".thread-provides circle")).toHaveCount(1);
  await page.setViewportSize({ width: 1366, height: 820 });
  await expect.poll(() => page.evaluate(() => {
    const dot = document.querySelector(".thread-provides circle");
    const rect = document.querySelector("[data-traced]")?.getBoundingClientRect();
    return dot && rect && Math.abs(Number(dot.getAttribute("cx")) - rect.left) < 1
      && Math.abs(Number(dot.getAttribute("cy")) - (rect.top + rect.height / 2)) < 2;
  })).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator(".threads, [data-traced]")).toHaveCount(0);
});

for (const travelled of [1, 150, 300]) {
  test(`resizing the window ${travelled}px into a scroll keeps the card and its line`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Both panels must be visible");
    await page.setViewportSize({ width: 1080, height: 680 });
    await photograph(page);
    const phrase = page.locator(".bubble [data-source]").filter({ hasText: "assistant" });
    await phrase.hover();
    await page.waitForFunction((least) => document.querySelector(".board")!.scrollTop >= least, travelled, { polling: "raf" });
    await phrase.click();
    // The words rewrap, so a pointer left here could land on another phrase.
    await page.mouse.move(0, 0);
    await page.setViewportSize({ width: 1366, height: 820 });
    // Long enough for the scroll that was under way to have finished.
    await page.waitForTimeout(900);
    await expect(page.locator(".thread-provides circle")).toHaveCount(1);
    await expect(page.locator(".card[data-traced]")).toBeInViewport({ ratio: 0.99 });
  });
}

test("keyboard and touch can follow a phrase without motion", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await photograph(page);
  if (isMobile) await page.locator(".message-row button").click();
  const phrase = page.locator(".bubble:visible [data-source]").filter({ hasText: "no login" });
  if (isMobile) {
    await phrase.tap();
    await expect(page.locator(".card-lit")).toContainText("Login for visitors");
    await expect(page.locator(".threads")).toHaveCount(0);
  } else {
    await phrase.focus();
    await phrase.press("Enter");
    await expect(page.locator(".thread-ink")).toHaveCSS("animation-name", "none");
    await phrase.press("Space");
    await expect(page.locator(".threads, [data-traced]")).toHaveCount(0);
  }
});
