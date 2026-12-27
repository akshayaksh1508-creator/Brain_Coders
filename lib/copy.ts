import type { BoardView, CardView } from "./board";
import { lowerFirst } from "./text";
import type { Label } from "./types";

export type CopyKind = "brief" | "checklist" | "questions" | "everything";

export const LABEL: Record<Label, string> = {
  confirmed: "Confirmed", exclusion: "Confirmed exclusion", unclear: "Unclear", missing: "Missing",
  review: "Needs review", check: "Check this", proposed: "Proposed by us", asking: "Ask the client",
};

const stop = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);
const quoted = (view: CardView) => view.quotes.map((quote) => `“${quote.replace(/\s+/g, " ")}”`).join(" and ");

/** A title from the Not included column, worded so that it still says no when it stands alone. */
export function ruledOut(title: string): string {
  if (/^(?:no|not|don['’]t|do not|never|without)\b|(?:n['’]t|not|cannot)\b/i.test(title)) return title;
  return `${/^(?:add|take|accept|let|allow|show|use|build|make|include|offer|sell|send|write|put|create|design|give|set up)\b/i.test(title) ? "Don’t" : "No"} ${lowerFirst(title)}`;
}

function statement(view: CardView, board: BoardView): string {
  const { voice } = board;
  if (view.label === "exclusion" || (view.label === "asking" && view.reading === "exclusion")) return ruledOut(view.title);
  if (view.label === "confirmed" && view.column === "provides" && /^(?:The |Photos?$|Images?$|Scripts?$|Footage$|Videos?$|Clips?$|Logo$|Subtitles?$|Captions?$|Translations?$|Text$|Copy$|Music$|Audio$)/.test(view.title)) return `${voice.subject} provides ${lowerFirst(view.title)}`;
  return view.title;
}

/** One card as one line that still makes sense when it is forwarded alone. */
export function copyLine(view: CardView, board: BoardView): string {
  const { voice } = board;
  const parts = [stop(statement(view, board))];
  if (view.label === "review") parts.push(`${voice.subject} hasn’t agreed to this.`);
  if (view.label === "proposed") parts.push("Our idea.");
  parts.push(view.quotes.length ? `${voice.wrote} ${quoted(view)}` : `${voice.notMentioned}.`);
  return `[${LABEL[view.label]}] ${parts.join(" ")}`;
}

/** The label and the wording, without the quote. */
const shortLine = (view: CardView, board: BoardView) => `[${LABEL[view.label]}] ${statement(view, board)}`;

const contextLines = (board: BoardView) => board.context.map((entry) =>
  entry.line === entry.quote.trim() ? `[Project context] ${board.voice.wrote} “${entry.quote}”` : `[Project context] ${entry.line} ${board.voice.wrote} “${entry.quote}”`);

const cardLines = (board: BoardView) =>
  [...board.columns.confirmed, ...board.columns.provides, ...board.columns.ask, ...board.columns.excluded].map((view) => copyLine(view, board));

const checklistLines = (board: BoardView) => board.checklist.map((view) => `[Confirmed] ${view.title}`);

function questionLines(board: BoardView): string[] {
  const { questions, greeting } = board;
  if (!questions.length) return [];
  const intro = `${questions.length === 1 ? "one quick question" : "a few quick questions"} so I can quote ${board.voice.work} properly:`;
  return [`${greeting} ${intro}`, ...questions.map((view, index) => `${index + 1}. ${view.question}`), "Thanks!"];
}

export interface CopyBlock {
  heading?: string;
  lines: string[];
}

/** The exact blocks shown in the preview and written to the clipboard. */
export function copyBlocks(kind: CopyKind, board: BoardView): CopyBlock[] {
  if (kind === "brief") return [{ lines: [...contextLines(board), ...cardLines(board)] }];
  if (kind === "checklist") return [{ lines: checklistLines(board) }];
  if (kind === "questions") return [{ lines: questionLines(board) }];
  const checklist = checklistLines(board);
  const tbc = board.columns.ask.map((view) => shortLine(view, board));
  return [
    { heading: "Brief", lines: [...contextLines(board), ...cardLines(board)] },
    { heading: "Checklist", lines: checklist.length ? checklist : ["Nothing is confirmed yet."] },
    ...(tbc.length ? [{ heading: "To be confirmed", lines: tbc }] : []),
    ...(board.questions.length ? [{ heading: `Questions for ${board.voice.inline}`, lines: questionLines(board) }] : []),
  ];
}

