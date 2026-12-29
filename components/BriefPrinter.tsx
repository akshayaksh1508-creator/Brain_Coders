import type { ReactNode, RefObject } from "react";
import type { BoardView } from "@/lib/board";
import { trace } from "@/lib/trace";
import printer from "./printer.webp";

/** The offline copy is built with a tool that gives the address itself. */
export const PRINTER = typeof printer === "string" ? (printer as string) : printer.src;

interface Props {
  stage: RefObject<HTMLDivElement | null>;
  board: BoardView;
  message: string;
  finish: () => void;
}

/** The printer itself: a picture of its body with the parts that move on top. The lid is the same machine without its paper. */
function Machine({ children }: { children?: ReactNode }) {
  return (
    <div className="press-machine" aria-hidden="true">
      <div className="press-body">
        <img className="press-shell" src={PRINTER} alt="" decoding="sync" draggable={false} />
        <div className="press-feeder">{children}</div>
        <div className="press-controls">
          <div className="press-dial"><i /></div>
          <div className="press-indicator">
            <i /><i /><i /><i /><i /><i /><i /><i />
          </div>
          <div className="press-lamp" />
        </div>
        <div className="press-front">
          <div className="press-outlet" />
        </div>
      </div>
    </div>
  );
}

/** Decorative copy of the source, with the same evidence colours as the board. */
export function BriefPrinter({ stage, board, message, finish }: Props) {
  const count = board.cards.length;
  const pieces = trace(message, board, []);
  return (
    <>
      <div ref={stage} className="press-stage">
        <div className="press-backdrop" aria-hidden="true" />
        <Machine>
          <div className="press-paper">
            <div className="press-letterhead">Client message</div>
            <div className="press-text" dir="auto">
              {pieces.map((piece, index) => (
                <span key={index} className={piece.went ? "ink-" + piece.went : ""}>{piece.text}</span>
              ))}
            </div>
          </div>
        </Machine>
        <div className="press-caption" aria-hidden="true">
          <span>Reading your message</span>
          <span>Sorting {count} {count === 1 ? "card" : "cards"}</span>
        </div>
      </div>
      <div className="press-lid" aria-hidden="true"><Machine /></div>
      <button type="button" className="press-skip" onClick={finish}>
        Skip animation
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          <path d="m3 3 7 5-7 5zM13 3v10" />
        </svg>
      </button>
    </>
  );
}
