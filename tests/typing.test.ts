import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { readable } from "../lib/readable";
import { matchReplies } from "../lib/replies";
import { reviewMessage } from "../lib/review";
import type { Column } from "../lib/types";
import { MESSAGES } from "./messages";

/** What each card says and where it went. Capitals don't count. */
const cardsFor = (message: string) =>
  reviewMessage(message).cards.filter((card) => card.evidence.length).map((card) => `${card.home}: ${card.title}`.toLowerCase().replace(/’/g, "'"));

const titlesFor = (message: string, home: Column) =>
  reviewMessage(message).cards.filter((card) => card.home === home && card.evidence.length).map((card) => card.title);

const TYPED: [way: string, (message: string) => string][] = [
  ["two spaces between words", (text) => text.replace(/ /g, "  ")],
  ["no space after a full stop", (text) => text.replace(/([.!?]) +(?=\p{L})/gu, "$1")],
  ["no space after a comma", (text) => text.replace(/, +(?=\p{L})/gu, ",")],
  ["no apostrophes", (text) => text.replace(/(?<=\p{L})['’](?=(?:t|ll|re|m|ve|d)\b)/gu, "")],
  ["small letters only", (text) => text.toLowerCase()],
  ["an emoji after each sentence", (text) => text.replace(/([.!?])(?= |$)/gm, "$1 🙂")],
  ["an emoji instead of each full stop", (text) => text.replace(/\.(?= [A-Z]|$)/gm, " 🙏")],
  ["invisible characters from a web page", (text) => text.replace(/ (?=n)/g, " \u200B")],
  ["line endings from Windows", (text) => text.replace(/\n/g, "\r\n")],
];

const ORDINARY = [
  MESSAGES.kiln,
  MESSAGES.signIn,
  "We need a home page, a menu page and a contact form. We don't want a blog. I'll send the photos. We might add a shop later. Our budget is £500. We need it live by 15 March.",
  "Can you add a map? No online payments. My sister will write the text.",
];

describe("the way a message is typed", () => {
  it.each(TYPED)("changes no card: %s", (_, retype) => {
    for (const message of ORDINARY) expect(cardsFor(retype(message)), retype(message)).toEqual(cardsFor(message));
  });

  it("changes no card when a sentence is all in capitals", () => {
    expect(titlesFor("WE NEED A GALLERY AND A CONTACT FORM. NO BLOG PLEASE.", "confirmed")).toEqual(["Gallery page", "Contact form"]);
    expect(titlesFor("WE NEED A GALLERY AND A CONTACT FORM. NO BLOG PLEASE.", "excluded")).toEqual(["Blog"]);
  });

  it("never turns a no into a yes when a space is missing", () => {
    for (const message of ["We need a menu page.no booking please", "We need a menu page,no booking", "We need a menu page 🙂 no booking"]) {
      expect(titlesFor(message, "confirmed"), message).toEqual(["Menu page"]);
      expect(titlesFor(message, "excluded"), message).toEqual(["Booking"]);
    }
  });

  it.each([
    "Our site is kiln.co.uk and we need a gallery.",
    "Email hello@kiln.studio when it's done. We need a gallery.",
    "Look at https://example.com/page?id=3 for ideas. We need a gallery.",
    "We open at 9 a.m. and close at 5 p.m. We need a gallery.",
    "Dr.Rao will call you. We need a gallery.",
  ])("keeps addresses, times and names whole: %s", (message) => {
    expect(titlesFor(message, "confirmed")).toEqual(["Gallery page"]);
    expect(readable(message).text).toBe(message);
  });
});

/** Marks people use for yes and no, and what each list should give. */
const MARKED: [message: string, confirmed: string[], excluded: string[]][] = [
  ["We need:\n✅ Home page\n✅ Menu\n❌ Blog\n❌ Online payments", ["Home page", "Menu page"], ["Blog", "Online payments"]],
  ["We need ✅ Home ✅ Menu ❌ Blog ❌ Chat", ["Home page", "Menu page"], ["Blog", "Chat"]],
  ["Home ✅\nMenu ✅\nBlog ❌", ["Home page", "Menu page"], ["Blog"]],
  ["No online payments 🚫", [], ["Online payments"]],
  ["❌ No blog please", [], ["Blog"]],
  ["1️⃣ Home page\n2️⃣ Menu\n3️⃣ Contact form", ["Home page", "Menu page", "Contact form"], []],
  ["👉 Gallery\n👉 WhatsApp button\n💰 Budget: £500\n📅 Live by 15 March", ["Gallery page", "WhatsApp button", "Budget: £500", "Launch by 15 March"], []],
  ["We need a gallery 📸, a map 🗺️ and a contact form ✉️", ["Gallery page", "Map", "Contact form"], []],
  ["*We need:*\n- Home\n- Menu\n\n*Not needed:*\n- Blog", ["Home page", "Menu page"], ["Blog"]],
  ["We need a *gallery* and a _map_. No *online payments*.", ["Gallery page", "Map"], ["Online payments"]],
  ["~Blog~ gallery and menu page", ["Gallery page", "Menu page"], ["Blog"]],
];

describe("marks in a message", () => {
  it.each(MARKED)("%s", (message, confirmed, excluded) => {
    expect(titlesFor(message, "confirmed")).toEqual(confirmed);
    expect(titlesFor(message, "excluded")).toEqual(excluded);
  });

  it("leaves something with a doubtful face open", () => {
    expect(titlesFor("We want a blog 🤔", "ask")).toEqual(["Blog, maybe"]);
    expect(titlesFor("🙂 If budget allows, add a blog.", "ask")).toEqual(["Blog, maybe"]);
  });

  it("quotes the client's own characters", () => {
    for (const message of [...MARKED.map(([text]) => text), "We  need a gallery.no blog 🙂 thx", ...TYPED.map(([, retype]) => retype(MESSAGES.kiln))]) {
      const { cards, sentences } = reviewMessage(message);
      for (const { start, end } of [...cards.flatMap((card) => card.evidence), ...sentences, ...sentences.flatMap((sentence) => sentence.clauses)]) {
        expect(start, message).toBeLessThan(end);
        expect(end, message).toBeLessThanOrEqual(message.length);
        expect(message.slice(start, end), message).toMatch(/[\p{L}\p{N}]/u);
        // Never half an emoji.
        expect(message.slice(start, end).isWellFormed(), message).toBe(true);
      }
    }
    const [view] = viewBoard(newBoard("We  need a gallery.no blog 🙂 thx")).columns.confirmed;
    expect(view.quotes).toEqual(["We  need a gallery."]);
  });
});

const LABELLED: [message: string, cards: Partial<Record<Column, string[]>>][] = [
  ["Must have\n- Online booking\n- Gallery\n\nNot needed\n- Blog\n- Shop", { confirmed: ["Online booking", "Gallery page"], excluded: ["Blog", "Shop"] }],
  ["## Pages\n- Home\n- Menu\n## Out of scope\n- Online payments", { confirmed: ["Home page", "Menu page"], excluded: ["Online payments"] }],
  ["Pages\nHome\nAbout\n\nBudget\n£2,000\n\nDeadline\n15 March", { confirmed: ["Home page", "About page", "Budget: £2,000", "Launch by 15 March"] }],
  ["Out of scope: blog, online payments", { excluded: ["Blog", "Online payments"] }],
  ["Client provides: photos, logo", { provides: ["The photos", "The logo"] }],
  ["Nice to have: blog", { ask: ["Blog, maybe"] }],
  ["Timeline: by 15 March", { confirmed: ["Launch by 15 March"] }],
  ["Style: modern, clean", { ask: ["Modern and clean feel"] }],
  ["Contact: priya@kiln.com", {}],
  ["Business: a bakery in Leeds", {}],
  ["Goal: more bookings", {}],
];

describe("headings and labels", () => {
  it.each(LABELLED)("%s", (message, expected) => {
    for (const home of ["confirmed", "provides", "ask", "excluded"] as const) expect(titlesFor(message, home), home).toEqual(expected[home] ?? []);
  });
});

describe("the way a reply is typed", () => {
  const board = viewBoard(newBoard(MESSAGES.kiln));
  const answers = (reply: string) => matchReplies(reply, board).matches.map((match) => [match.questionNumber, match.column, match.title]);
  const PLAIN = [[1, "confirmed", "Deposits on the site"], [2, "confirmed", "Live by 15 March"], [3, "confirmed", "Budget: £500"]];

  it.each([
    "1. Yes\n2. 15 March\n3. £500",
    "1.Yes\n2.15 March\n3.£500",
    "1)Yes\n2)15 March\n3)£500",
    "1️⃣ Yes\n2️⃣ 15 March\n3️⃣ £500",
    "1. Yes 👍\n2. 15 March 🙂\n3. £500 🙏",
    "1.  Yes\n2.  15  March\n3.  £500",
    "*1.* Yes\n*2.* 15 March\n*3.* £500",
    "1 - Yes, 2 - 15 March, 3 - £500",
    "1. YES\n2. 15 March\n3. £500",
  ])("%j", (reply) => {
    const plan = matchReplies(reply, board);
    expect(plan.unmatched).toEqual([]);
    expect(answers(reply)).toEqual(PLAIN);
  });

  it("keeps an answer that is only a picture open", () => {
    for (const reply of ["1. 👍", "1. ✅", "1. ❌", "1. Yes 🙅"]) expect(answers(reply)[0], reply).toEqual([1, "ask", "Deposits, maybe later"]);
  });

  it("quotes the reply as it was typed", () => {
    const [match] = matchReplies("1. No 🙂 maybe  next year", board).matches;
    expect(match.segment.text).toBe("No 🙂 maybe  next year");
    expect(match).toMatchObject({ column: "ask", note: "Client replied: “No 🙂 maybe next year”" });
  });
});

const LONG: [string, string][] = [
  ["emoji", "🙂"], ["ticks", "✅ a "], ["crosses", "❌"], ["numbered emoji", "1️⃣ "], ["stars", "*a "], ["struck out words", "~a~ "],
  ["full stops with no spaces", "a.b"], ["commas with no spaces", ",a"], ["capitals", "WE NEED A BLOG "], ["missing apostrophes", "ill also "],
];

describe("long messages full of marks", () => {
  it.each(LONG)("are read straight away: %s", (_, part) => {
    const text = `We need a blog ${part.repeat(1000)}`.slice(0, 1500);
    const board = viewBoard(newBoard(MESSAGES.kiln));
    const start = performance.now();
    viewBoard(newBoard(text));
    matchReplies(text, board);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
