import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Action, type Board } from "../lib/board";
import { copyLine, copyText } from "../lib/copy";
import { MESSAGES } from "./messages";

const run = (message: string, ...actions: ((board: Board) => Action)[]) => actions.reduce((board, action) => boardReducer(board, action(board)) as Board, newBoard(message));
const id = (board: Board, find: RegExp) => {
  const card = [...board.review.cards, ...board.added].find((entry) => find.test(entry.title));
  if (!card) throw new Error(`No card ${find}`);
  return card.id;
};
const edit = (find: RegExp, text: string) => (board: Board): Action => ({ type: "edit", id: id(board, find), text });
const on = (type: "ask" | "keepIdea" | "undoEdit" | "remove", find: RegExp) => (board: Board): Action => ({ type, id: id(board, find) });
const checklist = (board: Board) => copyText("checklist", viewBoard(board));
const lineFor = (board: Board, find: RegExp) => copyText("brief", viewBoard(board)).split("\n").filter((line) => find.test(line));

describe("a flagged edit", () => {
  const flagged = run(MESSAGES.kiln, edit(/deposits/i, "Take deposits online"));

  it("stays off the checklist and copies with its warning", () => {
    expect(checklist(flagged)).toBe("[Confirmed] Class timetable page\n[Confirmed] Gallery page");
    expect(lineFor(flagged, /deposits online/)).toEqual(["[Needs review] Take deposits online. Kiln hasn’t agreed to this. Kiln wrote “We might take deposits later.”"]);
  });

  it("goes back with Undo", () => {
    expect(copyText("everything", viewBoard(boardReducer(flagged, on("undoEdit", /deposits/i)(flagged)) as Board))).toBe(copyText("everything", viewBoard(newBoard(MESSAGES.kiln))));
  });

  it("becomes one question with Ask the client", () => {
    const asked = boardReducer(flagged, on("ask", /deposits/i)(flagged)) as Board;
    expect(lineFor(asked, /deposits/i)).toEqual(["[Unclear] Deposits, maybe later. Kiln wrote “We might take deposits later.”"]);
    expect(viewBoard(asked).questions.filter((view) => /deposits/.test(view.question ?? ""))).toHaveLength(1);
    expect(asked.notice?.text).toContain("Nothing was sent");
  });

  it("becomes our idea, never the client’s request", () => {
    const kept = boardReducer(flagged, on("keepIdea", /deposits/i)(flagged)) as Board;
    expect(lineFor(kept, /deposits/i)).toEqual(["[Proposed by us] Take deposits online. Our idea. Kiln wrote “We might take deposits later.”"]);
    expect(checklist(kept)).not.toMatch(/deposit/i);
  });

  it("does not lose agreed work when an addition is kept as an idea", () => {
    const kept = run(MESSAGES.kiln, edit(/gallery/i, "Gallery page with online shop"), on("keepIdea", /gallery/i));
    expect(checklist(kept)).toContain("[Confirmed] Gallery page");
    expect(checklist(kept)).not.toMatch(/shop/i);
    expect(lineFor(kept, /shop/)).toHaveLength(1);
  });

  it("is dropped from the checklist while it is unresolved", () => {
    expect(checklist(run(MESSAGES.kiln, edit(/gallery/i, "Gallery page with online shop")))).toBe("[Confirmed] Class timetable page");
  });

  it("stays flagged after a second, smaller edit", () => {
    expect(lineFor(run(MESSAGES.kiln, edit(/deposits/i, "Take deposits online"), edit(/deposits/i, "Take deposits online!")), /deposits/i)[0]).toMatch(/^\[Needs review]/);
  });
});

