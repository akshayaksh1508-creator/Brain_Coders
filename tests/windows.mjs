// Opens the bundled Windows edition in Edge against temporary storage.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const port = 17000 + Math.floor(Math.random() * 20000);
const server = spawn(process.execPath, ["release/server.mjs"], {
  windowsHide: true,
  env: {
    ...process.env,
    PORT: String(port),
    BRIEFREADY_DATA: mkdtempSync(join(tmpdir(), "brief-windows-")),
    GROQ_API_KEY: "",
  },
  stdio: ["ignore", "pipe", "ignore"],
});
const browser = await chromium.launch({ channel: "msedge" });
try {
  await once(server.stdout, "data");
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + port + "/");
  await page.getByText("Encrypted on this computer").waitFor();
  await page.locator("button.record", { hasText: "Crumb & Co." }).waitFor();
  await page
    .getByLabel("Client’s message")
    .fill("We need 3 pages. We might need a blog.");
  await page.getByRole("button", { name: "Review this request" }).click();
  await page.locator(".tabs").waitFor();
  await page.locator(".tabs button", { hasText: "Checklist" }).click();
  await page.getByRole("checkbox").first().check();
  await page.waitForTimeout(500);
  await page.reload();
  await page.locator("button.record", { hasText: "1 of 1 tasks" }).waitFor();
  assert.equal(await page.locator("button.record").count(), 2);
  assert.deepEqual(errors, []);
  console.log("PASS Windows edition opens, saves and survives a reload");
} finally {
  await browser.close();
  server.kill();
}
