import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { copyText } from "../lib/copy";
import { matchReplies } from "../lib/replies";
import { reviewMessage } from "../lib/review";
import type { Column } from "../lib/types";
import { MESSAGES } from "./messages";

type Cards = Partial<Record<Column, string[]>>;

/** Clients correct themselves halfway through a message. Whatever they took back or replaced has to become a question. */
const CORRECTED: [message: string, cards: Cards][] = [
  // taken back
  ["We need a blog. No, wait, we don't.", { ask: ["Blog page"] }],
  ["We need a blog. Actually, no.", { ask: ["Blog page"] }],
  ["We need a blog. Or maybe not.", { ask: ["Blog page"] }],
  ["We need a blog. Sorry, we don't need one.", { ask: ["Blog page"] }],
  ["We need a blog. Actually we don't, just a gallery.", { ask: ["Blog page"], confirmed: ["Gallery page"] }],
  ["We need a blog and a gallery. Scratch that.", { ask: ["Blog page", "Gallery page"] }],
  ["We need a blog and a gallery. Actually, no blog.", { ask: ["Blog page"], confirmed: ["Gallery page"] }],
  ["We need a blog and a gallery. Forget the blog.", { ask: ["Blog page"], confirmed: ["Gallery page"] }],
  ["Add a shop. Never mind the shop. Add a gallery.", { ask: ["Shop"], confirmed: ["Gallery page"] }],
  ["hey need a menu page and contact form. actually no contact form just whatsapp button", { ask: ["Contact form"], confirmed: ["Menu page", "Whatsapp button"] }],
  ["We need a gallery. I'll send photos. Actually I won't.", { ask: ["The photos"], confirmed: ["Gallery page"] }],
  // wanted after all
  ["No blog. Actually yes, we do need a blog.", { ask: ["Blog page"] }],
  ["No online payments. Actually, scratch that.", { ask: ["Online payments"] }],
  // one thing in place of another
  ["Please add a contact form, no wait, a booking form.", { ask: ["Contact form or booking form"] }],
  ["We need a contact form. I meant a booking form.", { ask: ["Contact form or booking form"] }],
  ["We need five pages, sorry, six pages.", { ask: ["Five pages or six pages"] }],
  ["We need a gallery, a blog or rather a news page, and a map.", { ask: ["Blog page or news page"], confirmed: ["Gallery page", "Map"] }],
  ["We need a gallery. Can you do a slideshow instead?", { ask: ["Gallery page"] }],
  ["We need a gallery. Change the gallery to a slideshow.", { ask: ["Gallery page"] }],
  ["We need a gallery. Actually instead of a gallery we want a slideshow.", { ask: ["Gallery page"], confirmed: ["Slideshow"] }],
  // another figure or date
  ["We need a gallery. Our budget is £2,000. Sorry, I meant £3,000.", { ask: ["Budget"], confirmed: ["Gallery page"] }],
  ["need a gallery. budget is 2k no wait 3k", { ask: ["Budget"], confirmed: ["Gallery page"] }],
  ["Budget is £2,000. Make it £3,000 instead. We need a gallery.", { ask: ["Budget"], confirmed: ["Gallery page"] }],
  ["We need a gallery live by 15 March, sorry, 20 March.", { ask: ["Launch date"], confirmed: ["Gallery page"] }],
  ["We need a gallery live by 15 March. Actually 20 March.", { ask: ["Launch date"], confirmed: ["Gallery page"] }],
];

