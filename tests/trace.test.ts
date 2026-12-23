import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Action, type Board } from "../lib/board";
import { SAMPLES } from "../lib/samples";
import { hedgeAt, hedgeIn } from "../lib/signals";
import { hedgeSpan, trace } from "../lib/trace";
import type { Card, Span } from "../lib/types";
import { MESSAGES } from "./messages";

const word = (message: string, span: Span | null) => span && message.slice(span.start, span.end);
const at = (message: string, text: string, from = 0): Span => {
  const start = message.indexOf(text, from);
  return { start, end: start + text.length };
};
const card = (evidence: Span[], hedge?: string): Card => ({ id: "c", topic: "feature", home: "ask", reading: "unclear", title: "Test", evidence, hedge, rank: 1, deliverable: false });

describe("the line under the tentative word", () => {
  it("finds the same word hedgeIn does, at its real place", () => {
    for (const message of [...Object.values(MESSAGES), ...SAMPLES.map((sample) => sample.text)]) {
      const found = hedgeAt(message);
      expect(found?.word ?? null).toBe(hedgeIn(message));
      if (found) expect(message.slice(found.start, found.end)).toBe(found.word);
    }
  });

  it("sits under “might” in the deposits card, inside its own evidence", () => {
    const view = viewBoard(newBoard(MESSAGES.kiln));
    const deposits = view.cards.find((entry) => entry.card.hedge === "might")!;
    const cue = hedgeSpan(MESSAGES.kiln, [deposits.card]);
    expect(word(MESSAGES.kiln, cue)).toBe("might");
    expect(deposits.card.evidence.some((span) => span.start <= cue!.start && span.end >= cue!.end)).toBe(true);
  });

  it("follows the selected evidence when the same word appears twice", () => {
    const message = "We might add a shop. We might take deposits later.";
    const second = at(message, "We might take deposits later.");
    const cue = hedgeSpan(message, [card([second], "might")]);
    expect(cue).toEqual({ start: second.start + 3, end: second.start + 8 });
    expect(hedgeSpan(message, [card([at(message, "We might add a shop.")], "might")])).toEqual({ start: 3, end: 8 });
  });

  it("stays inside a picked sentence", () => {
    const message = "We might add a shop. We might take deposits later.";
    const [first, second] = [at(message, "We might add a shop."), at(message, "We might take deposits later.")];
    expect(hedgeSpan(message, [card([first, second], "might")], second)).toEqual({ start: second.start + 3, end: second.start + 8 });
  });

  it("draws nothing without a certain match", () => {
    const message = "Budget is around 40k. We need a gallery.";
    expect(hedgeSpan(message, [card([at(message, "Budget is around 40k.")], "around")])).toBeNull();
    expect(hedgeSpan(message, [card([at(message, "We need a gallery.")])])).toBeNull();
    expect(hedgeSpan(message, [card([], "might")])).toBeNull();
  });

  it("never changes a character when the line is drawn", () => {
    const view = viewBoard(newBoard(MESSAGES.kiln));
    for (const entry of view.cards) {
      const cue = hedgeSpan(MESSAGES.kiln, [entry.card]);
      expect(trace(MESSAGES.kiln, view, entry.card.evidence).map((piece) => piece.text).join("")).toBe(MESSAGES.kiln);
      if (cue) expect(entry.card.hedge).toBe(word(MESSAGES.kiln, cue));
    }
  });
});

const run = (board: Board, ...actions: Action[]) => actions.reduce((state, action) => boardReducer(state, action) as Board, board);
const pieces = (board: Board) => trace(board.review.message, viewBoard(board), []);
const went = (board: Board, words: string) => pieces(board).find((piece) => piece.text.includes(words))?.went;

describe("underlines in the original message", () => {
  it.each([...Object.values(MESSAGES), ...SAMPLES.map((sample) => sample.text)])("never change a character: %#", (message) => {
    const board = newBoard(message);
    const view = viewBoard(board);
    for (const card of view.cards) expect(trace(message, view, card.card.evidence).map((piece) => piece.text).join("")).toBe(message);
  });

  it("match the column each part went to", () => {
    const board = newBoard(MESSAGES.kiln);
    expect(went(board, "opening Kiln")).toBe("unused");
    expect(went(board, "class timetable")).toBe("confirmed");
    expect(went(board, "might take")).toBe("ask");
    expect(went(board, "No online payments")).toBe("excluded");
    expect(went(board, "send photos")).toBe("provides");
  });

  it("follow a card that moves or comes off the board", () => {
    const board = newBoard(MESSAGES.kiln);
    const photos = viewBoard(board).columns.provides[0].card.id;
    expect(went(run(board, { type: "move", id: photos, to: "ask" }), "send photos")).toBe("ask");
    expect(went(run(board, { type: "remove", id: photos }), "send photos")).toBe("unused");
  });
});

describe("card tags", () => {
  const tags = (message: string) => Object.fromEntries(viewBoard(newBoard(message)).cards.map((view) => [view.title, view.tag?.text ?? null]));
  it("say only what the column doesn’t", () => {
    expect(tags(MESSAGES.kiln)).toMatchObject({ "Gallery page": null, "Online payments at launch": null, "The photos": "Kiln’s job", "Launch date": "Unclear", Budget: "Missing" });
  });
  it("mark a budget and a date as limits, not work", () => {
    expect(tags(MESSAGES.florist)).toMatchObject({ "Budget: £2,500": "Limit, not a task", "Launch before 14 February": "Date, not a task" });
  });
});
