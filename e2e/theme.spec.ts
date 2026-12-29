import { expect, test, type Page } from "@playwright/test";

const KILN = "We’re opening Kiln, a pottery studio. We need a class timetable and a gallery. We might take deposits later. No online payments at launch. I’ll send photos. Can it be up soon?";
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const toggle = (page: Page) => page.getByRole("button", { name: "Dark mode" });

/** Every visible piece of text against the solid colour behind it. */
const faint = (page: Page) => page.evaluate(() => {
  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const read = (color: string) => {
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = color;
    pixel.fillRect(0, 0, 1, 1);
    return [...pixel.getImageData(0, 0, 1, 1).data];
  };
  const light = (rgb: number[]) => {
    const [r, g, b] = rgb.map((value) => { const x = value / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const found: string[] = [];
  for (const node of document.querySelectorAll<HTMLElement>("body *")) {
    if (![...node.childNodes].some((child) => child.nodeType === 3 && child.textContent!.trim())) continue;
    if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || node.closest("[aria-hidden='true'], [inert], .visually-hidden, :disabled")) continue;
    let back: HTMLElement | null = node;
    while (back && read(getComputedStyle(back).backgroundColor)[3] < 255) back = back.parentElement;
    const [a, b] = [light(read(getComputedStyle(node).color).slice(0, 3)), light(read(getComputedStyle(back ?? document.body).backgroundColor).slice(0, 3))].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 4.5) found.push(`${ratio.toFixed(2)} ${node.className || node.tagName}: ${node.textContent!.trim().slice(0, 40)}`);
  }
  return found;
});

test("follows the device, then remembers the choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  expect(await theme(page)).toBe("dark");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => theme(page)).toBe("light");
  await toggle(page).focus();
  await page.keyboard.press("Enter");
  expect(await theme(page)).toBe("dark");
  await page.reload();
  expect(await theme(page)).toBe("dark");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
});

test("changing the theme keeps the typed message and leaves nothing behind", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.goto("/");
  // On a slow load the intro may have finished by itself already.
  await page.getByRole("button", { name: /Skip intro/ }).click({ timeout: 5000 }).catch(() => {});
  await page.getByLabel("Client’s message").fill(KILN);
  await expect(page.locator(".keynote-intro")).toHaveCount(0);
  await toggle(page).click();
  await expect.poll(() => theme(page)).toBe("dark");
  await expect.poll(() => page.evaluate(() => "theming" in document.documentElement.dataset)).toBe(false);
  await toggle(page).click();
  await expect.poll(() => theme(page)).toBe("light");
  await expect(page.getByLabel("Client’s message")).toHaveValue(KILN);
});

for (const scheme of ["light", "dark"] as const) {
  test(`every word is readable in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByLabel("Client’s message").fill(KILN);
    expect(await faint(page)).toEqual([]);
    await page.locator(".paste-sort").click();
    await expect(page.locator(".column")).toHaveCount(4);
    await page.getByRole("button", { name: "Edit Class timetable page" }).click();
    await page.getByLabel("Edit this card").fill("Class timetable page with online booking");
    expect(await faint(page)).toEqual([]);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator(".card-review").last()).toBeVisible();
    expect(await faint(page)).toEqual([]);
    // On a phone the warning also opens in a sheet.
    if (await page.getByRole("dialog").count()) await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    for (const open of [page.getByRole("button", { name: "Copy", exact: true }), page.getByRole("button", { name: "Check draft" }), page.getByRole("button", { name: "Paste replies" })]) {
      await open.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await faint(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  });
}

test("a printed board is always light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByLabel("Client’s message").fill(KILN);
  await page.locator(".paste-sort").click();
  await expect(page.locator(".column")).toHaveCount(4);
  await page.emulateMedia({ media: "print" });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim())).toBe("#1c1d1f");
});

test("the help sits in the empty box, and the box fits its words", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const box = page.getByLabel("Client’s message");
  await expect(box).toHaveAttribute("placeholder", /what’s confirmed[\s\S]*stays in this tab/);
  const types = page.getByRole("group", { name: "Project type" });
  await expect(types).toHaveCount(0);
  const height = async () => Math.round((await page.locator(".composer").boundingBox())!.height);
  const lines = () => box.evaluate((el) => el.scrollHeight - el.clientHeight);
  const empty = await height();
  expect(await lines()).toBe(0);
  expect(empty).toBeLessThanOrEqual(220);
  await box.fill("We need a gallery and a contact form. No blog.");
  await expect(types.getByRole("button")).toHaveText(["Website", "Branding", "Video"]);
  expect(Math.abs((await height()) - empty)).toBeLessThanOrEqual(26);
  await box.fill(KILN.repeat(18));
  expect(await height()).toBeGreaterThan(empty);
  expect(await lines()).toBeGreaterThan(0);
});

test("the home page never scrolls on a laptop", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 625], [1280, 585], [960, 600]]) {
    await page.setViewportSize({ width, height });
    for (const text of ["", KILN.repeat(18)]) {
      await page.getByLabel("Client’s message").fill(text);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
      const sort = (await page.locator(".paste-sort").boundingBox())!;
      expect(sort.y + sort.height).toBeLessThanOrEqual(height);
    }
  }
});
