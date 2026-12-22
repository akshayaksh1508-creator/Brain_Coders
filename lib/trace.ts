import type { BoardView } from "./board";
import type { Column, Span } from "./types";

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
