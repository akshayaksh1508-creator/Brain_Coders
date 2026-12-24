import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Action, type Board } from "../lib/board";
import { boardToMarkdown, copyText } from "../lib/copy";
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

const act = (board: Board, action: Action) => boardReducer(board, action) as Board;
const find = (board: Board, title: RegExp) => viewBoard(board).cards.find((view) => title.test(view.title))!;
/** Pastes a whole reply and accepts everything the app suggests. */
const paste = (board: Board, reply: string) =>
  act(board, { type: "applyReplies", updates: matchReplies(reply, viewBoard(board)).matches.map((match) => ({ cardId: match.cardId, quote: match.segment.text, column: match.column })) });
const answers = (reply: string, board = newBoard(MESSAGES.kiln)) =>
  Object.fromEntries(matchReplies(reply, viewBoard(board)).matches.map((match) => [match.segment.number ?? match.questionNumber, match.title]));

describe("splitting a pasted reply", () => {
  const all = { 1: "Deposits on the site", 2: "Live by 15 March 2027", 3: "Budget: £2,000", 4: "No class booking on the site" };

  it.each([
    ["one line", "1. Yes 2. 15 March 2027 3. £2,000 4. No"],
    ["dashes", "1 - Yes\n2 - 15 March 2027\n3 - £2,000\n4 - No"],
    ["our questions quoted above each answer", "> 1. If you do take deposits, should people pay them on the site?\nYes\n> 2. What date do you need the site live by?\n15 March 2027.\n> 3. What budget do you have in mind?\n£2,000\n> 4. Should people book classes on the site?\nNo"],
    ["copied from a chat", "[22/12/26, 9:14 pm] Priya: 1. Yes please\n[22/12/26, 9:14 pm] Priya: 2. 15 March 2027\n[22/12/26, 9:15 pm] Priya: 3. £2,000\n[22/12/26, 9:15 pm] Priya: 4. no"],
    ["with a greeting and a sign-off", "Hi Asha,\n\n1. Yes\n2. 15 March 2027\n3. £2,000\n4. No\n\nThanks,\nPriya"],
  ])("reads answers %s", (_, reply) => expect(answers(reply)).toEqual(all));

  it("reads a date and a budget written in one sentence", () => {
    expect(answers("We need it live by March 15 and our budget is £2,000.")).toEqual({ 2: "Live by March 15", 3: "Budget: £2,000" });
  });

  it("doesn't take a figure after the question number for the number", () => {
    expect(answers("Q3 2000 pounds")).toEqual({ 3: "Budget: 2000 pounds" });
    expect(answers("2 - 15 March")).toEqual({ 2: "Live by 15 March" });
  });

  it("never uses one bare yes to answer four questions", () => {
    const board = paste(newBoard(MESSAGES.kiln), "Yes");
    expect(viewBoard(board).questions.map((view) => view.title)).toEqual(expect.arrayContaining(["Launch date", "Budget"]));
  });
});

describe("the board after a reply", () => {
  const answered = () => paste(newBoard(MESSAGES.kiln), "1. Yes, take a £20 deposit\n2. 15 March 2027\n3. £2,000\n4. No");

  it.each([["Yes"], ["Looks good!"], ["Not sure"], ["No"]])("%s, forced into Confirmed, puts nothing on the checklist", (quote) => {
    const board = newBoard(MESSAGES.kiln);
    const date = find(board, /Launch date/).card.id;
    const forced = act(board, { type: "applyReplies", updates: [{ cardId: date, quote, column: "confirmed" }] });
    expect(copyText("checklist", viewBoard(forced))).toBe(copyText("checklist", viewBoard(board)));
    expect(find(forced, /Launch date/).column).toBe("ask");
  });

  it("keeps the client's reply next to their first message", () => {
    const deposits = find(answered(), /deposit/i);
    expect(deposits).toMatchObject({ title: "Take a £20 deposit", column: "confirmed", onChecklist: true });
    expect(deposits.quotes).toEqual(["We might take deposits later.", "Yes, take a £20 deposit"]);
  });

  it("checks a later edit against the reply as well", () => {
    const board = answered();
    const id = find(board, /deposit/i).card.id;
    expect(find(act(board, { type: "edit", id, text: "Take a £20 deposit" }), /deposit/i).onChecklist).toBe(true);
    const changed = find(act(board, { type: "edit", id, text: "Take a £50 deposit" }), /deposit/i);
    expect(changed).toMatchObject({ onChecklist: false, label: "review" });
    expect(changed.finding?.reason).toContain("50");
  });

  it("lets an answered card go back to Ask and return", () => {
    const board = answered();
    const id = find(board, /deposit/i).card.id;
    const open = act(board, { type: "move", id, to: "ask" });
    expect(find(open, /deposit/i)).toMatchObject({ column: "ask", onChecklist: false });
    expect(find(act(open, { type: "move", id, to: "confirmed" }), /deposit/i)).toMatchObject({ column: "confirmed", onChecklist: true });
  });

  it("matches a later reply to the numbers the client was sent", () => {
    const sent = act(newBoard(MESSAGES.kiln), { type: "questionsCopied" });
    const first = paste(sent, "2. 15 March 2027");
    // The board now shows three questions, but "3" is still the budget in the message the client has.
    expect(viewBoard(first).questions).toHaveLength(3);
    expect(answers("3. £2,000", first)).toEqual({ 3: "Budget: £2,000" });
    expect(answers("4. No", first)).toEqual({ 4: "No class booking on the site" });
  });

  it("keeps the first answer when one question gets two", () => {
    const board = newBoard(MESSAGES.kiln);
    const id = find(board, /Budget/).card.id;
    const twice = act(board, { type: "applyReplies", updates: [{ cardId: id, quote: "£2,000", column: "confirmed" }, { cardId: id, quote: "£3,000", column: "confirmed" }] });
    expect(find(twice, /Budget/).title).toBe("Budget: £2,000");
  });

  it("marks answers that arrive after a version was locked", () => {
    const locked = act(newBoard(MESSAGES.kiln), { type: "lockVersion", at: "2026-12-23T16:00:00Z" });
    const board = paste(locked, "3. £2,000");
    expect(viewBoard(board).changedSinceSignOff).toEqual([find(board, /Budget/).card.id]);
  });

  it("labels every line of the downloaded file, and says what was held back", () => {
    const board = answered();
    const flagged = act(board, { type: "edit", id: find(board, /Gallery/).card.id, text: "Gallery page with online ordering" });
    const file = boardToMarkdown(viewBoard(flagged));
    const listed = file.split("\n").filter((line) => line.startsWith("- "));
    expect(listed.filter((line) => !/^- (?:\[ ] )?\[(?:Confirmed|Confirmed exclusion|Unclear|Missing|Needs review|Check this|Proposed by us|Ask the client|Project context)] /.test(line))).toEqual([]);
    expect(file).toContain("[Needs review] Gallery page with online ordering");
    expect(file).toContain("£2,000");
    expect(file).toContain("15 March 2027");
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