/** The same words in messages where nothing changes. */
const UNCHANGED: [message: string, cards: Cards][] = [
  ["We actually need a blog.", { confirmed: ["Blog page"] }],
  ["We need a blog. Actually we also need a map.", { confirmed: ["Blog page", "Map"] }],
  ["We need a blog. Sorry, we also need a map.", { confirmed: ["Blog page", "Map"] }],
  ["We need a blog, sorry for the rush.", { confirmed: ["Blog page"] }],
  ["Sorry for the long message! We need a gallery and a shop.", { confirmed: ["Gallery page", "Shop"] }],
  ["We need a gallery. Sorry, forgot to say: no blog.", { confirmed: ["Gallery page"], excluded: ["Blog"] }],
  ["We need a gallery. Sorry, the photos are on Drive.", { confirmed: ["Gallery page"] }],
  ["We need a gallery. Actually my cousin made our old site.", { confirmed: ["Gallery page"] }],
  ["We need a gallery. Tickets are £20. Sorry, £25. Budget is £2,000.", { confirmed: ["Gallery page", "Budget: £2,000"] }],
  ["We need a gallery. We open on 15 March. Sorry, 20 March.", { confirmed: ["Gallery page"] }],
  ["No blog. A news page instead.", { confirmed: ["News page"], excluded: ["Blog"] }],
  ["We need a slideshow instead of a gallery.", { confirmed: ["Slideshow instead of a gallery"] }],
  ["No blog, just a gallery and a menu.", { confirmed: ["Gallery page", "Menu page"], excluded: ["Blog"] }],
  ["We don't want anything fancy just a simple gallery.", { confirmed: ["Simple gallery page"] }],
  ["No online payments just yet. We need a shop.", { confirmed: ["Shop"], excluded: ["Online payments for now"] }],
];

function cardsIn(message: string): Cards {
  const { cards } = reviewMessage(message);
  const found: Cards = {};
  for (const card of cards.filter((entry) => entry.evidence.length)) (found[card.home] ??= []).push(card.title);
  return Object.fromEntries(Object.entries(found).map(([home, titles]) => [home, titles.sort()]));
}
const sorted = (cards: Cards) => Object.fromEntries(Object.entries(cards).map(([home, titles]) => [home, [...titles].sort()]));

describe("a client who changes their mind in the message", () => {
  it.each(CORRECTED)("asks about “%s”", (message, cards) => expect(cardsIn(message)).toEqual(sorted(cards)));
  it.each(UNCHANGED)("reads “%s” as it stands", (message, cards) => expect(cardsIn(message)).toEqual(sorted(cards)));

  it("quotes both halves, so the client can see what doesn't fit", () => {
    const question = (message: string) => reviewMessage(message).cards.find((card) => card.evidence.length)?.question;
    expect(question("We need a contact form. Sorry, a booking form.")).toBe("You mentioned “contact form”, then wrote “Sorry, a booking form”. Which one do you want?");
    expect(question("We need a blog. Actually, no.")).toBe("You mentioned “blog page”, then wrote “Actually, no”. What should I go with?");
    expect(question("Our budget is £2,000. Sorry, I meant £3,000.")).toBe("You gave more than one budget figure. Which one should I work to?");
  });

  it("keeps everything that was taken back off the checklist", () => {
    for (const [message, { ask = [] }] of CORRECTED) {
      const checklist = copyText("checklist", viewBoard(newBoard(message)));
      for (const title of ask) expect(checklist, message).not.toContain(title);
    }
  });
});

type Match = [question: number, column: Column, title: string];
const DEPOSITS = { yes: [1, "confirmed", "Deposits on the site"], no: [1, "excluded", "No deposits on the site"] } satisfies Record<string, Match>;
const BOOKING = { yes: [4, "confirmed", "Class booking on the site"], no: [4, "excluded", "No class booking on the site"] } satisfies Record<string, Match>;
const budget = (figure: string): Match => [3, "confirmed", `Budget: ${figure}`];

