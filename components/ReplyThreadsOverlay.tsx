"use client";

import { useLayoutEffect, useRef } from "react";
import type { Column } from "@/lib/types";

export interface ReplyThreadData {
  cardId: string;
  column: Column;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  ctrl1X: number;
  ctrl1Y: number;
  ctrl2X: number;
  ctrl2Y: number;
  delay: number;
  duration: number;
}

const COLUMN_COLOR: Record<Column, string> = {
  confirmed: "var(--col-confirmed)",
  provides: "var(--col-provides)",
  ask: "var(--col-ask)",
  excluded: "var(--col-excluded)",
};

function ReplyThread({ thread, fading }: { thread: ReplyThreadData; fading: boolean }) {
  const edgeRef = useRef<SVGPathElement>(null);
  const inkRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const beadRef = useRef<SVGCircleElement>(null);
  const d = `M ${thread.startX} ${thread.startY} C ${thread.ctrl1X} ${thread.ctrl1Y}, ${thread.ctrl2X} ${thread.ctrl2Y}, ${thread.endX} ${thread.endY}`;

  useLayoutEffect(() => {
    const edge = edgeRef.current;
    const ink = inkRef.current;
    const dot = dotRef.current;
    if (!edge || !ink || !dot) return;
    const opts: KeyframeAnimationOptions = {
      duration: thread.duration,
      delay: thread.delay,
      easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
      fill: "both",
    };
    const drawFrames: Keyframe[] = [
      { strokeDashoffset: 1, opacity: 0.15 },
      { strokeDashoffset: 1, opacity: 0.96, offset: 0.08 },
      { strokeDashoffset: 0, opacity: 1 },
    ];
    const a1 = edge.animate(drawFrames, opts);
    const a2 = ink.animate(drawFrames, opts);
    const a3 = dot.animate(
      [
        { opacity: 0, transform: "scale(0.3)" },
        { opacity: 1, transform: "scale(1.35)", offset: 0.6 },
        { opacity: 1, transform: "scale(1)" },
      ],
      {
        duration: 240,
        delay: thread.delay + thread.duration - 60,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      },
    );
    return () => {
      a1.cancel();
      a2.cancel();
      a3.cancel();
    };
  }, [thread]);

  // Smooth glowing silk bead travelling from Paste replies -> card along the same cubic curve.
  useLayoutEffect(() => {
    const bead = beadRef.current;
    if (!bead) return;
    const motion = bead.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { opacity: 1, offset: 0.9 },
        { opacity: 0 },
      ],
      { duration: thread.duration, delay: thread.delay, easing: "linear", fill: "both" },
    );
    return () => motion.cancel();
  }, [thread]);

  return (
    <g
      className={`rthread rthread-${thread.column}`}
      style={{ "--thread": COLUMN_COLOR[thread.column] } as React.CSSProperties}
      data-card={thread.cardId}
    >
      <path ref={edgeRef} className="rthread-edge" d={d} pathLength={1} />
      <path ref={inkRef} className="rthread-ink" d={d} pathLength={1} />
      <circle
        ref={beadRef}
        className="rthread-bead"
        r="3.8"
        opacity="0"
        style={{ fill: "var(--card)", stroke: "var(--thread)", strokeWidth: 2.2 }}
      >
        <animateMotion
          path={d}
          begin={`${thread.delay / 1000}s`}
          dur={`${thread.duration / 1000}s`}
          fill="freeze"
          calcMode="spline"
          keyTimes="0;1"
          keySplines="0.22 0.61 0.36 1"
        />
      </circle>
      <circle
        ref={dotRef}
        className="rthread-dot"
        cx={thread.endX}
        cy={thread.endY}
        r="4.5"
        style={{ transformOrigin: `${thread.endX}px ${thread.endY}px`, opacity: fading ? 0.4 : undefined }}
      />
    </g>
  );
}

interface Props {
  threads: ReplyThreadData[];
  fading?: boolean;
}

/** Silk threads sweeping from the Paste replies button to each matched Ask card before routing. */
export function ReplyThreadsOverlay({ threads, fading = false }: Props) {
  return (
    <svg className={`rthreads-layer${fading ? " rthreads-fading" : ""}`} aria-hidden="true" focusable="false">
      {threads.map((thread) => (
        <ReplyThread key={thread.cardId} thread={thread} fading={fading} />
      ))}
    </svg>
  );
}

/** Computes graceful cubic silk-thread curves from the Paste replies button to each matched Ask card. */
export function buildReplyThreads(
  updates: { cardId: string; column: Column }[],
  anchor: HTMLElement,
): ReplyThreadData[] {
  const src = anchor.getBoundingClientRect();
  const startX = src.left + src.width / 2;
  const startY = src.top + src.height / 2;
  const step = updates.length > 4 ? 85 : 110;
  const duration = 500;

  return updates.flatMap(({ cardId, column }, index) => {
    const tile = document.getElementById(`tile-${cardId}`);
    if (!tile) return [];
    const rect = tile.getBoundingClientRect();
    const endX = Math.max(24, Math.min(window.innerWidth - 24, rect.left + rect.width * 0.52));
    const endY = Math.max(24, Math.min(window.innerHeight - 24, rect.top + 18));
    const dy = endY - startY;
    const dx = endX - startX;
    // Slight organic fan so multiple silk threads read cleanly without stacking into one line.
    const fan = (index - (updates.length - 1) / 2) * 26;
    const ctrl1X = startX + dx * 0.18 + fan;
    const ctrl1Y = startY + dy * 0.42;
    const ctrl2X = endX - dx * 0.22 - fan * 0.45;
    const ctrl2Y = startY + dy * 0.62;
    return [{
      cardId,
      column,
      startX,
      startY,
      endX,
      endY,
      ctrl1X,
      ctrl1Y,
      ctrl2X,
      ctrl2Y,
      delay: index * step,
      duration,
    }];
  });
}
