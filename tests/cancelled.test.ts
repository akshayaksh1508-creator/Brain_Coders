import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";

const board = (text: string, type?: "website" | "branding" | "video") => viewBoard(newBoard(text, type));
const placed = (text: string, type?: "website" | "branding" | "video") => board(text, type).cards.filter((view) => view.quotes.length).map((view) => `${view.column}: ${view.title}`);
const checklist = (text: string, type?: "website" | "branding" | "video") => board(text, type).checklist.map((view) => view.title);

describe("work the client cancels straight after", () => {
  it.each([
    "Actually, scrap that, people can just call us.",
    "Scrap that.",
    "Forget it, people can just call us.",
    "Cancel that, it's too much.",
    "Never mind, we'll use the phone.",
    "No, drop it - too expensive.",
    "On second thought, people can just call us.",
    "Rehne do, log call kar lenge.",
    "रहने दो, लोग कॉल कर लेंगे।",
  ])("is asked about after “%s”", (cancel) => {
    const text = `We need online booking. ${cancel} We need a contact page.`;
    expect(checklist(text)).toEqual(["Contact page"]);
    const card = board(text).columns.ask.find((view) => /booking/i.test(view.title));
    expect(card?.label).toBe("unclear");
    for (const quote of card!.quotes) expect(text).toContain(quote);
  });

  it("only touches what came just before", () => {
    expect(checklist("We need a gallery. We need online booking. Scrap that, people can call.")).toEqual(["Gallery page"]);
  });

  it("does not cancel anything when the client is not cancelling", () => {
    for (const rest of ["Don't forget it, please.", "On second thought, no blog.", "Forget the blog.", "Leave it to me to send photos.", "Skip the newsletter."]) expect(checklist(`We need a gallery. ${rest}`), rest).toContain("Gallery page");
  });
});

describe("a complaint", () => {
  it("is not work", () => {
    expect(checklist("Our logo looks dated. We want a fresh logo.", "branding")).toEqual(["Fresh logo"]);
    for (const text of ["Our gallery page is really slow.", "The contact form is broken.", "Our current menu looks a bit old."]) expect(checklist(text), text).toEqual([]);
    expect(board("Our logo looks dated.", "branding").sentences[0].unused.length + board("Our logo looks dated.", "branding").context.length).toBeGreaterThan(0);
  });
  it("does not hide a request beside it", () => {
    expect(checklist("Our gallery is old, we need a new gallery.").join()).toMatch(/gallery/i);
    expect(checklist("The gallery should look old.").length + board("The gallery should look old.").columns.ask.length).toBeGreaterThan(0);
  });
});

it("asks about something the client only wonders about", () => {
  expect(placed("We need a logo. Would stickers be possible?", "branding")).toEqual(expect.arrayContaining(["confirmed: Logo", "ask: Stickers, maybe"]));
  expect(placed("Is a blog possible?")).toEqual(["ask: Blog, maybe"]);
  expect(placed("Is it possible?")).toEqual([]);
});
