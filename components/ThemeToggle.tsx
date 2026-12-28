"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

const SAVED = "br.theme";
const listeners = new Set<() => void>();
const isDark = () => document.documentElement.dataset.theme === "dark";

function apply(dark: boolean) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", dark ? "#1b1b1d" : "#ffffff"));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  // The device decides until someone picks for themselves.
  const follow = () => {
    let saved = null;
    try { saved = localStorage.getItem(SAVED); } catch { /* Storage is blocked, so the device decides. */ }
    if (!saved && system.matches !== isDark()) apply(system.matches);
  };
  listeners.add(listener);
  system.addEventListener("change", follow);
  return () => {
    listeners.delete(listener);
    system.removeEventListener("change", follow);
  };
}

/** Light or dark. The new colours open out from the button, or simply change when motion is reduced. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={(event) => {
        const next = !isDark();
        try { localStorage.setItem(SAVED, next ? "dark" : "light"); } catch { /* It still changes for this visit. */ }
        if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(next);
        const box = event.currentTarget.getBoundingClientRect();
        const root = document.documentElement;
        root.style.setProperty("--theme-x", `${box.left + box.width / 2}px`);
        root.style.setProperty("--theme-y", `${box.top + box.height / 2}px`);
        root.dataset.theming = "";
        const done = () => { delete root.dataset.theming; };
        document.startViewTransition(() => flushSync(() => apply(next))).finished.then(done, done);
      }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <mask id="theme-moon">
          <rect width="24" height="24" fill="white" />
          <circle className="theme-bite" cx="17" cy="7.5" r="6" fill="black" />
        </mask>
        <circle className="theme-disc" cx="12" cy="12" r="8" fill="currentColor" mask="url(#theme-moon)" />
        <path className="theme-rays" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 1.8v2M12 20.2v2M1.8 12h2M20.2 12h2M4.8 4.8l1.4 1.4M17.8 17.8l1.4 1.4M4.8 19.2l1.4-1.4M17.8 6.2l1.4-1.4" />
      </svg>
    </button>
  );
}
