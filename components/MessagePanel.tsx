"use client";

import { useEffect, useRef, useState, type Dispatch } from "react";
import type { AiState } from "@/lib/ai";
import type { Action, BoardView, CardView, SentenceView } from "@/lib/board";
import { trace, type Piece } from "@/lib/trace";
import type { Column, Span, UnusedReason } from "@/lib/types";
import type { SourceLink } from "./MessageThreads";

const WHY: Record<UnusedReason, string> = {
  background: "Not used yet. It’s background, not a task.",
  courtesy: "A greeting or sign-off. Nothing to sort.",
  question: "Not used yet. It’s a question for you to answer.",
  unread: "Not used yet. We couldn’t tell what this asks for, so check it yourself.",
  partly: "Only part of this is on a card. Check the rest yourself.",
};

const names = (board: BoardView): Record<Column, string> => ({ confirmed: "Confirmed", provides: board.voice.provides, ask: board.voice.ask, excluded: "Not included" });

const cardName = (card: CardView) =>
  card.title + (card.finding ? " (needs review)" : card.label === "proposed" ? " (your idea)" : card.asked ? ` (asked in question ${card.number})` : "");

/** Something AI noticed, waiting for the user to accept or dismiss. */
export interface Suggestion {
  id: string;
  quote: string;
  why: string;
  question: string;
  /** The settled card it doubts. Empty when it is a sentence the rules left unused. */
  settled?: string;
  accept: Action;
}

interface Props {
  board: BoardView;
  message: string;
  marks: Span[];
  /** The exact tentative word in what is marked, drawn with a thin ink line. */
  cue: Span | null;
  dispatch: Dispatch<Action>;
  onPick: (view: SentenceView) => void;
  picked: string | null;
  active: number | undefined;
  preview: (link: SourceLink | null) => void;
  pin: (link: SourceLink) => void;
  ai: AiState["state"];
  retryAt?: number;
  onRetryAi?: () => void;
  hints: Suggestion[];
}

/** The words of one piece, with the part under the cue wrapped. Keyed by position, so a new pick draws the line again. */
function withCue(text: string, at: number, cue: Span | null) {
  if (!cue || cue.end <= at || cue.start >= at + text.length) return text;
  const [from, to] = [Math.max(cue.start, at) - at, Math.min(cue.end, at + text.length) - at];
  return [text.slice(0, from), <span key={`cue-${cue.start}-${cue.end}`} className="cue">{text.slice(from, to)}</span>, text.slice(to)];
}

/** The untouched message. Underlines show where each part went and the picked words are marked. */
function Original({ board, message, marks, cue, active, preview, pin }: Omit<Props, "onPick" | "picked" | "dispatch" | "ai" | "hints">) {
  const place: Record<NonNullable<Piece["went"]>, string> = { ...names(board), unused: "Not used yet" };
  let at = 0;
  return (
    <blockquote className="bubble">
      {trace(message, board, marks).map((piece, index) => {
        const start = at;
        at += piece.text.length;
        const words = withCue(piece.text, start, cue);
        // The cue always sits inside a mark, so plain text stays plain text as before.
        if (!piece.went) return piece.marked ? <mark key={index}>{words}</mark> : piece.text;
        const Words = piece.marked ? "mark" : "span";
        const view = board.sentences.find((entry) => entry.sentence.id === piece.sentenceId);
        // A single sentence can contain both "staff must sign in" and "no login for visitors".
        const end = at;
        const cards = view?.cards.filter(({ card }) => card.evidence.some(span => span.start < end && span.end > start)) ?? [];
        const className = `went-${piece.went}`;
        if (!cards.length) return <Words key={index} className={className} title={place[piece.went]}>{words}</Words>;
        const link = { start, ids: cards.map(({ card }) => card.id) };
        return (
          <Words key={index} className={className} data-source={start} data-active={active === start || undefined}
            role="button" tabIndex={0} aria-label={`${piece.text} Show ${cards.map(cardName).join(", ")}`}
            onPointerEnter={event => { if (event.pointerType !== "touch") preview(link); }}
            onPointerLeave={() => preview(null)}
            onFocus={event => { if (event.currentTarget.matches(":focus-visible")) preview(link); }}
            onBlur={() => preview(null)}
            onClick={() => pin(link)}
            onKeyDown={event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!event.repeat) pin(link);
              }
            }}
          >{words}</Words>
        );
      })}
    </blockquote>
  );
}

