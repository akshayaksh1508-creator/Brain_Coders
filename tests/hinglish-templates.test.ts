import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { matchReplies } from "../lib/replies";
import { hedgeIn, isNegative } from "../lib/signals";
import { templateMissingCards } from "../lib/templates";

describe("Hinglish signals & replies", () => {
  it("recognizes Hinglish hedges and negatives", () => {
    expect(hedgeIn("Shayad blog baad mein chahiye")).toBeTruthy();
    expect(hedgeIn("Abhi pata nahi hai")).toBeTruthy();
    expect(isNegative("Blog nahi chahiye")).toBe(true);
    expect(isNegative("Pata nahi")).toBe(false);
  });

  it("interprets Hinglish replies including vague approval guard", () => {
    const view = viewBoard(newBoard("We need a menu page. Maybe online booking."));
    expect(matchReplies("1. nahi chahiye", view).matches[0]).toMatchObject({ column: "excluded", reading: "exclusion" });
    expect(matchReplies("1. theek hai", view).matches[0]).toMatchObject({ column: "ask", reading: "unclear" });
    expect(matchReplies("1. haan", view).matches[0]).toMatchObject({ column: "confirmed", reading: "confirmed" });
  });
});

describe("project templates", () => {
  it("adds missing branding questions for branding projects", () => {
    const cards = templateMissingCards("We need a logo for our cafe.", "branding");
    expect(cards.map((c) => c.title)).toContain("Logo formats & variants");
    expect(cards.map((c) => c.title)).toContain("Colour & font guidelines");
    const board = viewBoard(newBoard("We need a logo for our cafe.", "branding"));
    expect(board.columns.ask.some((v) => /Logo formats/i.test(v.title))).toBe(true);
  });

  it("adds missing video questions and skips items already mentioned", () => {
    const cards = templateMissingCards("Need a 60 second YouTube video with captions.", "video");
    const titles = cards.map((c) => c.title);
    expect(titles).not.toContain("Video length & runtime");
    expect(titles).not.toContain("Platforms & aspect ratio");
    expect(titles).not.toContain("Captions & subtitles");
    expect(titles).toContain("Footage, script & voiceover");
  });
});
