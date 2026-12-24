import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { copyText } from "../lib/copy";
import { reviewMessage } from "../lib/review";
import type { Column } from "../lib/types";

const titles = (message: string, home: Column) => reviewMessage(message).cards.filter((card) => card.home === home && card.evidence.length).map((card) => card.title);

/** "We need a blog." followed by one of these is no longer a firm request. */
const PUT_OFF = [
  "Maybe later.", "It can wait.", "It can come later.", "Later is fine.", "Not at launch.", "Not now.", "Phase 2.", "One day.", "Eventually.", "Maybe next year.", "Let's do it next year.",
  "If budget allows.", "Only if there's time.", "When we can afford it.", "We can't afford it now.", "Budget permitting.", "Depends on the cost.", "Only if it's cheap.",
  "Not sure yet.", "I think.", "Probably.", "We'll see.", "This may change.", "We might not need it.", "I don't think we need it.", "Just an idea.",
  "It's optional.", "Nice to have.", "It'd be nice.", "But not essential.", "It's not important.", "Not a deal breaker.",
  "We don't need it at launch.", "No need for now.", "Don't build it yet.", "Leave it out for now.", "We can launch without it.", "It doesn't have to be there at launch.",
  "Let me check with my partner.", "My partner is not sure.", "To be discussed.", "Not agreed yet.", "Could it come later?", "Baad mein.", "Abhi nahi.", "that can wait tho", "maybe later lol",
];

/** These say something else, so the blog stays agreed. */
const STILL_FIRM = [
  "That would be great.", "That would be great, thanks!", "It's not optional.", "It can't wait.", "That's a must.", "We need it first.", "It is important.", "I think it's important.",
  "Is it possible?", "What would that cost?", "We could do that.", "If that's ok.", "Not sure what else.", "Launch TBC.", "No budget yet.", "No rush.", "Hopefully next month.",
];

const ELSEWHERE: [message: string, cards: Partial<Record<Column, string[]>>][] = [
  // only the thing it is about
  ["We need a menu page, a gallery and a blog. The blog can wait.", { confirmed: ["Menu page", "Gallery page"], ask: ["Blog page"] }],
  ["We need a menu page, a gallery and a blog. The last one can wait.", { confirmed: ["Menu page", "Gallery page"], ask: ["Blog page"] }],
  ["We need a gallery and a blog. Maybe later.", { ask: ["Gallery page", "Blog page"] }],
  ["We need a gallery. We may move the studio to York. Not sure yet.", { confirmed: ["Gallery page"] }],
  ["We need a blog.\n\nMaybe later.", { confirmed: ["Blog page"] }],
  // budgets, dates and what the client sends
  ["Our budget is £500. It's flexible.", { ask: ["Budget: £500"] }],
  ["Our budget is £500. Could go a bit higher.", { ask: ["Budget: £500"] }],
  ["Our budget is £500. That's final.", { confirmed: ["Budget: £500"] }],
  ["Our budget is £500. Maybe £600.", { ask: ["Budget"] }],
  ["We need it live by 15 March. Not fixed yet.", { ask: ["Launch by 15 March"] }],
  ["We need it live by 15 March. It can't be later.", { confirmed: ["Launch by 15 March"] }],
  ["I'll send the photos. Not sure yet.", { ask: ["The photos"] }],
  ["I'll send the photos. Maybe later.", { provides: ["The photos"] }],
  // "not yet" agrees with a no, "that could change" does not
  ["No online payments. Not yet.", { excluded: ["Online payments"] }],
  ["We don't want a blog. That could change.", { ask: ["Blog"] }],
  // in one sentence
  ["We want a blog, but we don't need it at launch.", { ask: ["Blog page"] }],
  ["We want a blog, but not needed now.", { ask: ["Blog page"] }],
  // in the next message of a chat
  ["[22/12/26, 9:14 pm] Priya: We need a blog\n[22/12/26, 9:15 pm] Priya: maybe later", { ask: ["Blog page"] }],
];

describe("a doubt in the next sentence", () => {
  it.each(PUT_OFF)("reopens it: We need a blog. %s", (next) => {
    expect(titles(`We need a blog. ${next}`, "confirmed")).toEqual([]);
    expect(titles(`We need a blog. ${next}`, "ask")).toEqual(["Blog page"]);
  });

  it.each(STILL_FIRM)("leaves it alone: We need a blog. %s", (next) => {
    expect(titles(`We need a blog. ${next}`, "confirmed")).toEqual(["Blog page"]);
    expect(titles(`We need a blog. ${next}`, "excluded")).toEqual([]);
  });

  it.each(ELSEWHERE)("%s", (message, expected) => {
    for (const home of ["confirmed", "provides", "ask", "excluded"] as const) expect(titles(message, home).sort(), home).toEqual([...(expected[home] ?? [])].sort());
  });

  it("shows both sentences on the card and asks about them", () => {
    const message = "We need a blog. It can wait.";
    const card = reviewMessage(message).cards.find((entry) => entry.title === "Blog page");
    expect(card?.evidence.map(({ start, end }) => message.slice(start, end))).toEqual(["We need a blog.", "It can wait."]);
    expect(card?.question).toBe("You asked for “blog page”, then wrote “It can wait”. Should it be part of the launch?");
    expect(copyText("checklist", viewBoard(newBoard(message)))).toBe("");
  });
});