function RetryReview({ retryAt, retry }: { retryAt?: number; retry: () => void }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil(((retryAt ?? 0) - Date.now()) / 1000)));
  useEffect(() => {
    if (!retryAt) return;
    const timer = setInterval(() => {
      const seconds = Math.ceil((retryAt - Date.now()) / 1000);
      setRemaining(Math.max(0, seconds));
      if (seconds <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);
  return <button type="button" className="button soft small" disabled={remaining > 0} onClick={retry}>
    {remaining > 0 ? "Retry AI in " + remaining + "s" : "Retry AI review"}
  </button>;
}

/** One suggestion at a time, beside the client's words. Accepting one opens a question. It never settles anything. */
function AiReview({ hints, dispatch }: { hints: Suggestion[]; dispatch: Dispatch<Action> }) {
  const [hint] = hints;
  const title = useRef<HTMLParagraphElement>(null);
  const answered = useRef(false);
  // The buttons that were pressed belong to the last suggestion, so the keyboard moves on to the next one.
  useEffect(() => {
    if (answered.current) title.current?.focus({ preventScroll: true });
  }, [hint.id]);
  const answer = (action: Action) => () => {
    answered.current = true;
    dispatch(action);
  };
  return (
    <section key={hint.id} className="ai-hint" aria-label="AI suggestion">
      <p className="ai-title" ref={title} tabIndex={-1}>{hint.settled ? "AI would check this first" : "AI noticed this"}{" "}{hints.length > 1 && <span className="ai-left">{hints.length - 1} more after this</span>}</p>
      <blockquote className="quote">“{hint.quote}”</blockquote>
      <p>{hint.settled && `“${hint.settled}” is settled on the board. `}{hint.why}</p>
      <p className="ai-question">{hint.question}</p>
      <div className="row">
        <button type="button" className="button soft small" onClick={answer(hint.accept)}>{hint.settled ? "Ask this" : "Add to questions"}</button>
        <button type="button" className="button ghost small" onClick={answer({ type: "dismissAi", id: hint.id })}>{hint.settled ? "It’s fine as it is" : "Dismiss"}</button>
      </div>
    </section>
  );
}

export function MessageList({ board, message, marks, cue, dispatch, onPick, picked, active, preview, pin, ai, hints, retryAt, onRetryAi }: Props) {
  const place = names(board);
  const sorted = board.sentences.filter((view) => view.cards.length > 0);
  const polite = board.sentences.flatMap((view) => view.unused.filter((entry) => entry.reason === "courtesy"));
  const add = (clauseId: string) => () => dispatch({ type: "addContext", clauseId });

  return (
    <>
      <Original board={board} message={message} marks={marks} cue={cue} active={active} preview={preview} pin={pin} />
      {ai !== "off" && (
        <p className="ai-status" role="status">
          {ai === "reading" && "AI is reading a copy with contact details hidden…"}
          {ai === "limited" && "AI is at its request limit. Your board still works."}
          {ai === "failed" && "AI didn’t answer this time. The board uses our own rules, as usual."}
          {ai === "done" && (hints.length ? `AI has ${hints.length} ${hints.length === 1 ? "suggestion" : "suggestions"}. Nothing is added unless you accept it.` : "AI read this too. The board already covers everything it noticed.")}
        </p>
      )}
      {onRetryAi && (ai === "failed" || ai === "limited") && <RetryReview retry={onRetryAi} retryAt={retryAt} />}
      {hints.length > 0 && <AiReview hints={hints} dispatch={dispatch} />}
      {board.sentences.map((view) => (
        <div key={view.sentence.id} className="loose">
          {view.context.map((entry) => (
            <section key={entry.clause.id} className="context-card" aria-label="Project context">
              <p className="context-title">Project context</p>
              <p className="context-line">{entry.line}</p>
              {entry.line !== entry.text && <p className="quote">“{entry.text}”</p>}
              <p className="went">
                Background only. Not a task, not on the checklist.{" "}
                <button type="button" className="link" onClick={() => dispatch({ type: "removeContext", clauseId: entry.clause.id })}>Take out</button>
              </p>
            </section>
          ))}
          {view.unused.filter((entry) => entry.reason !== "courtesy").map((entry) => (
            <div key={entry.clause.id} className="unused">
              <p>“{entry.text}”</p>
              <p className="why">{WHY[entry.reason]}</p>
              <div className="row">
                <button type="button" className="button soft small" onClick={add(entry.clause.id)}>Add as context</button>
                {entry.reason !== "question" && <button type="button" className="button ghost small" onClick={() => dispatch({ type: "askAbout", clauseId: entry.clause.id })}>Ask about it</button>}
              </div>
            </div>
          ))}
          {view.removed.length > 0 && (
            <div className="unused">
              <p>“{view.text}”</p>
              <p className="why">You took this off the board: {view.removed.map((card) => card.title).join(", ")}.</p>
              <button type="button" className="button soft small" onClick={() => dispatch({ type: "restore", ids: view.removed.map((card) => card.id) })}>Put it back</button>
            </div>
          )}
        </div>
      ))}
      {sorted.length + polite.length > 0 && (
        <details className="places">
          <summary>
            Where each sentence went<span className="count-pill">{sorted.length + polite.length}</span>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
          </summary>
          <ul>
            {sorted.map((view) => (
              <li key={view.sentence.id}>
                <button type="button" className={`place${picked === view.sentence.id ? " place-picked" : ""}`} onClick={() => onPick(view)} title="Show the cards from this sentence">
                  <span>“{view.text}”</span>
                  {(Object.keys(place) as Column[]).map((column) => {
                    const cards = view.cards.filter((card) => card.column === column);
                    return cards.length > 0 && <span key={column} className="went"><i className={`dot dot-${column}`} />{place[column]}: {cards.map(cardName).join(", ")}</span>;
                  })}
                </button>
              </li>
            ))}
            {polite.map((entry) => (
              <li key={entry.clause.id} className="place">
                <span>“{entry.text}”</span>
                <span className="went">{WHY.courtesy}</span>
                <button type="button" className="link" onClick={add(entry.clause.id)}>Add as context</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
