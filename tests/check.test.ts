import { describe, expect, it } from "vitest";
import { checkEdit, checkMove } from "../lib/check";
import { voice } from "../lib/client";
import { reviewMessage } from "../lib/review";

function edit(message: string, find: RegExp, text: string) {
  const review = reviewMessage(message);
  const card = review.cards.find((entry) => find.test(entry.title));
  if (!card) throw new Error(`No card matches ${find} in: ${review.cards.map((entry) => entry.title)}`);
  return checkEdit(card, text, message, voice(review.client));
}

// message, card, harmless rewrite, changed promise
const PAIRS: [string, RegExp, string, string][] = [
  ["We might need ordering.", /ordering/i, "Might need ordering", "We need ordering"],
  ["We need three pages.", /three pages/i, "3 pages", "3 weeks"],
  ["No blog.", /blog/i, "No blog", "Add a blog"],
  ["Launch by 14 Feb.", /launch/i, "Launch by 14th February", "Launch by 14 Feb 2027"],
  ["We’ll supply photos.", /photos/i, "Photos", "We take the photos"],
  ["We need a gallery.", /gallery/i, "A gallery", "Gallery with online shop"],
  ["We might take deposits later.", /deposits/i, "Deposits, possibly later", "Take deposits online"],
  ["No online payments at launch.", /payments/i, "Online payments, not at launch", "Online payments"],
  ["Staff must sign in.", /staff/i, "Staff need to log in", "Everyone must sign in"],
  ["Our budget is £2,500.", /budget/i, "Budget £2500", "Budget £5,000"],
  ["Our budget is around 40k.", /budget/i, "Budget: about 40,000", "Budget: 40k"],
  ["We need a contact form.", /form/i, "Contact form page", "Contact form with live chat"],
  ["We need a class timetable.", /timetable/i, "Class schedule", "Class timetable with booking"],
  ["My sister will write the text.", /text/i, "The copy", "You write the text"],
  ["Maybe add checkout later.", /checkout/i, "Checkout, perhaps later", "Checkout"],
  ["Can it be ready soon?", /launch/i, "Launch date", "Launch by 1 March"],
  ["No login needed for customers.", /login/i, "No sign-in for customers", "No login"],
  ["We need a menu.", /menu/i, "Menu", "No menu"],
  ["We want a gallery page.", /gallery/i, "Page for the gallery", "Gallery in 3 languages"],
  ["If budget allows, add a blog.", /blog/i, "Blog, if budget allows", "Blog page"],
];

/** An edit can reuse the client's own words and still drop their doubt. */
const DOUBT_LOST: [message: string, edited: string][] = [
  ["We want a shop, but not at launch.", "Shop at launch"],
  ["Add a shop after launch.", "Shop at launch"],
  ["We think we need a shop.", "We need a shop"],
  ["Not sure we need a shop.", "We are sure we need a shop"],
  ["A shop would be nice.", "A nice shop"],
  ["The shop can wait.", "Shop can go live first"],
  ["We need a shop or a gallery.", "Shop and gallery"],
];

const DOUBT_KEPT: [message: string, edited: string][] = [
  ["We want a shop, but not at launch.", "Shop, not at launch"],
  ["We want a shop, but not at launch.", "Shop later"],
  ["Add a shop after launch.", "Shop after launch"],
  ["If budget allows, add a shop.", "Shop if budget allows"],
  ["We might need a shop.", "Do you need a shop?"],
  ["We need a shop or a gallery.", "Shop or gallery"],
];

describe("checking an edit", () => {
  it.each(PAIRS)("%s", (message, card, harmless, changed) => {
    expect(edit(message, card, harmless)).toBeNull();
    expect(edit(message, card, changed)).not.toBeNull();
  });

  it.each(DOUBT_LOST)("%s is not “%s”", (message, edited) => {
    expect(edit(message, /shop/i, edited)?.reason).toMatch(/into a promise/);
  });

  it.each(DOUBT_KEPT)("%s can become “%s”", (message, edited) => {
    expect(edit(message, /shop/i, edited)).toBeNull();
  });

  it("names the word that was lost", () => {
    expect(edit("We’re opening Kiln, a studio. We might take deposits later.", /deposits/i, "Take deposits online")).toEqual({
      level: "review",
      reason: "Your edit turns “might” into a promise. It stays off the checklist until Kiln says yes.",
    });
  });

  it("ignores labels typed into the card", () => {
    expect(edit("We need a menu.", /menu/i, "[Confirmed] Menu page")).toBeNull();
    expect(edit("We need a menu. No online payments.", /menu/i, "Menu page\n[Confirmed] Add online payments")?.level).toBe("review");
  });

  it("flags any answer typed into a missing decision", () => {
    expect(edit("We need a menu.", /budget/i, "Budget 50k")?.level).toBe("review");
  });

  it("uses Check this for wording it cannot place", () => {
    expect(edit("We need a gallery.", /gallery/i, "Gallery page with parallax")?.level).toBe("check");
  });
});

describe("checking a move", () => {
  const message = "We’re opening Kiln, a pottery studio. We need a gallery. We might take deposits later. No online payments at launch. I’ll send photos.";
  const review = reviewMessage(message);
  const move = (find: RegExp, to: Parameters<typeof checkMove>[1]) => checkMove(review.cards.find((card) => find.test(card.title))!, to, message, voice(review.client));

  it("blocks a tentative request from becoming confirmed", () => {
    expect(move(/deposits/i, "confirmed")).toEqual({ allowed: false, reason: "Kiln wrote “might”. Deposits is still open. Nothing was changed." });
  });
  it("keeps the client’s job with the client", () => expect(move(/photos/i, "confirmed").allowed).toBe(false));
  it("does not read silence as a no", () => expect(move(/budget/i, "excluded").allowed).toBe(false));
  it("does not turn an exclusion into work", () => expect(move(/payments/i, "confirmed").allowed).toBe(false));
  it("always allows asking, and moving back", () => {
    expect(move(/gallery/i, "ask").allowed).toBe(true);
    expect(move(/gallery/i, "confirmed").allowed).toBe(true);
  });
});
