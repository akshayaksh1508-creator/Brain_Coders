// Browser checks for the built public site. Run "npm run build" first.
// Uses the installed Microsoft Edge, so no browser is downloaded.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import { extname } from "node:path";
import { chromium } from "playwright-core";
import axe from "@axe-core/playwright";

const AxeBuilder = axe.default || axe;
const live = process.env.SITE_URL; // Checks a deployed copy instead.
const { headers } = JSON.parse(await readFile("vercel.json", "utf8"));
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};
const server = createServer(async (req, res) => {
  // Served from a folder, as on hemanthm.dev, so absolute links would fail.
  const path = req.url
    .replace(/^\/projects\/demo\/$/, "/projects/demo/index.html")
    .split("?")[0]
    .replace("/projects/demo", "");
  for (const h of headers[0].headers) res.setHeader(h.key, h.value);
  try {
    const body = await readFile("dist" + path);
    res.setHeader(
      "Content-Type",
      types[extname(path)] || "application/octet-stream",
    );
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
if (!live) await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url =
  live || "http://127.0.0.1:" + server.address().port + "/projects/demo/";
const browser = await chromium.launch({
  channel: process.env.BROWSER || "msedge",
});
let passed = 0;
const failures = [];
const checker = (log) => (value, name) => {
  if (value) passed++;
  else failures.push(name);
  log((value ? "  ok  " : " FAIL ") + name);
};
mkdirSync("test-results", { recursive: true });

async function visitor(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ...options,
  });
  if (!options.noClipboard)
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: new URL(url).origin,
    });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    // The AI endpoint is optional. A missing one is handled in the page.
    if (m.type() === "error" && !m.location().url.includes("/api/review"))
      problems.push(m.text());
  });
  await page.goto(url);
  const button = (name, exact = false) =>
    page.getByRole("button", { name, exact });
  const tab = (name) => page.locator(".tabs button", { hasText: name }).click();
  const clip = () =>
    page
      .evaluate(() => navigator.clipboard.readText())
      .then((s) => s.replace(/\r/g, ""));
  const saved = () =>
    page.locator(".top small", { hasText: /^Saved$/ }).waitFor();
  const reply = async (s) => {
    await tab("Reply");
    await page.getByLabel("Paste reply").fill(s);
    await button("Analyse reply").click();
    await page.waitForTimeout(150);
  };
  const start = async (text) => {
    await page.getByLabel("Client’s message").fill(text);
    await button("Review this request").click();
    await page.locator(".tabs").waitFor();
  };
  return { context, page, problems, button, tab, clip, saved, reply, start };
}
const fits = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );

const accessibility = (ok, log) => async (page, name) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  for (const v of violations)
    log(
      "       " +
        v.id +
        ": " +
        v.nodes
          .slice(0, 3)
          .map((n) => n.target + " " + (n.any[0]?.message || ""))
          .join(" | "),
    );
  ok(violations.length === 0, "Accessibility rules pass on " + name);
};

