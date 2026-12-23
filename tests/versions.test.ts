import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Board } from "../lib/board";
import { MESSAGES } from "./messages";

describe("version sign-off and lock", () => {
  it("flags edited, moved, or removed cards after a version is locked", () => {
    const start = newBoard(MESSAGES.kiln);
    const locked = boardReducer(start, { type: "lockVersion", at: "2026-12-23T16:00:00Z" }) as Board;
    expect(locked.signedOff?.version).toBe(1);
    expect(viewBoard(locked).changedSinceSignOff).toEqual([]);

    const gallery = viewBoard(locked).cards.find((c) => /gallery/i.test(c.title))!;
    const edited = boardReducer(locked, { type: "edit", id: gallery.card.id, text: "Gallery page with filters" }) as Board;
    expect(viewBoard(edited).changedSinceSignOff).toContain(gallery.card.id);

    const relocked = boardReducer(edited, { type: "lockVersion", at: "2026-12-23T16:05:00Z" }) as Board;
    expect(relocked.signedOff?.version).toBe(2);
    expect(relocked.versions).toHaveLength(2);
    expect(viewBoard(relocked).changedSinceSignOff).toEqual([]);
  });
});
