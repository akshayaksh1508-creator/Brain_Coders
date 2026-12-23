import { describe, expect, it } from "vitest";
import { CHOICE_GUIDES, choiceTopicFor } from "../lib/choices";
import { boardReducer, newBoard, viewBoard } from "../lib/board";
import { copyText } from "../lib/copy";
import { MESSAGES } from "./messages";

describe("client choice guides", () => {
  it("covers ordering, bookings, and sign-in with three plain-language options each", () => {
    expect(CHOICE_GUIDES.ordering.options).toHaveLength(3);
    expect(CHOICE_GUIDES.bookings.options).toHaveLength(3);
    expect(CHOICE_GUIDES.signin.options).toHaveLength(3);
  });

  it("detects topics on cards without changing the board", () => {
    const start = newBoard(MESSAGES.kiln);
    const before = copyText("everything", viewBoard(start));
    expect(choiceTopicFor({ title: "Deposits, maybe later", question: "If you do take deposits?" })).toBe("ordering");
    expect(choiceTopicFor({ title: "Class timetable page" })).toBe("bookings");
    expect(choiceTopicFor({ title: "Staff login" })).toBe("signin");
    expect(choiceTopicFor({ title: "Gallery page" })).toBeNull();
    // Viewing alone performs zero mutations
    expect(copyText("everything", viewBoard(start))).toBe(before);
  });

  it("keeps proposed choice labeled as 'Proposed by us' and off the checklist", () => {
    const start = newBoard(MESSAGES.kiln);
    const card = viewBoard(start).columns.ask[0];
    const edited = boardReducer(start, { type: "edit", id: card.card.id, text: CHOICE_GUIDES.ordering.options[1].proposedTitle });
    const kept = boardReducer(edited, { type: "keepIdea", id: card.card.id });
    const view = viewBoard(kept!);
    expect(copyText("brief", view)).toContain("[Proposed by us]");
    expect(copyText("checklist", view)).not.toContain("WhatsApp");
  });
});
