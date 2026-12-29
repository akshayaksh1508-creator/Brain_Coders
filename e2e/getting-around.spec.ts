import { expect, test, type Page } from "@playwright/test";

const KILN = "We need a class timetable and a gallery. We might take deposits later. No online payments at launch. I’ll send photos.";
const box = (page: Page) => page.getByLabel("Client’s message");
const board = (page: Page) => page.locator(".app-board");

async function sort(page: Page, message = KILN) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await box(page).fill(message);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(board(page)).toBeVisible();
}

test("Back returns to the message and Forward to the same board", async ({ page }) => {
  await sort(page);
  await page.getByRole("button", { name: "Edit Gallery page" }).click();
  await page.getByLabel("Edit this card").fill("Gallery page of student work");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.goBack();
  await expect(box(page)).toHaveValue(KILN);
  await expect(page.getByRole("button", { name: "Back to your board" })).toBeVisible();
  await page.goForward();
  await expect(board(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gallery page of student work" })).toBeVisible();
});

test("Back still works after a refresh, and going round twice leaves nothing behind", async ({ page }) => {
  await sort(page);
  await page.reload();
  await expect(board(page)).toBeVisible();
  await page.goBack();
  await expect(box(page)).toHaveValue(KILN);
  await page.getByRole("button", { name: "Back to your board" }).click();
  await expect(board(page)).toBeVisible();
  await page.getByRole("button", { name: "New brief" }).click();
  await expect(box(page)).toBeVisible();
  await page.getByRole("button", { name: "Back to your board" }).click();
  await page.goBack();
  await expect(box(page)).toHaveValue(KILN);
});

test("jumping to a column on a phone stays on the board", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Only phones have the jump links");
  await sort(page);
  await page.locator(".jump a").nth(1).click();
  await expect(board(page)).toBeVisible();
  await page.goBack();
  await expect(board(page)).toBeVisible();
  await page.goBack();
  await expect(box(page)).toHaveValue(KILN);
});

test("a saved project is named without a word cut in half", async ({ page }) => {
  await sort(page, "We need a gallery and a contact form. We might add online ordering later.");
  await page.getByRole("button", { name: "Save locally" }).click();
  await page.getByRole("button", { name: "New brief" }).click();
  await page.getByRole("button", { name: /^Saved/ }).click();
  await expect(page.getByRole("dialog").locator("article strong")).toHaveText("We need a gallery and a contact form. We might add online…");
});

test("an unknown address leads back to the app", async ({ page }) => {
  const response = await page.goto("/not-a-page");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Go to BriefReady" }).click();
  await expect(box(page)).toBeVisible();
});

test("the intro ends on time when a slow phone can only draw two pictures a second", async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (draw) => window.setTimeout(() => draw(performance.now()), 500);
  });
  await page.goto("/");
  const intro = page.getByTestId("keynote-intro");
  await expect(intro).toBeVisible();
  await expect(intro).toHaveCount(0, { timeout: 7000 });
  await box(page).fill(KILN);
  await expect(page.getByRole("button", { name: "Sort into a board" })).toBeEnabled();
});

test("a message stays long enough to read, and the keyboard stays on the card", async ({ page, isMobile }) => {
  await sort(page);
  await page.getByRole("button", { name: "Edit Deposits, maybe later" }).click();
  await page.getByLabel("Edit this card").fill("Take deposits online");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Keep as our idea" }).last().click();
  const said = page.locator(".notice", { hasText: "Kept as your idea" });
  await expect(said).toBeVisible();
  if (!isMobile) await expect(page.locator(".card:focus")).toContainText("Take deposits online");
  await page.waitForTimeout(3000);
  await expect(said).toBeVisible();
  await expect(said).toHaveCount(0, { timeout: 9000 });
});

test("locking the same board again doesn’t add a version", async ({ page }) => {
  await sort(page);
  const copy = page.getByRole("button", { name: "Copy", exact: true });
  await copy.click();
  await page.getByRole("button", { name: "Lock v1" }).click();
  await copy.click();
  await expect(page.getByRole("button", { name: "v1 is locked" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "History · 1" })).toBeVisible();
});

test("the banner after a change to a locked board reads across the screen", async ({ page }) => {
  await sort(page);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await page.getByRole("button", { name: "Lock v1" }).click();
  await page.getByRole("button", { name: "Edit Gallery page" }).click();
  await page.getByLabel("Edit this card").fill("Gallery page with albums");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.keyboard.press("Escape");
  const said = page.locator(".notice p", { hasText: "1 change since v1 needs a fresh client decision." });
  await expect(said).toBeVisible();
  // On a phone it once ran down the screen, one letter to a line.
  expect((await said.boundingBox())!.width).toBeGreaterThan(200);
  expect((await said.boundingBox())!.height).toBeLessThan(70);
});