// These parts share nothing, so they run together. Only the first one uses the
// clipboard, which belongs to the whole computer. Output is printed in order.
const parts = {
  async journey(ok, log, serious) {
    log("\nFirst visit");
    const a = await visitor();
    const { page, button, tab, clip, saved, reply } = a;
    const outside = [];
    page.on("request", (r) => {
      if (!r.url().startsWith(new URL(url).origin)) outside.push(r.url());
    });
    await button("Delete “might”").click();
    ok(
      await page
        .getByText("Removing “might” can turn a possibility into a promise.")
        .isVisible(),
      "Demo warns when “might” is deleted",
    );
    await page
      .getByLabel("Your brief says")
      .fill("We might need online ordering, honestly.");
    ok(
      await page.getByText("Check this.").isVisible(),
      "Demo checks wording a visitor types",
    );
    await button("Put the word back").click();
    ok(
      await page.getByText("Matches the client’s words.").isVisible(),
      "Demo returns to a match",
    );
    ok(
      await button("Review this request").isDisabled(),
      "An empty request cannot be reviewed",
    );
    await serious(page, "the first screen");
    await page.screenshot({ path: "test-results/home.png" });

    log("\nBakery request, start to finish");
    await button("Bakery", true).click();
    await button("Review this request").click();
    await page.locator(".tabs").waitFor();
    ok((await page.locator(".pick").count()) === 9, "Nine points found");
    for (const [k, n] of [
      ["Confirmed", 4],
      ["Unclear", 3],
      ["Missing", 2],
      ["All", 9],
    ]) {
      await page.locator(".filters button", { hasText: k }).click();
      ok((await page.locator(".pick").count()) === n, k + " filter shows " + n);
    }
    ok(
      await page.getByText("“might” leaves this open.").isVisible(),
      "Unclear points say why",
    );
    await page.locator(".phrase", { hasText: "three pages" }).click();
    ok(
      (await page.locator(".original mark").textContent()).includes(
        "three pages",
      ),
      "Selecting the client’s words selects the point",
    );
    await page.locator(".phrase", { hasText: "No blog" }).focus();
    await page.keyboard.press("Enter");
    ok(
      (await page.locator(".original mark").textContent()).includes("No blog"),
      "Source phrases work from the keyboard",
    );
    await serious(page, "the review");
    await page.screenshot({ path: "test-results/review.png" });

    await button("Edit Online ordering").click();
    await page.getByLabel(/^Edit requ/).fill("We need online ordering.");
    ok(
      await page.locator(".edit .warn").isVisible(),
      "Edit that adds a promise needs review",
    );
    await button("Save edit").click();
    await tab("Checklist");
    ok(
      !(await page.locator("main").innerText()).includes("online ordering"),
      "The changed promise stays off the checklist",
    );
    await tab("Brief editor");
    await button("Edit Launch date").click();
    await page.getByLabel(/^Edit requ/).fill("Launch by 14 February 2027.");
    ok(
      !(await page.locator(".edit .warn").isVisible()),
      "Harmless rewording passes",
    );
    await page.getByLabel(/^Edit requ/).fill("Launch by 14 March 2027.");
    ok(
      await page.locator(".edit .warn").isVisible(),
      "A changed date needs review",
    );
    await button("Undo", true).click();
    await button("Edit Online ordering").click();
    await button("Keep as our idea").click();
    await button("Save idea").click();
    await button("Export").click();
    await button("Copy brief").click();
    const brief = await clip();
    ok(
      /Proposed by us · /.test(brief) &&
        /Ask the client · /.test(brief) &&
        /To be confirmed · /.test(brief) &&
        /Confirmed · /.test(brief),
      "Pasted brief keeps every label",
    );
    await tab("Checklist");
    await page.getByRole("checkbox", { name: "Home page" }).check();
    await button("Copy checklist").click();
    ok(
      (await clip()).includes("[x] Home page"),
      "Checklist copies with progress",
    );
    await serious(page, "the checklist");

    log("\nQuestions and a numbered reply");
    await tab("Questions");
    await serious(page, "the questions");
    await button("Copy questions").click();
    const asked = await clip();
    ok(
      asked.split("\n").length === 5 && asked.startsWith("1. "),
      "Questions copy as a numbered list",
    );
    await reply(
      "1. WhatsApp\n2. INR 40000, fixed\n3. Orders reach us and all pages work on mobile\n4. I will buy the domain and hosting\n5. Maybe",
    );
    const after = await page.locator("main").innerText();
    ok(
      after.includes("Updated automatically") && after.includes("1 pending"),
      "Clear numbered answers apply and “Maybe” waits",
    );
    ok(
      after.includes("open? — WhatsApp"),
      "A one-word answer keeps its question",
    );
    ok(
      await page.getByText("Place chosen automatically").isVisible(),
      "The rules show the place they chose",
    );
    await serious(page, "the reply");
    await page.screenshot({ path: "test-results/reply.png" });
    await button("Undo updates").click();
    ok(
      (await page.getByLabel("Paste reply").inputValue()).includes("INR 40000"),
      "Undo restores the reply",
    );
    await button("Analyse reply").click();
    await button("Skip", true).click();
    await tab("Checklist");
    ok(
      (await page.locator("main").innerText()).includes("INR 40000"),
      "Answers reach the checklist",
    );
    await reply("Looks good. Thanks!");
    ok(
      (await page.locator("main").innerText()).includes(
        "Vague or repeated answers leave the brief unchanged",
      ),
      "“Looks good” confirms nothing",
    );

    log("\nDraft check, history and saving");
    await tab("Draft check");
    await page
      .getByLabel("Outgoing draft")
      .fill("Cash only. We need three pages (Home, Menu and Contact).");
    await button("Compare draft").click();
    const diff = await page.locator("main").innerText();
    ok(
      diff.includes("Cash only") && diff.includes("No blog"),
      "Draft check finds what was added and dropped",
    );
    await serious(page, "the draft check");
    await saved();
    await tab("History");
    await page.locator(".entries button").first().waitFor();
    ok(
      (await page.locator(".entries").innerText()).includes("Analysed reply"),
      "History lists the reply",
    );
    await serious(page, "the history");
    await page.reload();
    await page.locator("button.record").first().waitFor();
    ok(
      (await page.locator("button.record").innerText()).includes("Crumb & Co."),
      "Projects survive a reload",
    );
    await serious(page, "the project list");

    log("\nTwo tabs");
    const second = await a.context.newPage();
    await second.goto(url);
    for (const p of [page, second]) {
      await p.locator("button.record").first().click();
      await p.locator(".tabs").waitFor();
    }
    await page.locator(".tabs button", { hasText: "Checklist" }).click();
    await page.getByRole("checkbox").nth(1).check();
    await page.waitForTimeout(400);
    await saved();
    await second.locator(".tabs button", { hasText: "Checklist" }).click();
    await second.getByRole("checkbox").nth(2).check();
    await second
      .getByText("changed in another tab")
      .waitFor({ timeout: 15000 });
    ok(true, "An older tab cannot overwrite newer work");
    await second.close();

    log("\nOther requests");
    await page.goto(url);
    await a.start("Build a modern website quickly");
    ok(
      (await page.locator(".badge.Confirmed").count()) === 0,
      "The problem statement’s example confirms nothing",
    );
    await tab("Questions");
    ok(
      (await page.locator("main").innerText()).includes(
        "What does “modern” look like to you?",
      ),
      "It asks what “modern” means",
    );
    await page.goto(url);
    await a.start(
      "Hi, I'm Asha. I run a shop called Blue Door Books. Our dog is lovely. Email asha@example.com. We need 3 pages. <img src=x onerror=alert(1)>",
    );
    ok(
      await page.getByText("Blue Door Books", { exact: true }).isVisible(),
      "Client name is suggested from the message",
    );
    await page.locator(".leftover summary").click();
    ok(
      (await page.locator(".leftover").innerText()).includes(
        "Our dog is lovely",
      ),
      "Left-out sentences are listed",
    );
    await button("Add to brief: Our dog is lovely.").click();
    ok(
      (await page
        .locator(".detail", { hasText: "Our dog is lovely" })
        .count()) === 1,
      "A left-out sentence can be added",
    );
    ok(
      (await page.locator(".original img").count()) === 0,
      "Pasted HTML stays plain text",
    );
    await button("Delete", true).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete project" })
      .click();
    await page.locator("button.record").first().waitFor();
    ok(
      !(await page.locator("main").innerText()).includes("Blue Door"),
      "A project can be deleted",
    );
    ok(outside.length === 0, "Nothing is requested from another website");
    ok(
      a.problems.length === 0,
      "No page errors" + (a.problems[0] ? ": " + a.problems[0] : ""),
    );
  },
  async ai(ok, log, serious) {
    log("\nOptional AI");
    const b = await visitor();
    let sent;
    let answer = { status: 502, body: { points: [] } };
    // A deployed copy may have a key, so this only applies to a local build.
    if (!live)
      ok(
        (await b.page.getByRole("checkbox").count()) === 0,
        "The AI option is hidden when no key is set",
      );
    await b.page.route("**/api/review", (route) => {
      if (route.request().method() === "GET")
        return route.fulfill({ json: { available: true } });
      sent = route.request().postDataJSON();
      return route.fulfill({ status: answer.status, json: answer.body });
    });
    await b.page.goto(url);
    const message =
      "We need 3 pages. People keep calling to ask our timings. Call 98765 43210 or mail me@shop.in.";
    await b.page.getByLabel("Client’s message").fill(message);
    ok(
      !(await b.page.getByRole("checkbox").isChecked()),
      "AI is off until the visitor allows it",
    );
    await b.page.getByRole("checkbox").check();
    ok(
      (await b.page.locator(".notice .pre").innerText()).includes("[phone]"),
      "The masked copy is shown before sending",
    );
    await serious(b.page, "the AI permission");
    await b.button("Review this request").click();
    await b.page.locator(".tabs").waitFor();
    ok(
      sent && !/98765|shop\.in/.test(JSON.stringify(sent)),
      "Contact details never leave the browser",
    );
    ok(
      await b.page.getByText(/AI was unavailable/).isVisible(),
      "Rules finish the review and the page says AI was unavailable",
    );
    answer = {
      status: 200,
      body: {
        model: "test",
        points: [
          {
            quote: "People keep calling to ask our timings.",
            area: "Features",
            clear: false,
            why: "This is a problem, not yet a request.",
            question: "Should the site show your opening hours?",
          },
          {
            quote: "We need 3 pages.",
            area: "Pages",
            clear: false,
            why: "The three pages are not named.",
            question: "Which three pages do you need?",
          },
        ],
      },
    };
    await b.page.goto(url);
    await b.page.getByLabel("Client’s message").fill(message);
    await b.page.getByRole("checkbox").check();
    await b.button("Review this request").click();
    await b.page.locator(".tabs").waitFor();
    ok(
      await b.page.getByText("AI raised 2 of these points.").isVisible(),
      "The review says how much AI added",
    );
    ok(
      (await b.page.locator(".badge.Confirmed").count()) === 0,
      "Points that AI raised or doubted are not confirmed",
    );
    await serious(b.page, "a review with AI");
    await b.page.screenshot({ path: "test-results/ai.png" });
    await b.page.locator(".pick", { hasText: "We need 3 pages." }).click();
    await b.button("The wording is clear").click();
    ok(
      (await b.page.locator(".badge.Confirmed").count()) === 1,
      "A person can overrule the AI’s doubt",
    );
    await b.page.locator(".pick", { hasText: "People keep calling" }).click();
    await b.button("Not a requirement").click();
    ok(
      (await b.page.locator(".byAi").count()) === 0,
      "A person can remove an AI point",
    );
    await b.page.waitForTimeout(400);
    await b.saved();
    await b.page.reload();
    await b.page.locator("button.record").first().waitFor();
    ok(true, "A project with AI points saves");
    await b.page.goto(url);
    await b.page
      .getByLabel("Client’s message")
      .fill("We need 3 pages. Make it modern.");
    await b.button("Review this request").click();
    await b.page.locator(".tabs").waitFor();
    await b.tab("Reply");
    const loose = "Dark background and gold letters, like a jewellery box.";
    await b.page.getByLabel("Paste reply").fill(loose);
    await b.button("Analyse reply").click();
    ok(
      await b.page.getByLabel("Where does this belong?").isVisible(),
      "Without AI, an answer with no clear place asks for one",
    );
    await b.button("Skip", true).click();
    await b.page.getByLabel("Paste reply").fill(loose);
    await b.page.getByRole("checkbox").check();
    await b.page.route("**/api/review", (route) => {
      sent = route.request().postDataJSON();
      const answers = sent.questions.findIndex((q) => q.includes("modern")) + 1;
      return route.fulfill({
        json: {
          points: [
            {
              quote: loose,
              area: "Style",
              clear: true,
              why: "",
              question: "",
              answers,
            },
          ],
        },
      });
    });
    await b.button("Analyse reply").click();
    await b.page.getByText("Place chosen by AI").waitFor();
    ok(
      (await b.page.locator(".placed").innerText()).includes(
        "Visual direction",
      ),
      "AI picks the right place by itself",
    );
    ok(
      (await b.page.locator("main").innerText()).includes("1 pending"),
      "The answer still waits for approval",
    );
    await serious(b.page, "an answer placed by AI");
    await b.page.screenshot({ path: "test-results/placed.png" });
    await b.button("Change", true).click();
    ok(
      await b.page.getByLabel("Where does this belong?").isVisible(),
      "The place can still be changed by hand",
    );
    await b.button("Approve change").click();
    await b.tab("Checklist");
    ok(
      (await b.page.locator("main").innerText()).includes("gold letters"),
      "The approved answer reaches the checklist",
    );
    await b.context.close();
  },
  async reported(ok, log, serious) {
    log("\nReported by testers");
    const v = await visitor({ viewport: { width: 862, height: 722 } });
    const { page, button } = v;
    // Every control must receive a real click at its centre.
    const reachable = async (l) => {
      await l.scrollIntoViewIfNeeded();
      return l.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        return el === hit || el.contains(hit);
      });
    };
    const missed = [];
    const all = async (names) => {
      for (const n of names)
        if (!(await reachable(button(n).first()))) missed.push(n);
    };
    await all(["Delete “might”", "Bakery", "Yoga studio", "One vague line"]);
    await button("Bakery", true).click();
    await all(["Review this request"]);
    await page.getByLabel("Client’s message").evaluate((el) => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      ).set.call(el, "a".repeat(6120));
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    ok(
      (await button("Review this request").isDisabled()) &&
        (await page
          .getByText("120 characters over the 6,000 limit")
          .isVisible()),
      "A message over 6,000 characters cannot be reviewed",
    );
    await v.start(
      "Budget is INR 30,000. Our fixed budget is INR 60,000. Make it modern. We need the website live by 30 February 2027.",
    );
    await all([
      "How it works",
      "Limited review",
      "Export",
      "Add idea",
      "Mark complete",
    ]);
    ok(
      !missed.length,
      "Buttons take real clicks at 862 by 722" +
        (missed.length ? ", except " + missed : ""),
    );
    ok(
      (await page.locator(".badge.Confirmed").count()) === 0 &&
        (await page.getByText("is not a real date").isVisible()),
      "Clashing budgets and an impossible date are not confirmed",
    );
    ok(
      await page
        .getByRole("button", { name: /Ask the client \d questions/ })
        .isVisible(),
      "They count as open questions",
    );
    await button("Export").click();
    ok(
      await page.getByText(/points are not\s+settled/).isVisible(),
      "Export warns about unsettled points",
    );
    await serious(page, "the export warning");
    await button("Close", true).click();
    await button("Edit Visual direction").click();
    await page
      .locator(".edit")
      .getByRole("button", { name: "Ask the client" })
      .click();
    ok(
      await page.getByRole("dialog", { name: "Ask the client" }).isVisible(),
      "Ask in the editor opens the question",
    );
    await button("Add to questions").click();
    ok(
      await page.getByText("Questions for the client").isVisible(),
      "The question is added and shown",
    );
    await v.tab("Review");
    await page.locator(".pick", { hasText: "Hosting & domain" }).click();
    await button("Doesn’t apply here").click();
    ok(
      (await page.locator(".pick", { hasText: "Hosting & domain" }).count()) ===
        0,
      "A Missing point that does not apply can be removed",
    );
    await v.reply("1. Still thinking");
    await button("Ask again later").click();
    await v.tab("Checklist");
    ok(
      !(await page.locator("main").innerText()).includes("Still thinking"),
      "An undecided answer never reaches the checklist",
    );
    await v.saved();
    await button("Back to projects").click();
    await page.locator("button.record").first().waitFor();
    ok(
      (await page.getByLabel("Client’s message").inputValue()) === "",
      "The form is empty after returning",
    );
    await v.start("The export button crashes on Safari when I click it twice.");
    ok(
      await page.getByText("This reads like a bug report").isVisible(),
      "A bug report is pointed out",
    );
    ok(
      v.problems.length === 0,
      "No page errors in these checks" +
        (v.problems[0] ? ": " + v.problems[0] : ""),
    );
    await v.context.close();
  },
  async storage(ok, log) {
    log("\nStorage blocked");
    const c = await browser.newContext();
    await c.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", {
        get() {
          throw new Error("blocked");
        },
      }),
    );
    const cp = await c.newPage();
    await cp.goto(url);
    await cp
      .getByText("Not saved: this browser blocks storage")
      .waitFor({ timeout: 15000 });
    await cp.getByRole("button", { name: "Bakery", exact: true }).click();
    await cp.getByRole("button", { name: "Review this request" }).click();
    await cp.locator(".tabs").waitFor();
    ok(true, "The review works without storage, and says so");
    await c.close();
  },
  async sizes(ok, log) {
    log("\nScreen sizes");
    const size = async (width) => {
      const v = await visitor({ viewport: { width, height: 800 } });
      ok(await fits(v.page), "First screen fits " + width);
      await v.button("Yoga studio").click();
      await v.button("Review this request").click();
      await v.page.locator(".tabs").waitFor();
      const bad = [];
      for (const t of [
        "Review",
        "Brief editor",
        "Checklist",
        "Questions",
        "Reply",
        "Draft check",
        "History",
      ]) {
        await v.tab(t);
        await v.page.waitForTimeout(60);
        if (!(await fits(v.page))) bad.push(t);
      }
      ok(
        !bad.length,
        "Project fits " + width + (bad.length ? " except " + bad : ""),
      );
      if (width === 390) {
        await v.tab("Review");
        await v.page.screenshot({ path: "test-results/phone.png" });
        await v.page.goto(url);
        await v.page.locator("button.record").waitFor();
        ok(await fits(v.page), "Project list fits a phone");
        await v.page.screenshot({ path: "test-results/phone-home.png" });
      }
      await v.context.close();
    };
    // Two at a time, so timing stays realistic on a small laptop.
    await Promise.all([
      (async () => {
        for (const w of [1920, 850, 320]) await size(w);
      })(),
      (async () => {
        for (const w of [1280, 390]) await size(w);
      })(),
    ]);
  },
};
try {
  await Promise.all(
    Object.entries(parts).map(async ([name, run]) => {
      const lines = [];
      const log = (s) => lines.push(s);
      const ok = checker(log);
      try {
        await run(ok, log, accessibility(ok, log));
      } catch (e) {
        failures.push(name + " stopped early: " + e.message);
      }
      console.log(lines.join("\n"));
    }),
  );
} finally {
  await browser.close();
  server.close();
}
console.log("\n" + passed + " passed, " + failures.length + " failed");
for (const f of failures) console.log(" - " + f);
process.exitCode = failures.length ? 1 : 0;
