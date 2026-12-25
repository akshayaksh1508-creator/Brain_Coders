"use client";

import { useLayoutEffect, useState } from "react";
import type { BoardView } from "@/lib/board";
import type { Column } from "@/lib/types";

export type SourceLink = { start: number; ids: string[] };
type Thread = { id: string; column: Column; path: string; x: number; y: number };

/** Anchor to a visible line of text, not the bounding box of a wrapped paragraph.
 * Both panes scroll independently. All coordinates are in viewport pixels. */
export function MessageThreads({ source, board }: { source: SourceLink; board: BoardView }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  useLayoutEffect(() => {
    const panel = document.querySelector<HTMLElement>(".message");
    const words = panel?.querySelector<HTMLElement>(`[data-source="${source.start}"]`);
    const main = document.querySelector<HTMLElement>(".board");
    if (!panel || !words || !main) return;
    const targets = board.cards.flatMap(({ card, column }) => {
      if (!source.ids.includes(card.id)) return [];
      const tile = document.getElementById(`tile-${card.id}`);
      return tile ? [{ tile, column, heading: tile.closest(".column")?.querySelector("h2") }] : [];
    });

    const measure = () => {
      const bounds = panel.getBoundingClientRect();
      const area = main.getBoundingClientRect();
      const line = Array.from(words.getClientRects())
        .filter(r => r.height > 0 && r.bottom > bounds.top + 6 && r.top < bounds.bottom - 6)
        .sort((a, b) => b.right - a.right)[0];
      if (!line) return setThreads([]);
      const from = line.right + 4;
      const top = line.top + line.height / 2;
      setThreads(targets.flatMap(({ tile, column, heading }) => {
        const box = tile.getBoundingClientRect();
        const visibleTop = Math.max(area.top, heading?.getBoundingClientRect().bottom ?? 0, box.top);
        const visibleBottom = Math.min(area.bottom, box.bottom);
        if (visibleBottom - visibleTop < 26) return [];
        const x = box.left;
        const y = Math.min(visibleBottom - 13, Math.max(visibleTop + 13, box.top + box.height / 2));
        const reach = Math.min((x - from) * 0.42, 290);
        const bow = Math.min(50, Math.max(10, (x - from) * 0.085), top - bounds.top, y - area.top);
        const path = `M ${from} ${top} C ${from + reach} ${top - bow}, ${x - reach} ${y - bow}, ${x} ${y}`;
        return [{ id: tile.id, column, path, x, y }];
      }));
    };

    // Some boards run below the fold. Only follow a deliberate hover, once,
    // and leave the message in place so the pointer stays on the same words.
    const reveal = window.setTimeout(() => {
      const area = main.getBoundingClientRect();
      const first = targets[0]?.tile;
      if (!first) return;
      const rect = first.getBoundingClientRect();
      if (rect.bottom < area.top + 84 || rect.top > area.bottom - 48) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        main.scrollBy({ top: rect.top + rect.height / 2 - area.top - area.height * .54, behavior: reduce ? "instant" : "smooth" });
      }
    }, 180);

    let frame = 0;
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
    };
    const observer = new ResizeObserver(schedule);
    for (const node of [main, panel, words.parentElement, ...main.querySelectorAll(".cards, .card")]) {
      if (node) observer.observe(node);
    }
    document.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(reveal);
      observer.disconnect();
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [source, board]);

  return (
    <svg className="threads" aria-hidden="true" focusable="false">
      {threads.map(({ id, column, path, x, y }) => (
        <g key={source.start + "-" + id} className={`thread-${column}`} data-end={id}>
          <path className="thread-edge" d={path} pathLength="1" />
          <path className="thread-ink" d={path} pathLength="1" />
          <circle cx={x} cy={y} r="3.5" />
        </g>
      ))}
    </svg>
  );
}
