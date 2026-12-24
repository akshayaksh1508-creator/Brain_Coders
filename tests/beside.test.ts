import { describe, expect, it } from "vitest";
import { reviewMessage } from "../lib/review";
import type { Column } from "../lib/types";

type Cards = Partial<Record<Column, string[]>>;
const SITE = ["Gallery page", "Contact form"];

/** A list can sit on either side of a budget or a date. None of it may disappear. */
const BESIDE: [message: string, cards: Cards][] = [
  ["£500 for a site with a gallery and a contact form", { confirmed: ["Budget: £500", ...SITE] }],
  ["We have £500 for a site with a gallery and a contact form.", { confirmed: ["Budget: £500", ...SITE] }],
  ["We can pay £500 for a gallery and a contact form.", { confirmed: ["Budget: £500", ...SITE] }],
  ["Our budget is £500, with a gallery and a contact form.", { confirmed: ["Budget: £500", ...SITE] }],
  ["Keep it under £500, with a gallery and a contact form.", { confirmed: ["Budget: under £500", ...SITE] }],
  ["A gallery and a contact form for £500 max", { confirmed: ["Budget: £500 max", ...SITE] }],
  ["We go live on 15 March with a gallery and a contact form.", { confirmed: ["Launch by 15 March", ...SITE] }],
  ["Please launch it by 15 March with a gallery and a contact form.", { confirmed: ["Launch by 15 March", ...SITE] }],
  ["Budget £500, deadline 15 March, gallery and contact form.", { confirmed: ["Budget: £500", "Launch by 15 March", ...SITE] }],
  ["Need website by 10 Jan with gallery and contact form budget £500", { confirmed: ["Launch by 10 Jan", ...SITE, "Budget: £500"] }],
  ["Budget £500 need by 10 Jan", { confirmed: ["Budget: £500", "Launch by 10 Jan"] }],
  // a question keeps the list open
  ["Can you launch by 15 March with a gallery and a contact form?", { ask: ["Launch date", "Gallery, maybe", "Contact form, maybe"] }],
  ["Budget is £500?", { ask: ["Budget: £500"] }],
  // … and what the client sells, owns or cooks is not on the list
  ["We have £500 for the shop.", {}],
  ["We open on 15 March with a new menu.", {}],
  ["We need a page to sell tickets for £20", { confirmed: ["Page to sell tickets for £20"] }],
  // money is not something the client sends
  ["We have a budget of £50,000 for the logo and the photos.", { confirmed: ["Budget: £50,000"] }],
  // one thing now, another later
  ["We need a contact form now, blog later.", { confirmed: ["Contact form now"], ask: ["Blog, maybe later"] }],
  ["We need a gallery and a blog later.", { ask: ["Gallery, maybe later", "Blog, maybe later"] }],
];

/** Sentences that only got part of what they say onto a card. */
const PARTLY = [
  "We open on 5 May and need a gallery.",
  "We're opening in March and need a site with a menu.",
  "Budget for the March launch is 20k.",
  "We can pay £500 by 5 May.",
  "Photos needed by Monday",
];

const NOTHING_LEFT = [
  "We need a page about our 5 May event.",
  "We'll send the photos by 5 May.",
  "We need a gallery and a contact form by 15 March.",
  "Our budget is £500 and we need a gallery.",
];

const notes = (message: string) => Object.values(reviewMessage(message).unused);

describe("lists beside a budget or a date", () => {
  it.each(BESIDE)("%s", (message, expected) => {
    const { cards } = reviewMessage(message);
    for (const home of ["confirmed", "provides", "ask", "excluded"] as const) {
      expect(cards.filter((card) => card.home === home && card.evidence.length).map((card) => card.title).sort(), home).toEqual([...(expected[home] ?? [])].sort());
    }
  });

  it.each(PARTLY)("says so when part of a sentence is on no card: %s", (message) => {
    expect(notes(message)).toEqual(["partly"]);
  });

  it.each(NOTHING_LEFT)("adds no note when all of it is: %s", (message) => {
    expect(notes(message)).toEqual([]);
  });
});
