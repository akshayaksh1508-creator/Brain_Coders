"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sampleLine, type Sample } from "@/lib/samples";

const LAYERS = 14;
/** The word spins in for 1.7 seconds, is read for a moment, then lifts out and comes back. */
const LIFT_AT = 2600;
const RETURN_AT = 4600;
/**
 * Examples shown as a word flip: the client's words turn into an edit they never wrote, then turn back.
 * Each value is the edit as it would read in the sentence.
 */
const SWAPS: Record<string, string> = { "Pottery studio": "will", Bakery: "will", "Hair salon": "Add", Photographer: "will" };
/** The opening pause and reading time are separate from the turn itself. */
const FLIP_AT = 400;
const UNFLIP_AT = 3200;
const SIGNATURE_TURN_MS = 1800;
const SIGNATURE_HOLD_MS = 1750;
/** Letters with no partner in a shorter edit, by the two lengths. They sink away while the others turn over. */
const SPARES: Record<string, number[]> = { "5-4": [2], "5-3": [0, 4] };
/** Space between tiles, in ems of the word. */
const GAP = 0.04;

/** The opening sequence plays once per visit, not each time the screen comes back. */
let played = false;
/** On the first look an example flips by itself once per visit. Picking one always plays it. */
const flipped = new Set<string>();

