import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Board } from "../lib/board";
import { copyText } from "../lib/copy";
import { matchReplies, parseReplySegments } from "../lib/replies";
import { MESSAGES } from "./messages";

describe("parseReplySegments", () => {
  it("parses numbered lines and Q-prefixed answers", () => {
    const segments = parseReplySegments("Hi!\n1. Yes, take £20 deposits on the site.\nQ2: 15 March 2027\n3) Around £2,000\nThanks!");
    expect(segments).toEqual([
      { number: 1, text: "Yes, take £20 deposits on the site." },
      { number: 2, text: "15 March 2027" },
      { number: 3, text: "Around £2,000" },
    ]);
  });

  it("parses unnumbered multi-line and single-paragraph replies", () => {
    expect(parseReplySegments("Around £2,000.\nNo online booking.")).toEqual([
      { number: null, text: "Around £2,000." },
      { number: null, text: "No online booking." },
    ]);
    expect(parseReplySegments("Around £2,000. Live by 15 March 2027.")).toEqual([
      { number: null, text: "Around £2,000." },
      { number: null, text: "Live by 15 March 2027." },
    ]);
  });
});

describe("matchReplies & applyReplies", () => {
  it("matches numbered replies to their question numbers and applies them", () => {
    const start = newBoard(MESSAGES.kiln);
    const view = viewBoard(start);
    const reply = [
      "1. Yes, take a £20 deposit on the site.",
      "2. 15 March 2027",
      "3. Around £2,000",
      "4. No, people can email us to book.",
    ].join("\n");

    const plan = matchReplies(reply, view);
    expect(plan.unmatched).toEqual([]);
    expect(plan.matches).toHaveLength(4);
    expect(plan.matches.map((m) => m.matchedBy)).toEqual(["number", "number", "number", "number"]);
    expect(plan.matches[0]).toMatchObject({ questionNumber: 1, column: "confirmed", reading: "confirmed" });
    expect(plan.matches[1]).toMatchObject({ questionNumber: 2, column: "confirmed", title: "Live by 15 March 2027" });
    expect(plan.matches[2]).toMatchObject({ questionNumber: 3, column: "confirmed", title: "Budget: around £2,000" });
    expect(plan.matches[3]).toMatchObject({ questionNumber: 4, column: "excluded", reading: "exclusion" });

    const next = boardReducer(start, {
      type: "applyReplies",
      updates: plan.matches.map((m) => ({
        cardId: m.cardId,
        title: m.title,
        quote: m.segment.text,
        column: m.column,
        reading: m.reading,
        note: m.note,
      })),
    }) as Board;

    const updated = viewBoard(next);
    expect(updated.columns.ask).toHaveLength(0);
    expect(copyText("checklist", updated)).toContain("Take a £20 deposit on the site");
    expect(copyText("brief", updated)).toContain("Kiln wrote “Around £2,000”");
    expect(viewBoard(boardReducer(next, { type: "undoLast" }) as Board).columns.ask).toHaveLength(4);
  });

  it("matches unnumbered replies pasted out of order by topic and keywords", () => {
    const view = viewBoard(newBoard(MESSAGES.kiln));
    const unnumbered = [
      "Our budget is around £2,000.",
      "No online class booking, people can call us.",
      "We need it live by 15 March 2027.",
      "Yes, take deposits on the site.",
    ].join("\n");

    const plan = matchReplies(unnumbered, view);
    expect(plan.unmatched).toEqual([]);
    expect(plan.matches).toHaveLength(4);
    expect(plan.matches.find((m) => m.questionNumber === 1)?.segment.text).toContain("deposits");
    expect(plan.matches.find((m) => m.questionNumber === 2)?.segment.text).toContain("15 March 2027");
    expect(plan.matches.find((m) => m.questionNumber === 3)?.segment.text).toContain("£2,000");
    expect(plan.matches.find((m) => m.questionNumber === 4)?.segment.text).toContain("class booking");
  });

  it("keeps undecided replies in Ask with a note", () => {
    const view = viewBoard(newBoard(MESSAGES.kiln));
    const plan = matchReplies("3. Still not sure about the budget", view);
    expect(plan.matches).toHaveLength(1);
    expect(plan.matches[0]).toMatchObject({
      questionNumber: 3,
      column: "ask",
      reading: "unclear",
      note: "Client replied: “Still not sure about the budget”",
    });
  });

  it.each(["Looks good", "Sounds good", "ok", "agreed", "Sure"])("keeps vague reply %j open instead of confirming", (reply) => {
    const view = viewBoard(newBoard(MESSAGES.kiln));
    const plan = matchReplies(`1. ${reply}`, view);
    expect(plan.matches[0]).toMatchObject({ questionNumber: 1, column: "ask", reading: "unclear" });
  });
});
