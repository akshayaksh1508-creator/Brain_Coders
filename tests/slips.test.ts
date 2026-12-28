import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";

const board = (text: string) => viewBoard(newBoard(text));
const checklist = (text: string) => board(text).checklist.map((view) => view.title);
const open = (text: string) => board(text).columns.ask.filter((view) => view.quotes.length).map((view) => view.title);

describe("“leave the prices page”", () => {
  it.each(["Actually leave the prices page", "Leave the prices page.", "ok leave the prices page for now", "Sorry, leave the prices page please."])("%s takes it off the checklist", (said) => {
    const text = `We need a brands page and a prices page. ${said}`;
    expect(checklist(text)).toEqual(["Brands page"]);
    expect(open(text).join()).toMatch(/prices/i);
  });
  it("works across a chat export", () => {
    const text = "[28/12/26, 10:02 am] Farhan: brands page, prices page\n[28/12/26, 10:05 am] Farhan: actually leave the prices page";
    expect(checklist(text)).toEqual(["Brands page"]);
  });
  it("keeps the page when the client wants it left as it is", () => {
    for (const said of ["Leave the prices page as it is.", "Leave the prices page alone.", "Leave the prices page to me.", "Leave the prices page in."]) expect(checklist(`We need a prices page. ${said}`), said).toContain("Prices page");
  });
});

describe("work that waits on a condition", () => {
  it.each([
    "Don't build the members area until we approve the design.",
    "Please don't start on the members area before we approve the design.",
    "Hold off on the members area until March.",
    "do not add the members area unless the board agrees",
  ])("%s", (said) => {
    for (const text of [`We need a members area. ${said} We need a news page.`.replace("agrees We", "agrees. We"), `${said}\nWe need a news page.`]) {
      expect(checklist(text), text).toEqual(["News page"]);
      const card = board(text).columns.ask.find((view) => /members area/i.test(view.title));
      expect(card?.label, text).toBe("unclear");
      for (const quote of card!.quotes) expect(text).toContain(quote);
      expect(board(text).columns.excluded, text).toHaveLength(0);
    }
  });
  it("still holds when the request comes after the condition", () => {
    expect(checklist("Don't build the members area until we approve the design. We need a members area.")).toEqual([]);
  });
  it("leaves a plain refusal and a deadline alone", () => {
    expect(board("Don't add a blog.").columns.excluded.map((view) => view.title)).toEqual(["Blog"]);
    expect(checklist("We need a gallery before Diwali.").join()).toMatch(/gallery/i);
  });
});

describe("code in a message", () => {
  it("never becomes a card, and is still listed as not used", () => {
    const text = "<script>window.hacked=1</script> We might need a forum. We need a FAQ page.";
    expect(checklist(text)).toEqual(["FAQ page"]);
    expect(open(text)).toEqual(["Forum, maybe"]);
    expect(board(text).sentences.some((row) => row.unused.length && row.text.includes("window.hacked"))).toBe(true);
  });
  it("reads the words between tags and quotes them as typed", () => {
    const text = "We need a <b>gallery</b> page.<br>We need a contact form. <img src=x onerror=\"alert(1)\">";
    expect(checklist(text)).toEqual(["Gallery page", "Contact form"]);
    for (const quote of board(text).cards.flatMap((view) => view.quotes)) expect(text).toContain(quote);
  });
  it("leaves signs that aren't code alone", () => {
    expect(checklist("We need a gallery with <50 photos.").join()).toMatch(/gallery/i);
    expect(checklist("We need a gallery <3").join()).toMatch(/gallery/i);
  });
});
