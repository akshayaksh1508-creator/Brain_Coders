"use client";

import { useLayoutEffect, useRef } from "react";
import type { Column } from "@/lib/types";

export interface FlyingCardData {
  id: string;
  column: Column;
  html: string;
  width: number;
  height: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  delay: number;
  duration: number;
}

const COLUMN_COLOR: Record<Column, { border: string; glow: string; bg: string }> = {
  confirmed: { border: "var(--col-confirmed)", glow: "rgb(22 163 74 / 26%)", bg: "var(--wash-confirmed)" },
  provides: { border: "var(--col-provides)", glow: "rgb(139 95 191 / 26%)", bg: "var(--wash-provides)" },
  excluded: { border: "var(--col-excluded)", glow: "rgb(107 114 128 / 24%)", bg: "var(--wash-excluded)" },
  ask: { border: "var(--col-ask)", glow: "rgb(212 161 6 / 26%)", bg: "var(--wash-ask)" },
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function quadPoint(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

/** Smooth 28-sample curved arc keyframes so flying cards soar visibly over all columns without clipping. */
function buildCardFlightFrames(flight: FlyingCardData, steps = 28): Keyframe[] {
  const dx = flight.endX - flight.startX;
  const dy = flight.endY - flight.startY;
  const dist = Math.hypot(dx, dy);
  const lift = Math.min(115, Math.max(46, dist * 0.24));
  const ctrlX = (flight.startX + flight.endX) / 2;
  const ctrlY = Math.min(flight.startY, flight.endY) - lift;
  const tiltDir = dx >= 0 ? 1 : -1;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const raw = i / steps;
    const t = easeInOutCubic(raw);
    const x = quadPoint(flight.startX, ctrlX, flight.endX, t) - flight.startX;
    const y = quadPoint(flight.startY, ctrlY, flight.endY, t) - flight.startY;
    // Gentle arc lift scale and tilt proportional to horizontal direction.
    const arcSin = Math.sin(raw * Math.PI);
    const scale = 1 + arcSin * 0.055;
    const rotate = arcSin * 3.2 * tiltDir;
    const opacity = raw > 0.92 ? Math.max(0, (1 - raw) / 0.08) : 1;
    frames.push({
      offset: raw,
      transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(2)}deg)`,
      opacity: Number(opacity.toFixed(3)),
    });
  }
  return frames;
}

function FlyingCardClone({ flight }: { flight: FlyingCardData }) {
  const ref = useRef<HTMLDivElement>(null);
  const theme = COLUMN_COLOR[flight.column];

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const anim = el.animate(buildCardFlightFrames(flight), {
      duration: flight.duration,
      delay: flight.delay,
      easing: "linear",
      fill: "both",
    });
    return () => anim.cancel();
  }, [flight]);

  return (
    <div
      ref={ref}
      className={`cflight-card cflight-${flight.column}`}
      style={{
        left: `${flight.startX}px`,
        top: `${flight.startY}px`,
        width: `${flight.width}px`,
        minHeight: `${flight.height}px`,
        borderColor: theme.border,
        backgroundColor: theme.bg,
        boxShadow: `0 6px 0 ${theme.border}, 0 22px 44px ${theme.glow}, 0 6px 14px rgb(28 38 56 / 14%)`,
      }}
      dangerouslySetInnerHTML={{ __html: flight.html }}
    />
  );
}

/** Fixed viewport overlay so moving cards soar cleanly above every column and sticky header. */
export function CardFlightOverlay({ flights }: { flights: FlyingCardData[] }) {
  return (
    <div className="cflight-layer" aria-hidden="true">
      {flights.map((flight) => (
        <FlyingCardClone key={`${flight.id}-${flight.column}`} flight={flight} />
      ))}
    </div>
  );
}