/** Answers to four questions: deposits, launch date, budget and class booking. */
const REPLIES: [reply: string, matches: Match[]][] = [
  // two answers, so the user picks the one that counts
  ["1. Yes please. Actually no, leave it out.", [DEPOSITS.yes, DEPOSITS.no]],
  ["1. Yes, oh wait no", [DEPOSITS.yes, DEPOSITS.no]],
  ["1. Yes, actually forget it", [DEPOSITS.yes, DEPOSITS.no]],
  ["1. No. Actually yes, £20.", [DEPOSITS.no, [1, "confirmed", "Deposits on the site: £20"]]],
  ["1. No deposits\n1. Actually yes please", [[1, "excluded", "No deposits"], DEPOSITS.yes]],
  ["4. No. Scratch that, yes.", [BOOKING.no, BOOKING.yes]],
  ["3. £2,000, sorry, £3,000", [budget("£2,000"), budget("£3,000")]],
  ["3. £2,000 no actually £3,000", [budget("£2,000"), budget("£3,000")]],
  ["3. £2,000 - no wait, make that £2,500 max", [budget("£2,000"), budget("£2,500 max")]],
  ["3. £2,000\n3. £3,000", [budget("£2,000"), budget("£3,000")]],
  ["3. £2,000\nSorry, make it £3,000", [budget("£2,000"), budget("£3,000")]],
  // taken back with nothing in its place
  ["1. Yes. Hmm, actually not sure.", [[1, "ask", "Deposits, maybe later"]]],
  ["1. Yes but my partner says no", [[1, "ask", "Deposits, maybe later"]]],
  ["2. 15 March. Scratch that.", [[2, "ask", "Launch date"]]],
  ["3. £2,000. On second thoughts let me check with my partner.", [[3, "ask", "Budget"]]],
  // one answer that only sounds like a change
  ["1. No, actually, people can pay in person", [[1, "excluded", "No deposits on the site: people can pay in person"]]],
  ["1. Yes. Actually £20 is better.", [[1, "confirmed", "Deposits on the site: £20 is better"]]],
  ["4. No, sorry, people can email us to book", [[4, "excluded", "No class booking on the site: people can email us to book"]]],
  ["4. Sorry, no", [BOOKING.no]],
  ["4. Yes, I mean the drop-in classes", [[4, "confirmed", "Class booking on the site: the drop-in classes"]]],
  ["2. 15 March. Sorry it's so soon.", [[2, "confirmed", "Live by 15 March"]]],
  ["2. 15 March, sorry for the rush", [[2, "confirmed", "Live by 15 March"]]],
  ["3. Correction: £2,500", [budget("£2,500")]],
];

describe("a client who changes their mind in a reply", () => {
  it.each(REPLIES)("%j", (reply, expected) => {
    const { matches } = matchReplies(reply, viewBoard(newBoard(MESSAGES.kiln)));
    expect(matches.map((match) => [match.questionNumber, match.column, match.title])).toEqual(expected);
  });

  it("shows each answer in the client's own words", () => {
    const { matches, unmatched } = matchReplies("1. Yes please. Actually no, leave it out.", viewBoard(newBoard(MESSAGES.kiln)));
    expect(matches.map((match) => match.segment.text)).toEqual(["Yes please.", "Actually no, leave it out."]);
    expect(unmatched).toEqual([]);
  });

  it("leaves a second answer that names nothing new in sight", () => {
    const { matches, unmatched } = matchReplies("3. £2,000\n3. £2,000", viewBoard(newBoard(MESSAGES.kiln)));
    expect(matches).toHaveLength(1);
    expect(unmatched).toEqual(["£2,000"]);
  });
});

/** Text like this once kept the page busy for minutes. */
const REPETITIVE: [name: string, text: string][] = [
  ["the same small word", `${"so ".repeat(26)}much. We need a blog`],
  ["sorry, over and over", `${"sorry ".repeat(25)}we need a blog`],
  ["wide gaps, as in a copied table", `We need a blog${" ".repeat(1200)}and a gallery x`],
  ["a line of commas", `We need a blog ${", ".repeat(600)}x`],
  ["just the, the, the", `1. ${"just the ".repeat(13)}q`],
  ["a long word in capitals", `We need a blog.\nThanks,\n${"A".repeat(120)}!`],
];

describe("long and repetitive text", () => {
  it.each(REPETITIVE)("is read straight away: %s", (_, text) => {
    const board = viewBoard(newBoard(MESSAGES.kiln));
    const start = performance.now();
    viewBoard(newBoard(text));
    matchReplies(text, board);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
