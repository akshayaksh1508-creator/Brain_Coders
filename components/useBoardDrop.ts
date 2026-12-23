import { useCallback, useLayoutEffect, useRef, useState } from "react";

const START = 250;
const FALL = 640;
/** Cards share this much time between them, so a long message doesn't mean a long wait. */
const SPREAD = 950;
const STEP = 150;
const LEVEL = 800;
/** Matches the tilt in globals.css. */
const TILT = { x: (50 * Math.PI) / 180, z: (24 * Math.PI) / 180 };

/**
 * Drops the cards onto a tilted board, then lays the board flat.
 * `order` lists the card ids as the client wrote them. The page underneath is finished from the start:
 * a click, a key or a scroll ends the picture at once.
 */
export function useBoardDrop(arriving: boolean, narrow: boolean, order: string[]) {
  const board = useRef<HTMLElement>(null);
  const first = useRef(order);
  const [dropping, setDropping] = useState(() => arriving && order.length > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const finish = useCallback(() => setDropping(false), []);

  useLayoutEffect(() => {
    const main = board.current;
    const columns = main?.querySelector<HTMLElement>(".columns");
    if (!dropping || !main || !columns) return;

    const view = narrow ? new DOMRect(0, 0, window.innerWidth, window.innerHeight) : main.getBoundingClientRect();
    const area = columns.getBoundingClientRect();
    const seen = first.current
      .map((id) => document.getElementById(`tile-${id}`))
      .filter((tile): tile is HTMLElement => !!tile && tile.getBoundingClientRect().top < (narrow ? view.bottom : area.top + view.height * 1.4));
    const step = Math.min(STEP, SPREAD / Math.max(1, seen.length - 1));
    seen.forEach((tile, index) => {
      tile.dataset.drop = "";
      tile.style.setProperty("--fall-at", `${Math.round(START + index * step)}ms`);
    });

    const height = Math.min(area.height, view.height * 1.4);
    const wide = area.width * Math.cos(TILT.z) + height * Math.sin(TILT.z);
    const tall = (area.width * Math.sin(TILT.z) + height * Math.cos(TILT.z)) * Math.cos(TILT.x);
    const level = START + step * Math.max(0, seen.length - 1) + FALL + 80;
    // The near edge looks bigger, so the board sits a little above the middle.
    const middle = view.top + view.height * 0.46;
    const values = {
      "--fit": Math.min(1, (0.88 * view.width) / wide, (0.72 * view.height) / tall).toFixed(3),
      "--middle": `${height / 2}px`,
      "--shift": `${middle - area.top - height / 2}px`,
      "--eye": `${middle - area.top}px`,
      "--level-at": `${Math.round(level)}ms`,
    };
    for (const [name, value] of Object.entries(values)) columns.style.setProperty(name, value);

    const timer = window.setTimeout(finish, narrow ? level : level + LEVEL);
    const skip = (event: Event) => !(event instanceof KeyboardEvent && event.repeat) && finish();
    const stops = ["pointerdown", "keydown", "wheel", "touchmove", "resize"];
    stops.forEach((name) => window.addEventListener(name, skip, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      stops.forEach((name) => window.removeEventListener(name, skip, { capture: true }));
      for (const name of Object.keys(values)) columns.style.removeProperty(name);
      seen.forEach((tile) => {
        delete tile.dataset.drop;
        tile.style.removeProperty("--fall-at");
      });
    };
  }, [dropping, narrow, finish]);

  return { board, dropping };
}
