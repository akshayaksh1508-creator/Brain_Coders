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
const OPTION = "Also ask AI";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Skip intro/ }).click({ timeout: 5000 }).catch(() => {});
  await page.getByLabel("Client’s message").fill(MESSAGE);
});

test("AI is off until it is chosen, and nothing is sent without it", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(request.url()));
  await expect(page.getByLabel(OPTION)).not.toBeChecked();
  await page.getByRole("button", { name: "Sort into a board" }).click();
  await expect(page.getByRole("heading", { name: /Confirmed/ }).first()).toBeVisible();
  await expect(page.getByText(/^AI /)).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("each AI suggestion waits for the user, one at a time", async ({ page, isMobile }) => {
  let body = "";
  await page.route("**/api/ai", (route) => {
    body = route.request().postData() ?? "";
    return route.fulfill({ json: { points: POINTS } });
  });
  await page.getByLabel(OPTION).check();
  await expect(page.getByRole("region", { name: "Copy that will be sent" })).toContainText("[phone]");
  await page.getByRole("button", { name: "Sort into a board" }).click();
  if (isMobile) {
    await expect(page.locator(".message-row")).toContainText("AI has 2 suggestions.");
    // With this much beside it, the button once broke into "Revie" and "w".
    expect((await page.locator(".message-row").getByRole("button").boundingBox())!.width).toBeGreaterThan(70);
    await page.locator(".message-row").getByRole("button").click();
  }
  await expect(page.locator(".ai-status:visible")).toContainText("AI has 2 suggestions. Nothing is added unless you accept it.");
  const hint = page.locator(".ai-hint:visible");
  await expect(hint).toHaveCount(1);
  await expect(hint).toContainText("People keep calling to ask our timings.");
  await expect(page.locator("#column-ask")).not.toContainText("timings");
  expect(body).not.toContain("98765");
  await hint.getByRole("button", { name: "Add to questions" }).click();
  await expect(page.locator("#column-ask")).toContainText("Should the site show your timings?");
  await expect(page.locator("#column-ask")).toContainText("AI noticed this.");
  await expect(page.locator("#column-confirmed")).not.toContainText("timings");
  await expect(hint).toContainText("What should the form ask for?");
  await expect(hint.locator(".ai-title")).toBeFocused();
  await hint.getByRole("button", { name: "It’s fine as it is" }).click();
  await expect(hint).toHaveCount(0);
  await expect(page.locator(".ai-status:visible")).toContainText("The board already covers everything it noticed.");
  await page.reload();
  await expect(page.locator("#column-ask")).toContainText("Should the site show your timings?");
  await expect(page.locator(".ai-hint")).toHaveCount(0);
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

test("a temporary outage recovers without resubmitting the brief", async ({page, isMobile}) => {
  let attempts = 0;
  await page.route("**/api/ai", route => ++attempts === 1
    ? route.fulfill({ status: 502, json: { points: [] } })
    : route.fulfill({ json: { points: POINTS } }));
  await page.getByLabel(OPTION).check();
  await page.getByRole("button", {name:"Sort into a board"}).click();
  if (isMobile) await page.locator(".message-row").getByRole("button").click();
  await expect(page.locator(".ai-status:visible")).toContainText("AI has 2 suggestions");
  expect(attempts).toBe(2);
});

test("a long rate limit keeps the board usable without rapid retries", async ({page, isMobile}) => {
  let attempts = 0;
  await page.route("**/api/ai", route => {
    attempts++;
    return route.fulfill({status:429, headers:{"Retry-After":"45"}, json:{points:[]}});
  });
  await page.getByLabel(OPTION).check();
  await page.getByRole("button", {name:"Sort into a board"}).click();
  await expect(page.locator("#column-confirmed")).toContainText(/contact form/i);
  if (isMobile) await page.locator(".message-row").getByRole("button").click();
  await expect(page.locator(".ai-status:visible")).toContainText("request limit");
  await expect(page.getByRole("button", {name:/Retry AI in/})).toBeDisabled();
  expect(attempts).toBe(1);
});

test("retry reviews only the original masked brief and keeps the board", async ({ page, isMobile }) => {
  const requests: string[] = [];
  await page.route("**/api/ai", route => {
    requests.push(route.request().postData() ?? "");
    return requests.length < 3 ? route.fulfill({status:502,json:{points:[]}}) : route.fulfill({json:{points:POINTS}});
  });
  await page.getByLabel(OPTION).check();
  await page.getByRole("button",{ name:"Sort into a board" }).click();
  if (isMobile) await page.locator(".message-row").getByRole("button").click();
  await page.getByRole("button",{name:"Retry AI review"}).click();
  await expect(page.locator(".ai-status:visible")).toContainText("AI has 2 suggestions");
  expect(requests).toHaveLength(3);
  expect(new Set(requests).size).toBe(1);
  expect(requests[2]).toContain("[phone]");
  expect(requests[2]).not.toContain("98765");
});
