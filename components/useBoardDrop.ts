import { useCallback, useLayoutEffect, useRef, useState } from "react";

const ENTRANCE_MS = 2000;
const START_MS = 60;
const LEVEL_MS = 660;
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
    if (!seen.length) {
      finish();
      return;
    }

    // The phone has no tilt to unwind, so spend that time on the card cascade.
    const levelAt = narrow ? ENTRANCE_MS : ENTRANCE_MS - LEVEL_MS;
    const gaps = seen.length - 1;
    const spread = narrow ? Math.min(980, gaps * 360) : Math.min(560, gaps * 180);
    const step = gaps ? spread / gaps : 0;
    const fall = levelAt - START_MS - spread - (narrow ? 0 : 80);
    seen.forEach((tile, index) => {
      tile.dataset.drop = "";
      tile.style.setProperty("--fall-at", `${Math.round(START_MS + index * step)}ms`);
    });

    const height = Math.min(area.height, view.height * 1.4);
    const wide = area.width * Math.cos(TILT.z) + height * Math.sin(TILT.z);
    const tall = (area.width * Math.sin(TILT.z) + height * Math.cos(TILT.z)) * Math.cos(TILT.x);
    // The near edge looks bigger, so the board sits a little above the middle.
    const middle = view.top + view.height * 0.46;
    const values = {
      "--fit": Math.min(1, (0.88 * view.width) / wide, (0.72 * view.height) / tall).toFixed(3),
      "--middle": `${height / 2}px`,
      "--shift": `${middle - area.top - height / 2}px`,
      "--eye": `${middle - area.top}px`,
      "--fall-duration": `${fall}ms`,
      "--level-at": `${levelAt}ms`,
      "--level-duration": `${LEVEL_MS}ms`,
    };
    for (const [name, value] of Object.entries(values)) columns.style.setProperty(name, value);

    const timer = window.setTimeout(finish, ENTRANCE_MS);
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
