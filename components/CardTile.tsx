"use client";

import { useEffect, useId, useRef, useState, type Dispatch } from "react";
import type { Action, Board, BoardView, CardView } from "@/lib/board";
import { choiceTopicFor } from "@/lib/choices";
import { copyLine } from "@/lib/copy";
import type { Column } from "@/lib/types";

export interface Draft {
  id: string;
  text: string;
  question: string;
}

export function Tag({ view }: { view: Pick<CardView, "tag"> }) {
  return view.tag && <span className={`tag tag-${view.tag.tone}`}>{view.tag.text}</span>;
}

function Quotes({ view, board, onShow }: { view: CardView; board: BoardView; onShow?: () => void }) {
  if (!view.quotes.length) return <p className="quote">{board.voice.notMentioned}</p>;
  const lead = view.finding ? `${board.voice.wrote} ` : view.label === "proposed" ? `Our idea. ${board.voice.wrote} ` : "";
  const words = <>{lead}{view.quotes.map((quote, index) => <span key={index}>{index > 0 && " and "}“{quote}”</span>)}</>;
  return onShow ? (
    <button type="button" className="quote quote-link" onClick={onShow} title="Show this in the original message">{words}</button>
  ) : (
    <p className="quote">{words}</p>
  );
}

export function EditFields({ view, board, draft, setDraft, onSave, onCancel }: { view: CardView; board: BoardView; draft: Draft; setDraft: (draft: Draft) => void; onSave: () => void; onCancel: () => void }) {
  const [textId, questionId] = [useId(), useId()];
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const keys = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSave();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
  };
  return (
    <form
      className="edit"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <label htmlFor={textId}>Edit this card</label>
      <textarea id={textId} ref={field} rows={1} maxLength={300} value={draft.text} onChange={(event) => setDraft({ ...draft, text: event.target.value })} onKeyDown={keys} />
      <Quotes view={view} board={board} />
      {view.question && (
        <>
          <label htmlFor={questionId}>Question for {board.voice.inline}</label>
          <textarea id={questionId} rows={2} maxLength={400} value={draft.question} onChange={(event) => setDraft({ ...draft, question: event.target.value })} onKeyDown={keys} />
        </>
      )}
      <div className="row">
        <button type="submit" className="button primary small">Save</button>
        <button type="button" className="button ghost small" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export function WaysOut({ view, board, dispatch, onDone }: { view: CardView; board: BoardView; dispatch: Dispatch<Action>; onDone?: () => void }) {
  const act = (type: "ask" | "keepIdea" | "undoEdit") => () => {
    dispatch({ type, id: view.card.id });
    onDone?.();
  };
  return (
    <div className="row ways">
      <button type="button" className="button primary small" onClick={act("ask")}>{board.voice.name === "Client" ? "Ask the client" : board.voice.ask}</button>
      <button type="button" className="button outline small" onClick={act("keepIdea")}>Keep as our idea</button>
      <button type="button" className="button ghost small" onClick={act("undoEdit")}>Undo</button>
    </div>
  );
}

interface Props {
  view: CardView;
  board: BoardView;
  state: Board;
  dispatch: Dispatch<Action>;
  draft: Draft | null;
  setDraft: (draft: Draft | null) => void;
  onEdit: (view: CardView) => void;
  onSave: () => void;
  onShowQuote: (view: CardView) => void;
  onCopyLine: (text: string) => Promise<boolean>;
  onSeeOptions?: (view: CardView) => void;
  changedSinceSignOff?: number | null;
  lit: boolean;
  traced?: boolean;
  setDragging: (id: string | null) => void;
}

export function CardTile({ view, board, state, dispatch, draft, setDraft, onEdit, onSave, onShowQuote, onCopyLine, onSeeOptions, changedSinceSignOff, lit, traced, setDragging }: Props) {
  const { card } = view;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const editing = draft?.id === card.id;
  const blocked = state.blocked?.cardId === card.id ? state.blocked : null;
  const line = copyLine(view, board);
  // Nothing to choose once the client has ruled it out or is bringing it themselves.
  const choiceTopic = view.column === "ask" || view.column === "confirmed" ? choiceTopicFor(card) : null;
  const places: [Column, string][] = [["confirmed", "Confirmed"], ["provides", board.voice.provides], ["ask", board.voice.ask], ["excluded", "Not included"]];

  return (
    <li
      id={`tile-${card.id}`}
      data-traced={traced || undefined}
      tabIndex={-1}
      className={`card card-${view.label}${editing ? " card-editing" : ""}${lit ? " card-lit" : ""}`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          event.currentTarget.querySelector<HTMLButtonElement>(".more")?.focus();
        }
      }}
      draggable={!editing}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", line);
        event.dataTransfer.effectAllowed = "move";
        setDragging(card.id);
      }}
      onDragEnd={() => setDragging(null)}
    >
      <div className="card-top">
        {view.tag || editing ? <Tag view={view} /> : <h3>{view.title}</h3>}
        {!editing && (
          <span className="card-tools">
            <button type="button" className="link" onClick={() => onEdit(view)} aria-label={`Edit ${view.title}`} title="Edit card">
              <svg width="16" height="16" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.65" fill="none" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 17l1-5L14 2l4 4L8 16zM12 4l4 4" />
              </svg>
            </button>
            <button type="button" className="link more" aria-expanded={open} aria-label={`More for ${view.title}`} onClick={() => { setOpen(!open); setCopied(null); }}>
              <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4" /><circle cx="8" cy="8" r="1.4" /><circle cx="13" cy="8" r="1.4" /></svg>
            </button>
          </span>
        )}
      </div>
      {editing && draft ? (
        <EditFields view={view} board={board} draft={draft} setDraft={setDraft} onSave={onSave} onCancel={() => setDraft(null)} />
      ) : (
        <>
          {view.tag && <h3>{view.title}</h3>}
          <Quotes view={view} board={board} onShow={card.evidence.length ? () => onShowQuote(view) : undefined} />
          {view.finding && <p className="warning">{view.finding.reason}</p>}
          {view.finding && <WaysOut view={view} board={board} dispatch={dispatch} />}
          {view.asked && <p className="asked">Asked in question {view.number}. Still off the checklist.</p>}
          {changedSinceSignOff ? <p className="warning">Changed since v{changedSinceSignOff} — needs fresh sign-off.</p> : null}
          {view.note && <p className="note">{view.note}</p>}
          {view.question && !view.finding && (
            <div className="question">
              {view.number ? <span className="number">{view.number}</span> : null}
              <p>{view.question}{!view.number && <small>Not in your message to {board.voice.inline}. Seven questions is plenty for one go.</small>}</p>
            </div>
          )}
          {choiceTopic && onSeeOptions && (
            <button type="button" className="link choice-link" onClick={() => onSeeOptions(view)}>See options</button>
          )}
          {view.label === "proposed" && view.edited && !view.finding && (
            <button type="button" className="button ghost small undo" onClick={() => dispatch({ type: "undoEdit", id: card.id })}>Undo edit</button>
          )}
        </>
      )}
      {blocked && (
        <div className="blocked" role="alert">
          <p>{blocked.reason}</p>
          <div className="row">
            {view.column !== "ask" && <button type="button" className="button soft small" onClick={() => dispatch({ type: "move", id: card.id, to: "ask" })}>{board.voice.ask}</button>}
            <button type="button" className="button ghost small" onClick={() => dispatch({ type: "dismiss" })}>OK</button>
          </div>
        </div>
      )}
      {open && !editing && (
        <div className="card-menu">
          <p>Move to</p>
          <div className="row">
            {places.filter(([column]) => column !== view.column).map(([column, name]) => (
              <button key={column} type="button" className="button soft small" onClick={() => { setOpen(false); dispatch({ type: "move", id: card.id, to: column }); }}>{name}</button>
            ))}
          </div>
          <div className="row">
            <button type="button" className="button ghost small" onClick={async () => setCopied((await onCopyLine(line)) ? "yes" : "no")}>{copied === "yes" ? "Line copied" : "Copy line"}</button>
            <button type="button" className="button ghost small" onClick={() => dispatch({ type: "remove", id: card.id })}>Take off the board</button>
          </div>
          {copied === "yes" && <p className="asked" role="status">Copied to clipboard.</p>}
          {copied === "no" && <p className="error">Your browser blocked copying. Select this instead: {line}</p>}
        </div>
      )}
    </li>
  );
}
