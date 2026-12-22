"use client";

import type { Dispatch } from "react";
import type { Action, BoardView, CardView, SentenceView } from "@/lib/board";
import type { Column, Span, UnusedReason } from "@/lib/types";

const WHY: Record<UnusedReason, string> = {
  background: "Not used yet. It’s background, not a task.",
  courtesy: "A greeting or sign-off. Nothing to sort.",
  question: "Not used yet. It’s a question for you to answer.",
  unread: "Not used yet. We couldn’t tell what this asks for, so check it yourself.",
};

function places(view: SentenceView, board: BoardView): string {
  const names: Record<Column, string> = { confirmed: "Confirmed", provides: board.voice.provides, ask: board.voice.ask, excluded: "Not included" };
  const title = (card: CardView) =>
    card.title + (card.finding ? " (needs review)" : card.label === "proposed" ? " (your idea)" : card.asked ? ` (asked in question ${card.number})` : "");
  return (Object.keys(names) as Column[])
    .map((column) => ({ column, cards: view.cards.filter((card) => card.column === column) }))
    .filter(({ cards }) => cards.length)
    .map(({ column, cards }) => `${cards.length > 1 ? "Cards" : "Card"} in ${names[column]}: ${cards.map(title).join(", ")}`)
    .join(". ");
}

/** The untouched message with the words behind the selected card marked in place. */
export function Original({ message, marks }: { message: string; marks: Span[] }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const span of [...marks].sort((a, b) => a.start - b.start)) {
    if (span.start < at) continue;
    parts.push(message.slice(at, span.start), <mark key={span.start}>{message.slice(span.start, span.end)}</mark>);
    at = span.end;
  }
  parts.push(message.slice(at));
  return <blockquote className="bubble">{parts}</blockquote>;
}

interface Props {
  board: BoardView;
  message: string;
  marks: Span[];
  dispatch: Dispatch<Action>;
  onPick: (view: SentenceView) => void;
  picked: string | null;
}

export function MessageList({ board, message, marks, dispatch, onPick, picked }: Props) {
  return (
    <>
      <Original message={message} marks={marks} />
      <h3 className="list-title">Where each sentence went</h3>
      <ul className="sentences">
        {board.sentences.map((view) => {
          const { sentence } = view;
          const whole = view.unused.length === sentence.clauses.length;
          const gone = view.removed.length > 0;
          const quiet = whole && view.unused.every((entry) => entry.reason === "courtesy");
          const waiting = (view.unused.length > 0 && !quiet) || (gone && !view.cards.length);
          return (
            <li key={sentence.id} className={`sentence${waiting ? " sentence-waiting" : ""}${view.context.length ? " sentence-context" : ""}${picked === sentence.id ? " sentence-picked" : ""}`}>
              {view.context.length > 0 && <p className="context-title">Project context</p>}
              {view.context.map((entry) => <p key={entry.clause.id} className="context-line">{entry.line}</p>)}
              {view.cards.length ? (
                <button type="button" className="sentence-text" onClick={() => onPick(view)} title="Show the cards from this sentence">“{view.text}”</button>
              ) : (
                <p className={view.context.length ? "quote" : "sentence-text"}>“{view.text}”</p>
              )}
              {view.cards.length > 0 && <p className="went">{places(view, board)}</p>}
              {view.context.map((entry) => (
                <p key={entry.clause.id} className="went">
                  Background only. Not a task, not on the checklist.{" "}
                  <button type="button" className="link" onClick={() => dispatch({ type: "removeContext", clauseId: entry.clause.id })}>Take out</button>
                </p>
              ))}
              {view.unused.map((entry) => (
                <div key={entry.clause.id} className="unused">
                  {!whole && <p className="sentence-text">“{entry.text}”</p>}
                  <p className={entry.reason === "courtesy" ? "went" : "why"}>{WHY[entry.reason]}</p>
                  <div className="row">
                    <button type="button" className="button soft small" onClick={() => dispatch({ type: "addContext", clauseId: entry.clause.id })}>Add as project context</button>
                    {(entry.reason === "unread" || entry.reason === "background") && (
                      <button type="button" className="button ghost small" onClick={() => dispatch({ type: "askAbout", clauseId: entry.clause.id })}>Ask about it</button>
                    )}
                  </div>
                </div>
              ))}
              {gone && (
                <div className="unused">
                  <p className="why">You took this off the board: {view.removed.map((card) => card.title).join(", ")}.</p>
                  <button type="button" className="button soft small" onClick={() => dispatch({ type: "restore", ids: view.removed.map((card) => card.id) })}>Put it back</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
