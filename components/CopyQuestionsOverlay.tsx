"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CardView } from "@/lib/board";
import { questionChipLabel } from "@/lib/quickAnswer";

export interface FlyingChipData {
  id: string;
  number: number;
  label: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  ctrlX: number;
  ctrlY: number;
  delay: number;
  duration: number;
}

/** Exact point on a quadratic Bezier curve for t in [0, 1]. */
function quadPoint(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

/** Exact tangent slope dx/dt or dy/dt on a quadratic Bezier curve for subtle banking. */
function quadTangent(p0: number, p1: number, p2: number, t: number): number {
  return 2 * (1 - t) * (p1 - p0) + 2 * t * (p2 - p1);
}

/** Easing curve applied once across the ENTIRE flight (no mid-flight hitches). */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Builds smooth, GPU-only transform/opacity keyframes along a true quadratic Bezier arc. */
function buildChipKeyframes(chip: FlyingChipData, steps = 28): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const raw = i / steps;
    const t = easeInOutCubic(raw);
    const x = quadPoint(chip.startX, chip.ctrlX, chip.endX, t) - chip.startX;
    const y = quadPoint(chip.startY, chip.ctrlY, chip.endY, t) - chip.startY;
    const tx = quadTangent(chip.startX, chip.ctrlX, chip.endX, t);
    const ty = quadTangent(chip.startY, chip.ctrlY, chip.endY, t);
    // Gentle banking tilt proportional to lateral direction, clamped so text stays readable.
    const bank = Math.max(-7, Math.min(7, (tx / (Math.abs(ty) + 120)) * 9));
    // Smooth scale arc: lift (0.9 -> 1.05) -> glide -> settle neatly into button (0.58).
    const scale = raw < 0.16
      ? 0.88 + (raw / 0.16) * 0.17
      : 1.05 - Math.pow((raw - 0.16) / 0.84, 1.35) * 0.47;
    const opacity = raw < 0.1
      ? raw / 0.1
      : raw > 0.86
        ? Math.max(0, (1 - raw) / 0.14)
        : 1;
    frames.push({
      offset: raw,
      transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${(bank * (1 - raw * 0.6)).toFixed(2)}deg)`,
      opacity: Number(opacity.toFixed(3)),
    });
  }
  return frames;
}

interface FlightChipProps {
  chip: FlyingChipData;
}

function FlyingChip({ chip }: FlightChipProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Animate with linear timing because easeInOutCubic is baked directly into the Bezier samples.
    const anim = el.animate(buildChipKeyframes(chip), {
      duration: chip.duration,
      delay: chip.delay,
      easing: "linear",
      fill: "both",
    });
    return () => anim.cancel();
  }, [chip]);

  return (
    <div
      ref={ref}
      className="qflight-chip"
      style={{ left: `${chip.startX}px`, top: `${chip.startY}px` }}
    >
      <span className="qflight-num">{chip.number}</span>
      <span className="qflight-text">{chip.label}</span>
    </div>
  );
}

interface FlightArcProps {
  chip: FlyingChipData;
}

function FlyingArc({ chip }: FlightArcProps) {
  const ref = useRef<SVGPathElement>(null);
  const d = `M ${chip.startX} ${chip.startY} Q ${chip.ctrlX} ${chip.ctrlY} ${chip.endX} ${chip.endY}`;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const anim = el.animate(
      [
        { offset: 0, strokeDashoffset: 1, opacity: 0 },
        { offset: 0.14, opacity: 0.58 },
        { offset: 0.72, strokeDashoffset: 0, opacity: 0.44 },
        { offset: 1, strokeDashoffset: 0, opacity: 0 },
      ],
      {
        duration: chip.duration + 180,
        delay: chip.delay,
        easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
        fill: "both",
      },
    );
    return () => anim.cancel();
  }, [chip]);

  return <path ref={ref} className="qflight-arc" d={d} pathLength={1} />;
}

interface FlightProps {
  chips: FlyingChipData[];
}

/** Curved dashed SVG arcs + silky Bezier-sampled flying chips traveling to the Copy questions button. */
export function QuestionFlightOverlay({ chips }: FlightProps) {
  return (
    <div className="qflight-layer" aria-hidden="true">
      <svg className="qflight-svg">
        {chips.map((chip) => (
          <FlyingArc key={`arc-${chip.id}`} chip={chip} />
        ))}
      </svg>
      {chips.map((chip) => (
        <FlyingChip key={`chip-${chip.id}`} chip={chip} />
      ))}
    </div>
  );
}

interface PopoverProps {
  anchor: HTMLElement | null;
  questions: CardView[];
  leaving?: boolean;
  onClose: () => void;
}

/** Non-blocking popover showing the exact numbered questions just copied to clipboard. */
export function CopiedQuestionsPopover({ anchor, questions, leaving, onClose }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; above: boolean } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(340, vw - 24);
      const left = Math.max(12, Math.min(rect.right - width, vw - width - 12));
      const above = rect.bottom + 240 > vh && rect.top > 240;
      const top = above ? Math.max(12, rect.top - 10) : Math.min(vh - 12, rect.bottom + 8);
      setPos({ top, left, width, above });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (ref.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [anchor, onClose]);

  if (!pos) return null;

  return (
    <div
      ref={ref}
      className={`qcopy-popover${pos.above ? " qcopy-popover-above" : ""}${leaving ? " qcopy-popover-leaving" : ""}`}
      role="status"
      aria-live="polite"
      style={{ top: `${pos.top}px`, left: `${pos.left}px`, width: `${pos.width}px` }}
    >
      <div className="qcopy-popover-head">
        <span className="qcopy-popover-title">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m3.5 8.5 3 3 6-7" />
          </svg>
          Ready to paste to your client
        </span>
        <button type="button" className="qcopy-popover-close" aria-label="Close copied questions preview" onClick={onClose}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
      <ol className="qcopy-popover-list">
        {questions.map((view, index) => (
          <li key={view.card.id}>
            <span className="qcopy-idx">{index + 1}.</span>
            <span>{view.question}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Computes silky, well-paced Bezier flight specs from each visible question card to the Copy questions button. */
export function buildQuestionFlights(questions: CardView[], target: HTMLElement): FlyingChipData[] {
  const dest = target.getBoundingClientRect();
  const endX = dest.left + dest.width / 2;
  const endY = dest.top + dest.height / 2;
  const step = questions.length > 4 ? 160 : 195;
  const duration = 700;

  return questions.flatMap((view, index) => {
    const tile = document.getElementById(`tile-${view.card.id}`);
    if (!tile) return [];
    const rect = tile.getBoundingClientRect();
    const startX = Math.max(40, Math.min(window.innerWidth - 40, rect.left + rect.width * 0.44));
    const startY = Math.max(40, Math.min(window.innerHeight - 40, rect.top + Math.min(rect.height * 0.46, 68)));
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    const dist = Math.hypot(endX - startX, endY - startY);
    const arc = Math.min(130, Math.max(52, dist * 0.22));
    // Fan outward slightly so overlapping chips stay visually distinct along the arc.
    const side = index % 2 === 0 ? -1 : 0.65;
    const ctrlX = midX + arc * side * 0.78;
    const ctrlY = Math.max(24, Math.min(startY, endY, midY) - arc * 0.48);
    return [{
      id: view.card.id,
      number: view.number ?? index + 1,
      label: questionChipLabel(view),
      startX,
      startY,
      endX,
      endY,
      ctrlX,
      ctrlY,
      delay: index * step,
      duration,
    }];
  });
}
