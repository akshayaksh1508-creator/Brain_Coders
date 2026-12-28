import type { AiState } from "./ai";
import type { Board } from "./board";
import type { ProjectType } from "./templates";

/** The work in this tab. The browser drops it when the tab closes. */
export interface TabWork {
  message: string;
  projectType: ProjectType;
  screen: "paste" | "board";
  board: Board | null;
  useAi: boolean;
  ai: AiState;
}

const KEY = "br.tab.1";

export function keepTab(work: TabWork) {
  try {
    const board = work.board && { ...work.board, before: null, blocked: null, notice: null };
    // An answer that was still on its way can't arrive after a refresh, so it becomes one to retry.
    const ai: AiState = work.ai.state === "done" || work.ai.state === "off" ? work.ai : { state: "failed" };
    sessionStorage.setItem(KEY, JSON.stringify({ ...work, board, ai }));
  } catch { /* Full or blocked storage. The page still works, but a refresh starts again. */ }
}

export function readTab(): TabWork | null {
  try {
    const work = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as TabWork | null;
    if (typeof work?.message !== "string") return null;
    const whole = Boolean(work.board?.review?.message && Array.isArray(work.board.review.cards) && Array.isArray(work.board.added));
    return whole ? work : { ...work, board: null, screen: "paste", ai: { state: "off" } };
  } catch {
    return null;
  }
}
