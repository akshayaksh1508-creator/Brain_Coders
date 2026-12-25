import { expect, test } from "@playwright/test";

test("the printer uses the current message and leaves the same cards after a skip", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/");
  await page.getByRole("button", { name: /Skip intro/ }).click();
  // The clock is paused, so the intro needs a push to finish leaving.
  await page.clock.runFor(600);
  await expect(page.getByTestId("keynote-intro")).toHaveCount(0);
  const text = "We need a gallery page. I will send the photos. We might add bookings. No blog.";
  await page.locator("textarea").fill(text);
  await page.locator(".paste-sort").click();
  await expect(page.locator(".press-text")).toHaveText(text);
  await expect(page.locator(".press-text .ink-ask").first()).toContainText("might");
  const cards = page.locator("li.card");
  expect(await cards.count()).toBeGreaterThan(1);
  const before = await cards.allTextContents();
  await page.getByRole("button", { name: "Skip animation" }).click();
  await expect(page.locator(".press-stage, [data-drop]")).toHaveCount(0);
  expect(await cards.allTextContents()).toEqual(before);
  await expect(page.getByRole("button", { name: "New brief" })).toBeVisible();
  await expect(page.locator(".app-board")).not.toHaveAttribute("style", /--leave/);
});

test("a change in motion preference cancels printing and keeps the board", async ({ page }) => {
  await page.goto("/");
  await page.locator("textarea").fill("We need a menu page and a contact form.");
  await page.locator(".paste-sort").click();
  await expect(page.locator(".press-stage")).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".press-stage")).toHaveCount(0, { timeout: 1200 });
  await expect(page.locator("li.card").first()).toBeVisible();
});