/** Rough width of a row of heavy capitals, in ems, so any word can fill the panel without spilling out of it. */
const width = (row: string) => [...row.toUpperCase()].reduce((sum, letter) => sum + (/[I,.’' ]/.test(letter) ? 0.32 : /[MW]/.test(letter) ? 0.92 : 0.68), 0);

const prefers = (query: string) => window.matchMedia(query).matches;

interface Props {
  sample: Sample;
  /** The person has started on their own message, so the picture holds still. */
  busy: boolean;
  /** Picked by hand, so the word settles in instead of playing the opening sequence. */
  picked: boolean;
}

/** Shows what one missing word does to a client's sentence. It only ever changes the picture. */
export function ExampleArt({ sample, busy, picked }: Props) {
  const swap = SWAPS[sample.name];
  /** With a swap, `out` means the edited word is showing. Otherwise it means the word has lifted out. */
  const [out, setOut] = useState(false);
  /** The word waits out of sight until the picture is on screen. Reduced motion skips this in the stylesheet. */
  const [entrance, setEntrance] = useState<"waiting" | "spinning" | null>(() => (played || swap ? null : "waiting"));
  const [spoken, setSpoken] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  /** This picture has had its flip, by itself or by hand. */
  const ran = useRef(false);
  const { before, open, after, trail } = sample.line;
  const words = open.join(" ").replace(/,$/, "");
  const spares = (swap && open.length === 1 && SPARES[`${open[0].length}-${swap.length}`]) || [];
  const signature = spares.length > 0;
  const block = open.join("\n");
  const edited = swap ? `${swap[0].toUpperCase()}${swap.slice(1)}` : "";
  const unsupported = `The client wrote “${words}”. “${edited}” is an edit.`;
  /** Both states sit in one cell and only one shows, so the footer keeps its size when the word flips. */
  const both = (now: boolean, off: string, on: string) => (
    <span className="flip-both">
      <span className={now ? undefined : "flip-now"} aria-hidden={now || undefined}>{off}</span>
      <span className={now ? "flip-now" : undefined} aria-hidden={!now || undefined}>{on}</span>
    </span>
  );

  /** With the word gone the rest closes up: onto one line if it fits, otherwise line under line. */
  const lift = () => {
    const art = stage.current;
    const [first, rest] = [art?.querySelector<HTMLElement>(".art-before"), art?.querySelector<HTMLElement>(".art-after")];
    if (art && first && rest) {
      const space = parseFloat(getComputedStyle(first).fontSize) * 0.24;
      const joined = first.offsetWidth + space + rest.offsetWidth <= art.clientWidth;
      const gap = rest.offsetTop - first.offsetTop - (joined ? 0 : first.offsetHeight);
      art.style.setProperty("--join-x", `${joined ? first.offsetWidth + space : 0}px`);
      art.style.setProperty("--join-y", `${gap / 2}px`);
    }
    setOut(true);
  };

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    if (swap) {
      // Typing means this example has had its chance; it never starts behind someone's back.
      if (busy) flipped.add(sample.name);
      if (busy) ran.current = true;
      const spent = () => ran.current || (!picked && flipped.has(sample.name));
      if (spent() || !stage.current || prefers("(prefers-reduced-motion: reduce)")) return;
      const seen = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.6 || spent()) return;
          ran.current = true;
          flipped.add(sample.name);
          played = true;
          seen.disconnect();
          const returnAt = signature ? FLIP_AT + SIGNATURE_TURN_MS + SIGNATURE_HOLD_MS : UNFLIP_AT;
          // The way back starts counting once the word has turned, so a slow computer can't run both at once and show neither.
          timers.current = [window.setTimeout(() => {
            setOut(true);
            timers.current = [window.setTimeout(() => setOut(false), returnAt - FLIP_AT)];
          }, FLIP_AT)];
        },
        { threshold: 0.6 },
      );
      seen.observe(stage.current);
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const cancelPlayback = () => {
        if (!motion.matches) return;
        seen.disconnect();
        if (timers.current.length) {
          stop();
          setOut(false);
        }
      };
      motion.addEventListener("change", cancelPlayback);
      return () => {
        seen.disconnect();
        motion.removeEventListener("change", cancelPlayback);
      };
    }
    if (busy || picked) {
      played = true;
      // Typing lets a spin that has started finish, so the word never jumps.
      setEntrance((now) => (now === "spinning" && !picked ? now : null));
    }
    if (played || !stage.current || prefers("(prefers-reduced-motion: reduce)")) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || played) return;
        played = true;
        seen.disconnect();
        setEntrance("spinning");
        timers.current = [window.setTimeout(lift, LIFT_AT), window.setTimeout(() => setOut(false), RETURN_AT)];
      },
      { threshold: 0.6 },
    );
    seen.observe(stage.current);
    return () => seen.disconnect();
  }, [busy, picked]);

  useEffect(() => {
    // A flip is cancelled by typing. Switching examples remounts the picture, which clears it too.
    if (swap ? !busy : !busy && !picked) return;
    stop();
    setOut(false);
  }, [busy, picked]);

  useEffect(() => () => stop(), []);

  const toggle = () => {
    // Manual input owns the scene, even before the visibility observer fires.
    if (swap) flipped.add(sample.name);
    ran.current = true;
    stop();
    setEntrance(null);
    if (out) setOut(false);
    // A swap keeps the line where it is, so there is nothing to measure.
    else if (swap) setOut(true);
    else lift();
    setSpoken(out ? `The sentence reads “${sampleLine(sample)}” again.` : swap ? unsupported : `Without “${words}”, an assumption became a promise.`);
  };

  /** One tile per letter or mark, all the same size. A space is an empty column. */
  const lines = open.map((line) => [...line.toUpperCase()]);
  const target = swap ? [...swap.toUpperCase()] : [];
  const ems = Math.max(...open.map(width));
  const cols = Math.max(...lines.map((line) => line.length), target.length);
  const tileEms = (ems - (cols - 1) * GAP) / cols;
  const sizes = {
    "--ems": ems.toFixed(2),
    ...(signature ? { "--turn-time": `${SIGNATURE_TURN_MS}ms` } : {}),
    ...(swap
      ? {
          "--cols": cols,
          "--rows": lines.length,
          "--letter": Math.min(0.56, tileEms * 0.9).toFixed(3),
          // Longer words get a shorter stagger, so every flip takes about the same time.
          "--step": `${Math.round(Math.min(50, 250 / Math.max(1, cols - 1)))}ms`,
        }
      : {}),
  } as CSSProperties;

  const row = (letters: string[], className: string, line: number) => (
    <span key={`${className}-${line}`} className={`flip-row ${className}`} style={{ "--row": line } as CSSProperties}>
      {letters.map((letter, index) => {
        if (letter === " ") return <span key={index} className="flip-gap" />;
        // Partners share a turn number, so both sides of a plate move together.
        const skipped = className === "flip-from" ? spares : [];
        const turn = index + line - skipped.filter((spare) => spare < index).length;
        return <span key={index} className={`flip-tile${skipped.includes(index) ? " flip-spare" : ""}`} style={{ "--i": turn } as CSSProperties}>{letter}</span>;
      })}
    </span>
  );

  return (
    <>
      <p className="visually-hidden">In this example the client wrote “{sampleLine(sample)}”</p>
      <div
        ref={stage}
        className={`art${signature ? " art-signature" : ""}${spares.length === 1 ? " art-slide" : ""}${swap ? " art-flip" : ""}${out ? (swap ? " art-flipped" : " art-out") : ""}${picked ? " art-settle" : entrance ? ` art-${entrance}` : ""}`}
        style={sizes}
        aria-hidden="true"
      >
        <div className="art-text">
          {before && <p className="art-before">{before}</p>}
          <div className="art-word" onAnimationEnd={(event) => event.animationName === "spin-in" && setEntrance(null)}>
            {!swap &&
              Array.from({ length: LAYERS }, (_, index) => (
                <span key={index} className="art-layer" data-text={block} style={{ "--depth": LAYERS - index } as CSSProperties} />
              ))}
            {/* With a swap the face is kept but not seen, so the slot stays exactly the size of the client's word. */}
            <span className="art-face">{block}</span>
            {swap && (
              <>
                {lines.map((letters, line) => row(letters, "flip-from", line))}
                {row(target, "flip-to", 0)}
              </>
            )}
          </div>
          <p className={`art-after${before ? "" : " art-first"}`}>
            {after}
            {/* With the edit showing, a trailing doubt would contradict it, so a full stop takes its place without moving anything. */}
            {trail && swap && <span className="art-stop">.</span>}
            {trail && <span className="art-trail">{trail}</span>}
            <span className="art-verdict">An assumption became a promise.</span>
          </p>
        </div>
      </div>
      <div className="art-foot">
        {swap ? (
          <>
            <p>{both(out, "The client left this open.", unsupported)}</p>
            <button type="button" className="button outline small" onClick={toggle}>{both(out, `Change “${words}” to “${swap}”`, `Put “${words}” back`)}</button>
          </>
        ) : (
          <>
            <p>{out ? "The client never said that." : "The client left this open."}</p>
            <button type="button" className="button outline small" onClick={toggle}>{out ? `Put “${words}” back` : `Take out “${words}”`}</button>
          </>
        )}
        <p className="visually-hidden" role="status">{spoken}</p>
      </div>
    </>
  );
}
