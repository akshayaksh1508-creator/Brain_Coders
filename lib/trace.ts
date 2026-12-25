import type { BoardView } from "./board";
import { readable } from "./readable";
import { hedgeAt } from "./signals";
import type { Card, Column, Span } from "./types";

/**
 * Where the word that keeps a card open sits in the original message. It reads each piece of evidence on its own,
 * in order, and only counts a match that is the card's own tentative word, so a repeated "might" elsewhere is never picked.
 * `within` narrows the search to one sentence. Null when nothing matches for certain.
 */
export function hedgeSpan(message: string, cards: Card[], within?: Span): Span | null {
  let best: Span | null = null;
  for (const card of cards) {
    if (!card.hedge) continue;
    for (const span of card.evidence) {
      if (within && (span.start < within.start || span.end > within.end)) continue;
      const { text, back } = readable(message.slice(span.start, span.end));
      const word = hedgeAt(text);
      if (!word) continue;
      const found = back(word);
      if (word.word !== card.hedge && message.slice(span.start + found.start, span.start + found.end) !== card.hedge) continue;
      if (!best || span.start + found.start < best.start) best = { start: span.start + found.start, end: span.start + found.end };
      break;
    }
  }
  return best;
}

export interface Piece {
  text: string;
  /** Where these words went. "unused" is still waiting for a decision. */
  went: Column | "unused" | null;
  marked: boolean;
  sentenceId: string | null;
}

const FIRST: Column[] = ["ask", "provides", "excluded", "confirmed"];

/** Cuts the untouched message into pieces that say where each part went. Joined up, they are the message again. */
export function trace(message: string, board: BoardView, marks: Span[]): Piece[] {
  const parts = board.sentences.flatMap((view) =>
    view.sentence.clauses.map((clause) => {
      const columns = view.cards.filter((card) => card.card.evidence.some((span) => span.start < clause.end && span.end > clause.start)).map((card) => card.column);
      const waiting = view.unused.some((entry) => entry.clause.id === clause.id && entry.reason !== "courtesy");
      const settled = view.context.some((entry) => entry.clause.id === clause.id) || view.unused.some((entry) => entry.clause.id === clause.id);
      const went: Piece["went"] = FIRST.find((column) => columns.includes(column)) ?? (waiting || (view.removed.length > 0 && !settled) ? "unused" : null);
      return { start: clause.start, end: clause.end, went, sentenceId: view.sentence.id };
    }),
  );
  const cuts = [...new Set([0, message.length, ...parts.flatMap((part) => [part.start, part.end]), ...marks.flatMap((mark) => [mark.start, mark.end])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((start, index) => {
    const end = cuts[index + 1];
    const part = parts.find((entry) => entry.start <= start && entry.end >= end);
    return { text: message.slice(start, end), went: part?.went ?? null, marked: marks.some((mark) => mark.start <= start && mark.end >= end), sentenceId: part?.sentenceId ?? null };
  });
}
