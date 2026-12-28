import { expect, test } from "@playwright/test";

const PHOTOGRAPHER = "I need a portfolio site with a gallery, an about page and a contact form. Staff must sign in to upload albums, but no login for visitors. My assistant will write the text. If budget allows, add a blog. Our budget is ₹1,20,000 max. Could you also handle hosting?";

const card = (page: import("@playwright/test").Page, title: string | RegExp) =>
  page.locator("li.card").filter({ has: page.getByRole("heading", { name: title }) });

test("missing card flips in place and resolves straight into Confirmed", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(PHOTOGRAPHER);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.locator(".board-dropping")).toHaveCount(0);

  const launchCard = card(page, "Launch date");
  await expect(launchCard).toBeVisible();
  const askBefore = await page.locator("#column-ask li.card").count();
  const confirmedBefore = await page.locator("#column-confirmed li.card").count();

  // Flip the Missing card in place — no dialog modal opens
  await launchCard.locator(".question-flip").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(launchCard).toHaveClass(/card-is-flipped/);

  // Pick a quick date chip and confirm
  const chip = launchCard.getByRole("button", { name: /^\d{2} [A-Z][a-z]{2}$/ });
  const chipText = (await chip.innerText()).trim();
  await chip.click();
  const submit = launchCard.getByRole("button", { name: "Move to Confirmed →" });
  await expect(submit).toBeEnabled();
  await submit.click();

  // The card lands in Confirmed and stands out as just answered
  const moved = card(page, new RegExp(`^Live by ${chipText}`));
  await expect(page.locator("#column-confirmed").locator(moved)).toBeVisible();
  await expect(moved).toHaveClass(/card-from-back/);
  await expect(page.locator("#column-ask li.card")).toHaveCount(askBefore - 1);
  await expect(page.locator("#column-confirmed li.card")).toHaveCount(confirmedBefore + 1);
});

test("ambiguous quick answer stays in Ask as a note", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(PHOTOGRAPHER);
  await page.getByRole("button", { name: "Sort into a board" }).click();

  const launchCard = card(page, "Launch date");
  await launchCard.locator(".question-flip").click();
  await launchCard.getByRole("button", { name: "Flexible" }).click();
  await launchCard.getByRole("button", { name: "Save note in Ask" }).click();
  await expect(page.locator("#column-ask").locator(launchCard)).toBeVisible();
  await expect(launchCard).toContainText("Flexible");
});

test("Copy questions animates chips into the button and shows the ready-to-paste popover", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(PHOTOGRAPHER);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.locator(".board-dropping")).toHaveCount(0);

  const btn = page.getByRole("button", { name: "Copy questions" });
  await btn.click();

  // During flight, arcs + chips appear and Ask column highlights
  await expect(page.locator(".qflight-chip")).toHaveCount(4);
  await expect(page.locator("#column-ask")).toHaveClass(/column-gathering/);

  // After flight finishes, popover opens and button confirms count
  const popover = page.locator(".qcopy-popover");
  await expect(popover).toBeVisible({ timeout: 5000 });
  await expect(popover).toContainText("Ready to paste to your client");
  await expect(popover.locator("li")).toHaveCount(4);

  // Auto-dismisses after 1 second and resets button label
  await expect(popover).toHaveCount(0, { timeout: 2500 });
  await expect(page.locator(".copy-questions-btn:visible")).toHaveText("Copy questions");

  const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  expect(clip).toMatch(/^Hi,/);
  expect(clip).toContain("1. ");
  expect(clip).toContain("4. ");
});

test("Paste replies shoots silk threads to matched Ask cards before routing them", async ({ page }) => {
  // The threads show for a moment, so the page itself notes the most it saw. A busy computer can't miss them.
  await page.addInitScript(() => {
    const seen = { all: 0, excluded: 0, confirmed: 0, flying: 0 };
    Object.assign(window, { seen });
    const most = (key: keyof typeof seen, part: string) => { seen[key] = Math.max(seen[key], document.querySelectorAll(part).length); };
    new MutationObserver(() => {
      most("all", ".rthreads-layer .rthread");
      most("excluded", ".rthread-excluded");
      most("confirmed", ".rthread-confirmed");
      most("flying", ".cflight-layer .cflight-card");
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(PHOTOGRAPHER);
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.locator(".board-dropping")).toHaveCount(0);

  await page.getByRole("button", { name: "Paste replies" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Client’s replies").fill("1. No blog please.\n2. Live by 15 March 2027.\n3. Send to studio@example.com\n4. The owner will approve.");
  await sheet.getByRole("button", { name: "Approve clear answers" }).click();
  await sheet.getByRole("button", { name: "Apply 4 to board" }).click();

  await expect(sheet).toHaveCount(0);
  // Silk threads connect from Paste replies to all 4 matched Ask cards
  const seen = () => page.evaluate(() => (window as unknown as { seen: Record<string, number> }).seen);
  await expect.poll(seen).toMatchObject({ all: 4, excluded: 1, confirmed: 3 });

  // After threads land, floating card clones soar over the board into their target columns
  await expect.poll(async () => (await seen()).flying).toBeGreaterThan(0);
  await expect(page.locator("#column-ask li.card")).toHaveCount(0);
  await expect(page.locator(".rthreads-layer")).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator(".cflight-layer")).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator("#column-excluded").locator(card(page, /blog/i))).toBeVisible({ timeout: 4000 });
  await expect(page.locator("#column-confirmed").locator(card(page, /15 March 2027/))).toBeVisible({ timeout: 4000 });
});
