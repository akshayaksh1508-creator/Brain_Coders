// One test for each problem that our testers reported on 23 December 2026.
import { test, expect } from "vitest";
import {
  read,
  safe,
  tasks,
  questions,
  exportBrief,
  leftover,
  sample,
  existingProduct,
} from "../src/engine";
import { planReply, reconcilePlan, reanalyseSaved } from "../src/replies";

const said = (s: string) =>
  read(s)
    .filter((i) => i.quote)
    .map((i) => [safe(i) ? "Confirmed" : "Unclear", i.title]);
const listed = (items = read("")) =>
  questions(items)
    .map((q, n) => n + 1 + ". " + q.question)
    .join("\n");
const answer = (source: string, reply: string) => {
  const items = read(source),
    sent = listed(items);
  return {
    sent,
    ...reconcilePlan(planReply(reply, items, sent), items, [], []),
    before: items,
  };
};

test("conflicting budgets become one question and stay off the brief", () => {
  const source = "Budget is INR 30,000. Our fixed budget is INR 60,000.";
  const items = read(source);
  expect(items.filter(safe)).toHaveLength(0);
  expect(tasks(items)).toHaveLength(0);
  const asked = questions(items).filter((q) => q.area === "Budget");
  expect(asked.map((q) => q.question)).toEqual([
    "You mentioned INR 30,000 and INR 60,000. Which one is the final budget?",
  ]);
  expect(exportBrief("X", items)).not.toMatch(/^Confirmed/m);
  const n = questions(items).findIndex((q) => q.area === "Budget") + 1;
  const r = answer(source, n + ". INR 60,000");
  expect(r.pending).toHaveLength(0);
  expect(r.items.filter((i) => i.area === "Budget").map((i) => i.text)).toEqual(
    ["INR 60,000"],
  );
});
test("a preferred amount under a maximum is not a conflict", () => {
  expect(
    said("My preferred budget is INR 40000. My maximum budget is INR 50000."),
  ).toEqual([
    ["Confirmed", "Project budget"],
    ["Confirmed", "Project budget"],
  ]);
});
test.each([
  ["Launch by 14 February 2027. We need it live by 20 March 2027."],
  ["We need 3 pages. We need 5 pages."],
  ["We need a blog. No blog."],
  ["We need five pages (Home, Menu)."],
])("other statements that clash are not confirmed: %s", (s) => {
  expect(read(s).filter(safe)).toHaveLength(0);
});
test.each([
  "We need four pages: Home, About, Contact, Terms and Conditions.",
  "We don't need Instagram integration. A contact form is enough.",
  "Launch by 14 February 2027. The site must be live by 14 February.",
])("statements that agree stay confirmed: %s", (s) => {
  expect(
    read(s)
      .filter((i) => i.quote)
      .every(safe),
  ).toBe(true);
});
test("a list of features becomes separate requirements that keep the doubt", () => {
  const s =
    "We might need appointment bookings, customer login and a photo gallery.";
  expect(said(s)).toEqual([
    ["Unclear", "Bookings"],
    ["Unclear", "Sign-in"],
    ["Unclear", "Photo gallery"],
  ]);
  expect(read(s)[1]).toMatchObject({
    quote: s,
    text: "We might need customer login",
  });
  expect(said("We need bookings, payments and login.")).toHaveLength(3);
});
test("confirming one feature keeps the others", () => {
  const r = answer(
    "We might need appointment bookings, customer login and a photo gallery.",
    "We need customer login.",
  );
  expect(r.items.filter((i) => i.quote).map((i) => [i.title, safe(i)])).toEqual(
    [
      ["Bookings", false],
      ["Sign-in", true],
      ["Photo gallery", false],
    ],
  );
});
test.each([
  "Not decided yet.",
  "We have not decided.",
  "Still thinking",
  "No idea",
  "Let me check",
  "Will tell you tomorrow",
  "I don't know",
  "You decide",
])("an undecided answer is never confirmed: %s", (s) => {
  const r = answer("We might need customer login.", "1. " + s);
  expect(r.applied).toHaveLength(0);
  expect(r.items).toEqual(r.before);
  expect(r.pending.every((i) => !safe(i))).toBe(true);
  expect(read(s, [], true).some(safe)).toBe(false);
});
test.each([
  "30 February 2027",
  "31 April 2027",
  "31/02/2027",
  "2027-02-30",
  "February 30, 2027",
  "29 Feb 2027",
])("an impossible date is questioned: %s", (d) => {
  const items = read("We need the website live by " + d + ".");
  expect(items.some(safe)).toBe(false);
  expect(
    questions(items)
      .map((q) => q.question)
      .join(),
  ).toContain("isn’t a real date");
  expect(answer("We need 3 pages.", "4. " + d).applied).toHaveLength(0);
});
test.each(["29 February 2028", "28 Feb 2027", "31/12/2027", "12/31/2027"])(
  "a real date is accepted: %s",
  (d) => expect(read("Launch by " + d + ".").some(safe)).toBe(true),
);
test("a book store is a shop, and booking still means booking", () => {
  expect(said("I want an online book store.")).toEqual([
    ["Confirmed", "Online store"],
  ]);
  expect(said("Customers should book a class.")[0][1]).toBe("Bookings");
  expect(said("We need online bookings.")[0][1]).toBe("Bookings");
});
test("one hosting agreement is one requirement, without a loose comma", () => {
  const s =
    "I will purchase the domain and hosting, and you will handle the website deployment.";
  const hosting = read(s).filter((i) => i.area === "Hosting");
  expect(hosting.map((i) => i.text)).toEqual([s]);
  expect(
    read("We need 3 pages, and I will send the photos, but no blog.").some(
      (i) => /,$/.test(i.quote),
    ),
  ).toBe(false);
});
test("“or” after a refusal excludes both", () => {
  const items = read("We do not want online ordering or online payments.");
  expect(items.filter(safe).map((i) => i.text)).toEqual([
    "We do not want online ordering",
    "We do not want online payments",
  ]);
  expect(read("We want bookings or payments.").some(safe)).toBe(false);
});
test("analysing a reply again does not repeat accepted answers", () => {
  const source = "We might need online payments. We might need a blog.";
  const reply = "We need online payments. We might want a blog.";
  const first = answer(source, reply);
  expect(first.pending).toHaveLength(1);
  const kept = { ...first.pending[0], area: "Other" as const };
  const again = reanalyseSaved(
    source,
    [...first.items, kept],
    reply,
    [],
    [],
    [],
    first.sent,
    [],
  );
  expect(again.applied).toHaveLength(0);
  expect(again.pending).toHaveLength(0);
});
test("a numbered answer reaches a project detail question", () => {
  const source = "We need the thing we discussed.";
  const items = read(source);
  const detail = items.find((i) => i.area === "Other")!;
  const n = questions(items).findIndex((q) => q === detail) + 1;
  const r = answer(source, n + ". Patients can book a visit with a doctor");
  expect(r.applied.map((i) => i.match)).toEqual([detail.id]);
});
test("naming the kind of website raises no question", () => {
  for (const s of ["We need a clinic website.", "I want a website."]) {
    expect(read(s).some((i) => i.quote)).toBe(false);
    expect(leftover(s, read(s))).toHaveLength(1);
  }
});
test("a product price is not the project budget", () => {
  expect(
    said("Integrate Stripe for the $49/mo plan. Total budget is $18,000."),
  ).toEqual([
    ["Confirmed", "Payments"],
    ["Confirmed", "Project budget"],
  ]);
});
test("technical wording is understood", () => {
  expect(
    said("Users must authenticate via Google SSO and email/password with 2FA."),
  ).toEqual([["Confirmed", "Sign-in"]]);
  expect(said("We already own portal.acmesaas.io on Cloudflare.")).toEqual([
    ["Confirmed", "Hosting & domain"],
  ]);
});
test("“launch” in an answer does not touch the launch date", () => {
  const r = answer(
    sample,
    "1. Yes, launch with Order Now opening our WhatsApp business chat.",
  );
  expect(r.applied.map((i) => i.title)).toEqual(["Online ordering"]);
  expect(r.pending).toHaveLength(0);
});
test("the budget question keeps the currency, and ~ is an estimate", () => {
  const item = read("Budget ~€2,500").find((i) => i.area === "Budget")!;
  expect(safe(item)).toBe(false);
  expect(item.question).toContain("€2,500");
});
test("bug reports are recognised as a different kind of request", () => {
  expect(existingProduct("The export button crashes on Safari.")).toBe(true);
  expect(existingProduct(sample)).toBe(false);
  expect(
    existingProduct("Our old site is broken. We need a new website."),
  ).toBe(false);
});

// Found while checking the fixes above.
test("features listed after a page count are kept", () => {
  expect(
    said(
      "We need a website with 5 pages, online ordering, UPI payments and a gallery.",
    ).map(([, t]) => t),
  ).toEqual(["Website pages", "Online ordering", "Payments", "Photo gallery"]);
});
test("a date for content is not a second launch date", () => {
  const items = read(
    "Content will be provided by our team by 5 Jan 2027. Site should go live by 26 January 2027.",
  );
  expect(items.filter((i) => i.area === "Deadline").map(safe)).toEqual([true]);
});
test("search by price is not a budget, and speed is not a deadline", () => {
  expect(said("Search by city and price.").map(([, t]) => t)).toEqual([
    "Search",
  ]);
  const fast = read("The site should load quickly.").filter((i) => i.quote);
  expect(fast.map((i) => [i.area, safe(i)])).toEqual([["Features", false]]);
});
