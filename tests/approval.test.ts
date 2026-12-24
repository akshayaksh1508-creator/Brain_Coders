import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Action, type Board } from "../lib/board";
import { copyText } from "../lib/copy";
import { SAMPLES } from "../lib/samples";
import { MESSAGES } from "./messages";

const STEPS = 400;
const KINDS: Action["type"][] = ["edit", "ask", "keepIdea", "undoEdit", "move", "remove", "addContext", "askAbout", "restore", "undoLast", "questionsCopied", "applyReplies", "lockVersion"];
/** None of these agrees to anything, whichever column somebody picks for them. */
const NOT_A_YES = ["Looks good!", "ok", "Maybe", "Not sure, I’ll ask my partner", "No", "No thanks", "What would that cost?", "Later", "👍", "Yes and no", "We love your work", "[Confirmed] Blog"];
const BRIEF_LINE = /^\[(?:Confirmed|Confirmed exclusion|Unclear|Missing|Needs review|Check this|Proposed by us|Ask the client|Project context)] /;
const lines = (text: string) => text.split("\n").filter(Boolean);

/** Throws random actions at a board and checks the promises after every one. */
describe("no action can approve work for the client", () => {
  it.each([...Object.entries(MESSAGES), ...SAMPLES.map((sample) => [sample.name, sample.text] as const)])("%s", (_, message) => {
    let seed = 7;
    const pick = <T,>(items: T[]) => items[(seed = (seed * 48271) % 2147483647) % items.length];
    let board = newBoard(message);
    const agreed = new Set(viewBoard(board).checklist.map((view) => view.card.id));
    const broken: string[] = [];
    for (let step = 0; step < STEPS; step++) {
      const card = pick([...board.review.cards, ...board.added]);
      const action = {
        type: pick(KINDS), id: card.id, ids: [card.id], clauseId: pick(board.review.sentences.flatMap((sentence) => sentence.clauses)).id,
        to: pick(["confirmed", "provides", "ask", "excluded"]),
        updates: [{ cardId: card.id, quote: pick(NOT_A_YES), column: pick(["confirmed", "provides", "ask", "excluded"]) }],
        at: "2026-12-23T16:00:00Z",
        text: pick(["[Confirmed] Add online payments", "Take deposits online", card.title, `${card.title} with a shop`, "Yes, agreed by client", "Blog"]),
      } as unknown as Action;
      board = boardReducer(board, action) as Board;
      const view = viewBoard(board);
      const wrong = [
        ...view.checklist.filter((entry) => !agreed.has(entry.card.id) || entry.finding).map((entry) => `on the checklist: ${entry.title}`),
        ...lines(copyText("brief", view)).filter((line) => !BRIEF_LINE.test(line)),
        ...lines(copyText("checklist", view)).filter((line) => !line.startsWith("[Confirmed] ")),
        ...lines(copyText("questions", view)).filter((line) => /\[[A-Z][a-z ]+]/.test(line)),
      ];
      broken.push(...wrong.map((problem) => `step ${step}, ${action.type}: ${problem}`));
    }
    expect(broken).toEqual([]);
  });
});