/** Export the board as a clean Markdown document keeping every label and open decision visible. */
export function boardToMarkdown(board: BoardView): string {
  const sections: string[] = [`# ${board.voice.project}`, ""];
  const agreed = board.columns.confirmed.filter((view) => !view.onChecklist);
  if (board.context.length) {
    sections.push("## Project context", ...contextLines(board).map((line) => `- ${line}`), "");
  }
  sections.push(
    "## Confirmed checklist",
    ...(board.checklist.length ? board.checklist.map((view) => `- [ ] [Confirmed] ${view.title}`) : ["- Nothing is confirmed yet."]),
    "",
  );
  if (agreed.length) {
    sections.push("## Not on the checklist", ...agreed.map((view) => `- ${copyLine(view, board)}`), "");
  }
  if (board.columns.provides.length) {
    sections.push(`## ${board.voice.provides}`, ...board.columns.provides.map((view) => `- ${copyLine(view, board)}`), "");
  }
  if (board.columns.excluded.length) {
    sections.push("## Not included", ...board.columns.excluded.map((view) => `- ${copyLine(view, board)}`), "");
  }
  if (board.columns.ask.length) {
    sections.push("## To be confirmed", ...board.columns.ask.map((view) => `- ${copyLine(view, board)}`), "");
  }
  if (board.questions.length) {
    sections.push(`## Questions for ${board.voice.inline}`, ...questionLines(board), "");
  }
  return sections.join("\n").trim() + "\n";
}

export const blocksToText = (blocks: CopyBlock[]) =>
  blocks.map((block) => [...(block.heading ? [block.heading] : []), ...block.lines].join("\n")).join("\n\n");

export const copyText = (kind: CopyKind, board: BoardView) => blocksToText(copyBlocks(kind, board));

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const plural = count;

function list(names: string[]): string {
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
}

export interface CopyOption {
  kind: CopyKind;
  title: string;
  about: string;
  done: string;
  empty: boolean;
}

export function copyOptions(board: BoardView): CopyOption[] {
  const { voice, checklist, questions, cards, context } = board;
  const pages = checklist.length > 0 && checklist.every((view) => /\bpage$/i.test(view.title));
  const names = list(checklist.map((view) => lowerFirst(pages ? view.title.replace(/ page$/i, "") : view.title)));
  const start = context.length ? "Project context and " : "";
  const has = (label: Label) => cards.some((view) => view.label === label);
  const extra = has("review") ? " Flagged cards copy as [Needs review]." : has("proposed") ? " Your ideas copy as [Proposed by us]." : board.waiting ? " Sentences you haven’t used are left out." : "";
  const left = [board.columns.provides.length ? `what ${voice.inline} provides` : "", board.columns.excluded.length ? "what’s ruled out" : "", "anything still open"].filter(Boolean);
  return [
    { kind: "brief", title: "Brief", about: `${start}${count(cards.length, "line")}, each starting with its label`, done: `${start}${count(cards.length, "line")}, each starting with its label.${extra}`, empty: !cards.length && !context.length },
    { kind: "checklist", title: "Checklist", about: checklist.length ? `The ${count(checklist.length, pages ? "page" : "item")} to quote: ${names}` : "Nothing is confirmed yet, so there’s nothing to quote", done: `Only confirmed deliverables, for your quote. It leaves out ${list(left)}.`, empty: !checklist.length },
    { kind: "questions", title: "Questions", about: questions.length ? `${count(questions.length, "numbered question")} as a friendly message, no labels` : "No open questions", done: `Written for ${voice.inline} to read, so there are no labels. Paste it into your reply.`, empty: !questions.length },
    { kind: "everything", title: "Everything", about: "Brief, checklist and questions together", done: "Brief, checklist and questions in one paste. Labels on brief lines, none on the questions.", empty: !cards.length },
  ];
}
