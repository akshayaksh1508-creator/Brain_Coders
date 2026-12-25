import { expect, test } from "@playwright/test";

/**
 * The option only appears when the site was built with a key, so these run on their own:
 * GROQ_API_KEY=placeholder npm run build, then E2E_AI=1 npx playwright test e2e/ai.spec.ts.
 * The model's answers are made up here. No test calls Groq.
 */
test.skip(!process.env.E2E_AI, "needs a build with GROQ_API_KEY");

const MESSAGE = "We need a contact form. People keep calling to ask our timings. Call 98765 43210.";
const POINTS = [
  { quote: "People keep calling to ask our timings.", topic: "feature", clear: false, why: "This hints at opening hours.", question: "Should the site show your timings?" },
  { quote: "We need a contact form.", topic: "feature", clear: false, why: "The fields are not named.", question: "What should the form ask for?" },
];
const OPTION = "Also ask AI about anything the rules miss";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Skip intro/ }).click({ timeout: 5000 }).catch(() => {});
  await page.getByLabel("Client’s message").fill(MESSAGE);
});

test("AI is off until it is chosen, and nothing is sent without it", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(request.url()));
  await expect(page.getByLabel(OPTION)).not.toBeChecked();
  await expect(page.getByText("Your message stays in this tab.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByRole("heading", { name: /Confirmed/ }).first()).toBeVisible();
  await expect(page.getByText(/^AI /)).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("what AI noticed becomes an open question, and a doubt waits for the user", async ({ page, isMobile }) => {
  let body = "";
  await page.route("**/api/ai", (route) => {
    body = route.request().postData() ?? "";
    return route.fulfill({ json: { points: POINTS } });
  });
  await page.getByLabel(OPTION).check();
  await expect(page.getByRole("region", { name: "Copy that will be sent" })).toContainText("[phone]");
  await page.getByRole("button", { name: "Sort into a board" }).click();
  const card = page.locator("#column-ask").getByText("Should the site show your timings?");
  await expect(card).toBeVisible();
  await expect(page.locator("#column-ask")).toContainText("AI noticed this.");
  await expect(page.locator("#column-confirmed")).not.toContainText("timings");
  expect(body).not.toContain("98765");
  if (isMobile) {
    await expect(page.locator(".message-row")).toContainText("AI would check 1 card.");
    await page.locator(".message-row").getByRole("button").click();
  }
  await expect(page.locator(".ai-status:visible")).toContainText("AI added 1 question to the board.");
  await page.getByRole("button", { name: "It’s fine as it is" }).click();
  await expect(page.locator(".ai-hint:visible")).toHaveCount(0);
  if (isMobile) await page.keyboard.press("Escape");
  await expect(page.locator("#column-confirmed")).toContainText(/contact form/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("the board works and says so when AI does not answer", async ({ page, isMobile }) => {
  await page.route("**/api/ai", (route) => route.fulfill({ status: 502, json: { points: [] } }));
  await page.getByLabel(OPTION).check();
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.locator("#column-confirmed")).toContainText(/contact form/i);
  if (isMobile) await page.locator(".message-row").getByRole("button").click();
  await expect(page.getByText("AI didn’t answer this time.")).toBeVisible();
});
