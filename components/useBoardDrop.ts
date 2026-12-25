import { useCallback, useLayoutEffect, useRef, useState } from "react";

const REDUCE = "(prefers-reduced-motion: reduce)";
const PRINT_AT = 1840;
const FLIGHT = 740;

/** The real board is laid out once. Each visible card starts at the output slot
 * and returns to its own untransformed position, even in the two-column layout. */
export function useBoardDrop(arriving: boolean, order: string[]) {
  const board = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const first = useRef(order);
  const [dropping, setDropping] = useState(() => arriving && order.length > 0 && !window.matchMedia(REDUCE).matches);
  const finish = useCallback(() => setDropping(false), []);

  useLayoutEffect(() => {
    if (!dropping) return;
    const main = board.current;
    const scene = stage.current;
    const machine = scene?.querySelector<HTMLElement>(".press-machine");
    const outlet = scene?.querySelector<HTMLElement>(".press-outlet");
    if (!main || !scene || !machine || !outlet) return finish();

    const bounds = main.getBoundingClientRect();
    const width = machine.offsetWidth;
    const middle = bounds.left + bounds.width / 2;
    const scale = Math.min(0.76, 310 / width, 0.62 * bounds.width / width, 0.30 * innerHeight / machine.offsetHeight);
    const top = Math.min(12, innerHeight * 0.012);
    const front = outlet.offsetParent as HTMLElement;
    const mouth = top + (front.offsetTop + outlet.offsetTop + outlet.offsetHeight * 0.6) * scale;
    const visible = first.current.flatMap((id) => {
      const tile = document.getElementById(`tile-${id}`);
      if (!tile) return [];
      const rect = tile.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0 ? [{ tile, rect }] : [];
    });
    if (!visible.length) return finish();

    const spread = Math.min(innerWidth < 680 ? 650 : 1150, (visible.length - 1) * 155);
    const leave = PRINT_AT + spread + 215;
    scene.style.setProperty("--dock-x", `${middle}px`);
    scene.style.setProperty("--dock-y", `${top}px`);
    scene.style.setProperty("--dock-scale", String(scale));
    const app = scene.parentElement!;
    app.style.setProperty("--leave", `${leave}ms`);

    // Read all rectangles before writing transforms. Keep the leading edge
    // inside the slot until the card unrolls and heads towards its column.
    visible.forEach(({ tile, rect }, index) => {
      const dx = middle - (rect.left + rect.width / 2);
      const dy = mouth - rect.bottom;
      const start = Math.min(0.86, outlet.offsetWidth * scale * 0.91 / rect.width, 95 / rect.height);
      const delay = PRINT_AT + Math.round(index * spread / Math.max(1, visible.length - 1));
      const style = tile.style;
      style.setProperty("--from-x", `${dx}px`);
      style.setProperty("--from-y", `${dy}px`);
      style.setProperty("--eject-y", `${dy + rect.height * start + 18}px`);
      style.setProperty("--from-scale", String(start));
      style.setProperty("--bank", `${Math.max(-10, Math.min(10, -dx / 38 + (index % 2 ? 3 : -3)))}deg`);
      style.setProperty("--fall-at", `${delay}ms`);
      style.setProperty("--flight", `${FLIGHT}ms`);
      tile.dataset.drop = "";
    });

    const timer = window.setTimeout(finish, PRINT_AT + spread + FLIGHT + 65);
    const motion = window.matchMedia(REDUCE);
    motion.addEventListener("change", finish);
    const skip = (event: Event) => !(event instanceof KeyboardEvent && event.repeat) && finish();
    const stops = ["pointerdown", "keydown", "wheel", "touchmove", "resize", "pagehide"];
    stops.forEach((name) => window.addEventListener(name, skip, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      app.style.removeProperty("--leave");
      motion.removeEventListener("change", finish);
      stops.forEach((name) => window.removeEventListener(name, skip, { capture: true }));
      for (const { tile } of visible) {
        delete tile.dataset.drop;
        for (const name of ["from-x", "from-y", "eject-y", "from-scale", "bank", "fall-at", "flight"]) {
          tile.style.removeProperty("--" + name);
        }
      }
    };
  }, [dropping, finish]);

  return { board, dropping, stage, finish };
}