describe("sentences and copy", () => {
  it("keeps project context out of the checklist", () => {
    const board = run(MESSAGES.kiln, (current) => ({ type: "addContext", clauseId: Object.keys(current.review.unused)[0] }));
    const view = viewBoard(board);
    expect(view.waiting).toBe(0);
    expect(copyText("brief", view)).toContain("[Project context] Kiln is a new pottery studio. Kiln wrote “We’re opening Kiln, a pottery studio.”");
    expect(checklist(board)).toBe(checklist(newBoard(MESSAGES.kiln)));
  });

  it("lists a removed card’s sentence so it can come back", () => {
    const board = run(MESSAGES.kiln, on("remove", /photos/i));
    const entry = viewBoard(board).sentences.find((view) => /photos/.test(view.text));
    expect(entry?.removed).toHaveLength(1);
    expect(viewBoard(board).waiting).toBe(2);
    expect(viewBoard(boardReducer(board, { type: "restore", ids: entry!.removed.map((card) => card.id) }) as Board).cards).toHaveLength(8);
  });

  it("moves an agreed card to Ask and back", () => {
    const asked = run(MESSAGES.kiln, (board) => ({ type: "move", id: id(board, /gallery/i), to: "ask" }));
    expect(checklist(asked)).toBe("[Confirmed] Class timetable page");
    expect(checklist(boardReducer(asked, { type: "undoLast" }) as Board)).toContain("Gallery page");
    expect(checklist(boardReducer(asked, { type: "move", id: id(asked, /gallery/i), to: "confirmed" }) as Board)).toContain("Gallery page");
  });

  it("changes nothing on a blocked move", () => {
    const start = newBoard(MESSAGES.kiln);
    const blocked = boardReducer(start, { type: "move", id: id(start, /deposits/i), to: "confirmed" }) as Board;
    expect(blocked.blocked?.reason).toContain("“might”");
    expect(copyText("everything", viewBoard(blocked))).toBe(copyText("everything", viewBoard(start)));
  });

  it("writes the questions as a friendly message", () => {
    expect(copyText("questions", viewBoard(newBoard(MESSAGES.kiln)))).toBe(
      "Hi Kiln team, a few quick questions so I can quote the site properly:\n1. If you do take deposits, should people pay them on the site?\n2. What date do you need the site live by?\n3. What budget do you have in mind?\n4. Should people book classes on the site?\nThanks!",
    );
  });

  it("asks at most seven questions and keeps the rest visible", () => {
    const view = viewBoard(newBoard("We need a shop, classes, a menu and a contact form. Maybe a blog. Maybe a forum. Maybe a chatbot. Maybe a newsletter. Maybe gift cards. It should look modern."));
    expect(view.questions).toHaveLength(7);
    expect(view.columns.ask.length).toBeGreaterThan(7);
  });

  it("keeps a single line clear when it is forwarded alone", () => {
    const view = viewBoard(newBoard(MESSAGES.signIn));
    const line = view.cards.map((card) => copyLine(card, view)).find((text) => /login/i.test(text));
    expect(line).toBe("[Confirmed exclusion] No login for customers. The client wrote “No login needed for customers”");
  });

  it("uses the edited card title in move notices, remove notices, and generated questions", () => {
    const edited = run(MESSAGES.kiln, (board) => ({ type: "edit", id: id(board, /timetable/i), text: "Class timetable & schedule" }));
    const moved = boardReducer(edited, { type: "move", id: id(edited, /timetable/i), to: "ask" }) as Board;
    expect(moved.notice?.text).toContain("Class timetable & schedule");
    expect(moved.notice?.text).not.toContain("Class timetable page");
    const movedCard = viewBoard(moved).cards.find((view) => view.card.id === id(edited, /timetable/i));
    expect(movedCard?.question).toContain("class timetable & schedule");

    const removed = boardReducer(edited, { type: "remove", id: id(edited, /timetable/i) }) as Board;
    expect(removed.notice?.text).toContain("Class timetable & schedule");
    expect(removed.notice?.text).not.toContain("Class timetable page");
  });

  it("copes with empty and unusual input", () => {
    for (const message of ["", "   \n ", "👍", "???", "ok", "a".repeat(4000), "We need a menu.\r\nNo blog.\r\n", "(((We need a menu"]) expect(() => copyText("everything", viewBoard(newBoard(message)))).not.toThrow();
  });
});
