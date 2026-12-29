import { useCallback, useLayoutEffect, useRef, useState } from "react";

const REDUCE = "(prefers-reduced-motion: reduce)";
const PRINT_AT = 1800;
/** One card: out of the slot, over the board, down, and one small bounce. */
const FLIGHT = 960;
/** The part of a flight spent coming out of the slot. Matches the first keyframes of `fall`. */
const OUT = 0.26;
const LEVEL = 640;
/** The longest the picture waits for a slow computer to draw it the first time. */
const HOLD = 900;

/**
 * The printer sends out one thick card at a time. Each lands on a tilted board, then the board lies flat.
 * `order` lists the card ids as the client wrote them. The page underneath is finished from the start:
 * a click, a key or a scroll ends the picture at once.
 */
export function useBoardDrop(arriving: boolean, narrow: boolean, order: string[]) {
  const board = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const first = useRef(order);
  const [dropping, setDropping] = useState(() => arriving && order.length > 0 && !window.matchMedia(REDUCE).matches);
  const finish = useCallback(() => setDropping(false), []);

  useLayoutEffect(() => {
    if (!dropping) return;
    const main = board.current;
    const scene = stage.current;
    const columns = main?.querySelector<HTMLElement>(".columns");
    const machine = scene?.querySelector<HTMLElement>(".press-machine");
    const outlet = scene?.querySelector<HTMLElement>(".press-outlet");
    if (!main || !scene || !columns || !machine || !outlet) return finish();

    const bounds = main.getBoundingClientRect();
    const area = columns.getBoundingClientRect();
    const width = machine.offsetWidth;
    const middle = bounds.left + bounds.width / 2;
    const scale = Math.min(0.76, 310 / width, (0.62 * bounds.width) / width, (0.3 * innerHeight) / machine.offsetHeight);
    const top = Math.min(12, innerHeight * 0.012);
    const front = outlet.offsetParent as HTMLElement;
    const mouth = top + (front.offsetTop + outlet.offsetTop + outlet.offsetHeight * 0.6) * scale;

    // The tilted board shows a little more than one screen of cards. A phone has no room to tilt.
    const reach = narrow ? innerHeight : area.top + bounds.height * 1.3;
    const seen = first.current.flatMap((id) => {
      const tile = document.getElementById(`tile-${id}`);
      const rect = tile?.getBoundingClientRect();
      return tile && rect && rect.top < reach && rect.bottom > 0 ? [{ tile, rect }] : [];
    });
    if (!seen.length) return finish();

    const height = Math.min(area.height, bounds.height);
    const room = innerHeight - mouth;
    const [x, z] = [(50 * Math.PI) / 180, (24 * Math.PI) / 180];
    const wide = area.width * Math.cos(z) + height * Math.sin(z);
    const tall = (area.width * Math.sin(z) + height * Math.cos(z)) * Math.cos(x);
    const fit = Math.min(1, (0.96 * bounds.width) / wide, (0.9 * room) / tall);
    const shift = mouth + room * 0.52 - area.top - height / 2;
    const tilt = narrow ? "none" : `translateY(${shift}px) scale(${fit}) rotateX(50deg) rotateZ(-24deg)`;
    const pivot = `translate(${area.width / 2}px, ${height / 2}px)`;
    const back = `translate(${-area.width / 2}px, ${-height / 2}px)`;
    /** From the screen to the tilted board, so a card can leave the slot facing the reader. */
    const toBoard = new DOMMatrix(narrow ? "none" : `${pivot} ${tilt} ${back}`).inverse();

    const spread = Math.min(narrow ? 640 : 1120, (seen.length - 1) * 170);
    const last = PRINT_AT + spread;
    const leave = last + FLIGHT * OUT + 60;
    const levelAt = Math.round(last + FLIGHT * 0.94);
    const app = scene.parentElement!;
    // The printer and its lid both sit inside the app, and both read these.
    const dock = { "--leave": `${Math.round(leave)}ms`, "--dock-x": `${middle}px`, "--dock-y": `${top}px`, "--dock-scale": String(scale), "--mouth": `${(mouth - top) / scale}px` };
    for (const [name, value] of Object.entries(dock)) app.style.setProperty(name, value);
    const values = {
      "--tilt": tilt,
      "--middle": `${height / 2}px`,
      "--eye": `${mouth - area.top}px`,
      "--level-at": `${levelAt}ms`,
      "--level-duration": `${LEVEL}ms`,
    };
    for (const [name, value] of Object.entries(values)) columns.style.setProperty(name, value);

    // Every rectangle was read above, before the first transform is written.
    seen.forEach(({ tile, rect }, index) => {
      const home = `translate(${rect.left - area.left + rect.width / 2}px, ${rect.top - area.top + rect.height / 2}px)`;
      const small = Math.min(narrow ? 0.8 : Math.max(0.5, fit), (outlet.offsetWidth * scale * 0.92) / rect.width, (mouth - top - 6) / rect.height);
      const half = (rect.height * small * Math.cos(Math.PI / 9)) / 2;
      const pose = (y: number, depth: number, size = small) =>
        new DOMMatrix(home).inverse().multiply(toBoard)
          .multiply(new DOMMatrix(`translate3d(${middle - area.left}px, ${y - area.top}px, ${depth}px) rotateX(-20deg) scale(${size})`)).toString();
      tile.style.setProperty("--wait", pose(mouth - half, 0, 0.001));
      tile.style.setProperty("--slot", pose(mouth - half - 6, 0));
      tile.style.setProperty("--out", pose(mouth + half + 4, 40));
      tile.style.setProperty("--fall-at", `${PRINT_AT + Math.round((index * spread) / Math.max(1, seen.length - 1))}ms`);
      tile.style.setProperty("--flight", `${FLIGHT}ms`);
      tile.dataset.drop = "";
    });

    // Everything is drawn once before the clock starts. The first drawing is the slow one.
    app.dataset.hold = "";
    let [timer, frame, frames] = [0, 0, 0];
    const start = () => {
      if (!("hold" in app.dataset)) return;
      delete app.dataset.hold;
      clearTimeout(late);
      timer = window.setTimeout(finish, narrow ? last + FLIGHT + 40 : levelAt + LEVEL + 40);
    };
    const late = window.setTimeout(start, HOLD);
    const drawn = () => { frame = requestAnimationFrame(() => (++frames < 4 ? drawn() : start())); };
    drawn();
    const motion = window.matchMedia(REDUCE);
    motion.addEventListener("change", finish);
    const skip = (event: Event) => !(event instanceof KeyboardEvent && event.repeat) && finish();
    const stops = ["pointerdown", "keydown", "wheel", "touchmove", "resize", "pagehide"];
    stops.forEach((name) => window.addEventListener(name, skip, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      clearTimeout(late);
      cancelAnimationFrame(frame);
      delete app.dataset.hold;
      for (const name of Object.keys(dock)) app.style.removeProperty(name);
      motion.removeEventListener("change", finish);
      stops.forEach((name) => window.removeEventListener(name, skip, { capture: true }));
      for (const name of Object.keys(values)) columns.style.removeProperty(name);
      for (const { tile } of seen) {
        delete tile.dataset.drop;
        for (const name of ["--wait", "--slot", "--out", "--fall-at", "--flight"]) tile.style.removeProperty(name);
      }
    };
  }, [dropping, narrow, finish]);

  return { board, dropping, stage, finish };
}
