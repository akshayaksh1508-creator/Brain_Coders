import { expect, test } from "@playwright/test";

for (const width of [1440, 1280, 768, 390]) {
  test(`source and board fit at ${width}px`, async ({ page }, info) => {
    test.skip((width < 900) !== (info.project.name === "phone"));
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", entry => { if (entry.type() === "error") errors.push(entry.text()); });
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const checkWidth = async () => {
      expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll(".card,.message,.board,.paste,.jump,.sheet-body")]
        .filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className || "document"))).toEqual([]);
    };
    await page.getByRole("button", { name: "Pottery studio" }).click();
    await checkWidth();
    if (width < 900) {
      const head = await page.locator(".example-head").boundingBox();
      const tabs = await page.locator(".example-picks").boundingBox();
      expect(tabs!.width).toBeCloseTo(head!.width, 0);
    }
    await page.screenshot({ path: info.outputPath("paste.png") });
    await page.locator(".paste-sort").click();
    await expect(page.locator(".column")).toHaveCount(4);
    await checkWidth();
    await page.screenshot({ path: info.outputPath("board.png") });
    if (width >= 900) {
      const board = page.locator(".board");
      await board.evaluate(node => { node.scrollTop = node.scrollHeight; });
      const top = (await board.boundingBox())!.y;
      const heading = await page.locator(".column-ask h2").boundingBox();
      expect(heading!.y).toBeCloseTo(top, 0);
      await board.evaluate(node => { node.scrollTop = 0; });
      await page.locator(".source-toggle").click();
      await expect(page.locator("#source")).toBeHidden();
      await page.locator(".quote-link").first().click();
      await expect(page.locator("#source mark").first()).toBeVisible();
    } else {
      await page.locator(".jump a").last().click();
      await page.locator(".message-row button").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await checkWidth();
      await page.keyboard.press("Escape");
    }
    await page.locator(".more").first().click();
    await page.keyboard.press("Escape");
    await expect(page.locator(".card-menu")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
