import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Action, type Board } from "../lib/board";
import { SAMPLES } from "../lib/samples";
import { trace } from "../lib/trace";
import { MESSAGES } from "./messages";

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
