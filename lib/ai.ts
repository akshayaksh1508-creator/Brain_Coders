import { mask } from "./mask";
import type { BoardView } from "./board";
import type { ProjectType } from "./templates";
import type { Topic } from "./types";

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

/** Advice shown beside the message. It changes nothing until the user acts on it. */
export interface AiHint {
  id: string;
  /** "missed" is about an unused clause. "doubt" is about a card the rules settled. */
  kind: "missed" | "doubt";
  target: string;
  why: string;
  question: string;
}

export type AiState = { state: "off" } | { state: "reading" } | { state: "failed" } | { state: "done"; points: AiPoint[] };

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

/**
 * Turns the model's points into advice about the board as it stands now. A hint goes away by itself
 * once its clause is used or its card is no longer settled.
 */
export function hintsFor(points: AiPoint[], board: BoardView): AiHint[] {
  const hints: AiHint[] = [];
  const add = (hint: Omit<AiHint, "id">) => {
    const id = `${hint.kind}:${hint.target}`;
    if (!hints.some((entry) => entry.id === id)) hints.push({ ...hint, id });
  };
  for (const point of points) {
    const question = usableQuestion(point.question);
    const row = board.sentences.find((view) => same(point.quote, view.text));
    if (!row) continue;
    const unused = row.unused.filter((entry) => entry.reason !== "courtesy" && entry.reason !== "question");
    const clause = unused.find((entry) => same(point.quote, entry.text)) ?? unused[0];
    if (clause) {
      add({ kind: "missed", target: clause.clause.id, why: point.why || "The client seems to ask for something here.", question });
      continue;
    }
    // A doubt needs a reason and exactly one card it could be about. Otherwise it is only noise.
    const settled = row.cards.filter((view) => view.card.topic === point.topic && !view.card.origin && (view.column === "confirmed" || view.column === "provides"));
    if (!point.clear && point.why && question && settled.length === 1) add({ kind: "doubt", target: settled[0].card.id, why: point.why, question });
  }
  return hints;
}

/** Sends a masked copy. Null means there was no answer, and the board carries on without it. */
export async function askAi(message: string, projectType: ProjectType, signal: AbortSignal): Promise<AiPoint[] | null> {
  try {
    const masked = mask(message);
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true, message: masked, projectType }),
      signal,
    });
    return response.ok ? readPoints(await response.json(), masked) : null;
  } catch {
    return null;
  }
}
