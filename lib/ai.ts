import { mask } from "./mask";
import type { BoardView } from "./board";
import type { ProjectType } from "./templates";
import type { Clause, Topic } from "./types";

export const TOPICS: Topic[] = ["feature", "scope", "content", "deadline", "budget", "hosting", "style", "signoff"];

/** One sentence the AI model noticed. Its quote must be the client's own words. */
export interface AiPoint {
  quote: string;
  topic: Topic;
  /** True only when the client plainly asked for it. The board never confirms anything because of this. */
  clear: boolean;
  why: string;
  question: string;
}

/** A settled card that AI would check first. It stays settled unless the user agrees. */
export interface AiDoubt {
  id: string;
  target: string;
  why: string;
  question: string;
}

/** A sentence the rules could not use, with the question AI suggests. */
export interface AiMissed {
  clause: Clause;
  topic: Topic;
  why: string;
  question: string;
}

export type AiState = { state: "off" } | { state: "reading" } | { state: "failed" } | { state: "limited"; retryAt: number } | { state: "done"; points: AiPoint[] };

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/** A question may be sent to a client, so it has to be one plain question with no links or contact details. */
function usableQuestion(text: string): string {
  const question = tidy(text);
  return question.length > 8 && question.length <= 220 && question.endsWith("?") && mask(question) === question ? question : "";
}

/** Reads a model's answer. Anything in the wrong shape, or not quoted from the message, is dropped. */
export function readPoints(answer: unknown, message: string): AiPoint[] | null {
  const points = (answer as { points?: unknown } | null)?.points;
  if (!Array.isArray(points)) return null;
  const good = points.slice(0, 60).flatMap((entry): AiPoint[] => {
    const { quote, topic, clear, why, question } = (entry ?? {}) as Record<string, unknown>;
    if (typeof quote !== "string" || typeof clear !== "boolean" || !TOPICS.includes(topic as Topic)) return [];
    return [{ quote, topic: topic as Topic, clear, why: typeof why === "string" ? tidy(why).slice(0, 200) : "", question: typeof question === "string" ? tidy(question).slice(0, 300) : "" }];
  });
  if (points.length && !good.length) return null;
  return good.filter((point) => point.quote.trim().length > 3 && message.includes(point.quote));
}

const same = (quote: string, text: string) => {
  const [a, b] = [tidy(quote), tidy(mask(text))];
  return a === b || (a.length > 7 && b.includes(a)) || (b.length > 7 && a.includes(b));
};

const rowFor = (point: AiPoint, board: BoardView) => board.sentences.find((view) => same(point.quote, view.text));
/** More than this and AI would bury the questions that matter. */
const MOST = 5;

/**
 * What AI noticed in sentences the rules left unused. The rules have the last word: a sentence they already sorted,
 * a greeting or a point without a usable question is ignored, and what is left can only become an open question.
 */
export function missedBy(points: AiPoint[], board: BoardView): AiMissed[] {
  const found: AiMissed[] = [];
  const normalized = (q: string) => tidy(q).toLowerCase().replace(/[.!?]+$/, "");
  const existing = new Set(board.columns.ask.map(card => normalized(card.question ?? "")));
  for (const point of points) {
    const question = usableQuestion(point.question);
    const unused = rowFor(point, board)?.unused.filter((entry) => entry.reason !== "courtesy" && entry.reason !== "question") ?? [];
    const entry = unused.find((item) => same(point.quote, item.text)) ?? unused[0];
    if (entry && board.columns.ask.some(c => c.title === "Pages and features") &&
        /^(?:(?:we|i) )?(?:need|want)(?: a)? (?:web)?site[.! ]*$/i.test(entry.text.trim())) continue;
    if (!question || existing.has(normalized(question)) || !entry || found.length >= MOST || found.some((item) => item.clause.id === entry.clause.id)) continue;
    existing.add(normalized(question));
    found.push({ clause: entry.clause, topic: point.topic, why: point.why || "It may need something from you.", question });
  }
  return found;
}

/** Settled cards AI would check first. A doubt needs a reason, a question and exactly one card it could be about. */
export function doubtsAbout(points: AiPoint[], board: BoardView): AiDoubt[] {
  const found: AiDoubt[] = [];
  for (const point of points) {
    const question = usableQuestion(point.question);
    const row = rowFor(point, board);
    if (!row || row.unused.length || point.clear || !point.why || !question) continue;
    const settled = row.cards.filter((view) => view.card.topic === point.topic && !view.card.origin && (view.column === "confirmed" || view.column === "provides"));
    if (settled.length === 1 && !found.some((item) => item.target === settled[0].card.id)) found.push({ id: settled[0].card.id, target: settled[0].card.id, why: point.why, question });
  }
  return found;
}

/** One retry for transient failures, never earlier than the server permits. */
export async function askAi(message: string, projectType: ProjectType, signal: AbortSignal): Promise<AiPoint[] | { retryAt: number } | null> {
  const masked = mask(message);
  const body = JSON.stringify({ consent: true, message: masked, projectType });
  for (let attempt = 0; attempt < 2 && !signal.aborted; attempt++) {
    let delay = 750;
    try {
      const response = await fetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" }, body,
        signal: AbortSignal.any([signal, AbortSignal.timeout(24_000)]),
      });
      if (response.ok) {
        const points = readPoints(await response.json(), masked);
        if (points) return points;
      } else {
        if (![408, 429, 500, 502, 503, 504].includes(response.status)) return null;
        const wait = response.headers.get("Retry-After");
        if (wait) delay = Math.max(delay, /^\d+$/.test(wait) ? Number(wait) * 1000 : Date.parse(wait) - Date.now());
        if (response.status === 429 && (!wait || attempt || delay > 5000 || !Number.isFinite(delay))) {
          return { retryAt: Date.now() + (wait && Number.isFinite(delay) ? delay : 60_000) };
        }
        if (!Number.isFinite(delay) || delay > 5000) return null;
      }
    } catch {
      if (signal.aborted) return null;
    }
    if (attempt === 0 && !signal.aborted) {
      await new Promise<void>(resolve => {
        function finish() {
          clearTimeout(timer);
          signal.removeEventListener("abort", finish);
          resolve();
        }
        const timer = setTimeout(finish, delay);
        signal.addEventListener("abort", finish, { once: true });
      });
    }
  }
  return null;
}
