import { checkEdit, checkMove, cleanDraft } from "./check";
import { contextLine, voice, type Voice } from "./client";
import { LABEL } from "./copy";
import { QUESTION_LIMIT, reviewMessage } from "./review";
import { templateMissingCards, type ProjectType } from "./templates";
import { lowerFirst, slice, upperFirst } from "./text";
import type { Card, Clause, Column, Finding, Label, Reading, Review, Sentence, UnusedReason } from "./types";

interface Change {
  text?: string;
  question?: string;
  /** Kept as our idea: the wording stays, under our name. */
  idea?: boolean;
  /** Raised with the client by the user. */
  asked?: boolean;
  /** Pulled into the Ask column to double-check. */
  toAsk?: boolean;
  /** Answer pasted from the client's reply. */
  reply?: {
    text: string;
    quote: string;
    column: Column;
    reading: Reading;
    note?: string;
  };
}

export interface Notice {
  tone: "asked" | "idea" | "plain";
  text: string;
  cardId?: string;
  offerQuestions?: boolean;
  undo?: boolean;
}

export interface VersionSnapshot {
  version: number;
  at: string;
  signatures: Record<string, string>;
  cardCount: number;
}

export interface Board {
  review: Review;
  projectType?: ProjectType;
  client: string | null;
  person: boolean;
  changes: Record<string, Change>;
  added: Card[];
  removed: string[];
  /** Clause ids the user added as project background. */
  context: string[];
  blocked: { cardId: string; reason: string; idea?: boolean } | null;
  notice: Notice | null;
  before: Board | null;
  signedOff?: VersionSnapshot | null;
  versions?: VersionSnapshot[];
}

export type Action =
  | { type: "sort"; message: string; projectType?: ProjectType }
  | { type: "edit"; id: string; text: string; question?: string }
  | { type: "undoEdit"; id: string }
  | { type: "ask"; id: string }
  | { type: "keepIdea"; id: string }
  | { type: "move"; id: string; to: Column }
  | { type: "remove"; id: string }
  | { type: "restore"; ids: string[] }
  | { type: "addContext"; clauseId: string }
  | { type: "removeContext"; clauseId: string }
  | { type: "askAbout"; clauseId: string }
  | { type: "rename"; name: string }
  | { type: "applyReplies"; updates: { cardId: string; title: string; quote: string; column: Column; reading: Reading; note?: string }[] }
  | { type: "lockVersion"; at?: string }
  | { type: "dismiss" }
  | { type: "undoLast" };

export const newBoard = (message: string, projectType: ProjectType = "website"): Board => {
  const review = reviewMessage(message);
  const extra = templateMissingCards(message, projectType);
  return {
    review: extra.length ? { ...review, cards: [...review.cards, ...extra] } : review,
    projectType,
    client: review.client,
    person: review.person,
    changes: {},
    added: [],
    removed: [],
    context: [],
    blocked: null,
    notice: null,
    before: null,
  };
};

export interface Tag {
  tone: Label | "job" | "limit";
  text: string;
}

export interface CardView {
  card: Card;
  title: string;
  label: Label;
  /** Shown only when it says more than the column heading does. */
  tag: Tag | null;
  column: Column;
  finding: Finding | null;
  quotes: string[];
  note?: string;
  question?: string;
  /** Position in the client's question list. Null when the list is already full. */
  number: number | null;
  asked: boolean;
  edited: boolean;
  onChecklist: boolean;
}

export interface SentenceView {
  sentence: Sentence;
  text: string;
  cards: CardView[];
  unused: { clause: Clause; text: string; reason: UnusedReason }[];
  context: { clause: Clause; text: string; line: string }[];
  removed: Card[];
}

export interface BoardView {
  voice: Voice;
  greeting: string;
  cards: CardView[];
  columns: Record<Column, CardView[]>;
  sentences: SentenceView[];
  context: { clauseId: string; quote: string; line: string }[];
  questions: CardView[];
  checklist: CardView[];
  /** Sentences still waiting for a decision. Greetings are shown but not counted. */
  waiting: number;
  /** Card IDs added, edited, moved or removed since the last locked sign-off version. */
  changedSinceSignOff: string[];
}

function tagFor(card: Card, label: Label, words: Voice): Tag | null {
  if (label === "exclusion") return null;
  if (label !== "confirmed") return { tone: label, text: LABEL[label] };
  if (card.home === "provides") return { tone: "job", text: words.job };
  if (card.topic === "budget") return { tone: "limit", text: "Limit, not a task" };
  if (card.topic === "deadline") return { tone: "limit", text: "Date, not a task" };
  return null;
}

const allCards = (board: Board) => [...board.review.cards, ...board.added];
const findCard = (board: Board, id: string) => allCards(board).find((card) => card.id === id);

/** Everything on screen and in every copy comes from here, so they cannot disagree. */
export function viewBoard(board: Board): BoardView {
  const { review } = board;
  const words = voice(board.client);
  const gone = new Set(board.removed);

  const cards = allCards(board)
    .filter((card) => !gone.has(card.id))
    .map((card): CardView => {
      const change = board.changes[card.id] ?? {};
      const baseTitle = change.reply?.text ?? card.title;
      const title = change.text ?? baseTitle;
      const own = card.origin === "idea" || card.origin === "asked";
      const finding = own || change.text === undefined ? null : checkEdit(card, change.text, review.message, words);
      const reading = change.reply?.reading ?? card.reading;
      const label: Label =
        card.origin === "idea" ? "proposed" : card.origin === "asked" ? "asking" : card.origin === "manual" && !finding ? "check"
        : finding ? (change.idea ? "proposed" : finding.level)
        : change.toAsk ? "asking" : reading;
      const column: Column = change.toAsk ? "ask" : (change.reply?.column ?? card.home);
      const quotes = [...card.evidence.map((span) => slice(review.message, span)), ...(change.reply ? [change.reply.quote] : [])];
      const deliverable = card.deliverable || (Boolean(change.reply) && (card.topic === "feature" || card.topic === "scope"));
      return {
        card, title, label, column, quotes, tag: tagFor(card, label, words),
        finding: label === "review" || label === "check" ? finding : null,
        note: change.reply?.note ?? card.note,
        question: column === "ask" ? change.question || card.question || `Just to confirm: is “${lowerFirst(title)}” right?` : undefined,
        number: null,
        asked: Boolean(change.asked) && !finding && column === "ask",
        edited: change.text !== undefined && change.text !== baseTitle,
        onChecklist: deliverable && column === "confirmed" && label === "confirmed",
      };
    });

  const ask = cards.filter((view) => view.column === "ask").sort((a, b) => order(a) - order(b));
  const first = new Set([...ask].sort((a, b) => Number(raised(b)) - Number(raised(a))).slice(0, QUESTION_LIMIT));
  const questions = ask.filter((view) => first.has(view));
  questions.forEach((view, index) => (view.number = index + 1));

  const columns: Record<Column, CardView[]> = {
    confirmed: cards.filter((view) => view.column === "confirmed"),
    provides: cards.filter((view) => view.column === "provides"),
    ask: [...questions, ...ask.filter((view) => !first.has(view))],
    excluded: cards.filter((view) => view.column === "excluded"),
  };

  const within = (span: { start: number; end: number }, outer: { start: number; end: number }) => span.start >= outer.start && span.end <= outer.end;
  const line = (clause: Clause) => contextLine(slice(review.message, clause), board.client);
  const sentences = review.sentences.map((sentence): SentenceView => {
    const touching = (card: Card) => card.evidence.some((span) => within(span, sentence));
    const left = sentence.clauses.filter((clause) => review.unused[clause.id]);
    return {
      sentence,
      text: slice(review.message, sentence),
      cards: cards.filter((view) => touching(view.card)),
      unused: left
        .filter((clause) => !board.context.includes(clause.id) && !cards.some((view) => view.card.origin === "manual" && view.card.evidence.some((span) => within(span, clause))))
        .map((clause) => ({ clause, text: slice(review.message, clause), reason: review.unused[clause.id] })),
      context: left.filter((clause) => board.context.includes(clause.id)).map((clause) => ({ clause, text: slice(review.message, clause), line: line(clause) })),
      removed: review.cards.filter((card) => gone.has(card.id) && touching(card)),
    };
  });

  const changedSinceSignOff: string[] = [];
  if (board.signedOff) {
    const prev = board.signedOff.signatures;
    const seen = new Set<string>();
    for (const view of cards) {
      seen.add(view.card.id);
      if (prev[view.card.id] !== cardSignature(view)) changedSinceSignOff.push(view.card.id);
    }
    for (const id of Object.keys(prev)) {
      if (!seen.has(id)) changedSinceSignOff.push(id);
    }
  }

  return {
    voice: words,
    greeting: board.client ? `Hi ${board.client}${board.person ? "" : " team"},` : "Hi,",
    cards, columns, sentences, questions,
    context: sentences.flatMap((view) => view.context.map(({ clause, text, line: said }) => ({ clauseId: clause.id, quote: text, line: said }))),
    checklist: cards.filter((view) => view.onChecklist),
    waiting: sentences.filter((view) => view.unused.some((entry) => entry.reason !== "courtesy") || (view.removed.length > 0 && !view.cards.length)).length,
    changedSinceSignOff,
  };
}

const cardSignature = (view: CardView) => `${view.column}|${view.label}|${view.title}|${view.question ?? ""}`;

const order = (view: CardView) => (view.card.home === "ask" ? view.card.rank : 5);
const raised = (view: CardView) => view.asked || view.label === "asking" || Boolean(view.card.origin);

const patch = (board: Board, id: string, change: Change): Board => ({ ...board, changes: { ...board.changes, [id]: { ...board.changes[id], ...change } } });
const settle = (board: Board): Board => ({ ...board, blocked: null, notice: null });

function addCard(board: Board, card: Omit<Card, "id">): { board: Board; id: string } {
  const same = board.added.find((other) => other.origin === card.origin && other.title.toLowerCase() === card.title.toLowerCase() && !board.removed.includes(other.id));
  if (same) return { board, id: same.id };
  const id = `added${board.added.length + 1}`;
  return { board: { ...board, added: [...board.added, { ...card, id }] }, id };
}

function takeOut(board: Board, id: string, how: "ask" | "idea"): Board {
  const card = findCard(board, id);
  if (!card) return board;
  const words = voice(board.client);
  const text = board.changes[id]?.text ?? card.title;
  let next = settle(board);
  let target = id;
  if (card.home === "ask" && !card.origin) {
    next = patch(next, id, how === "ask" ? { text: undefined, idea: false, asked: true } : { idea: true, asked: false });
  } else if (card.origin) {
    next = patch(next, id, { asked: how === "ask" });
  } else {
    // Agreed wording goes back where it was. The new wording gets a card of its own.
    next = patch(next, id, { text: undefined, idea: false });
    const quote = card.evidence.map((span) => slice(board.review.message, span)).join(" ");
    const made = addCard(next, {
      topic: card.topic, home: "ask", reading: "unclear", title: text, evidence: card.evidence, rank: 2, deliverable: false,
      origin: how === "ask" ? "asked" : "idea",
      question: how === "ask" ? `You wrote “${quote.replace(/[.\s]+$/, "")}”. Did you also mean “${lowerFirst(text)}”?` : `We could also offer “${lowerFirst(text)}”. Would you like that?`,
    });
    next = made.board;
    target = made.id;
  }
  const number = viewBoard(next).questions.find((view) => view.card.id === target)?.number;
  const name = lowerFirst((how === "ask" && card.home === "ask" ? card.title : text).replace(/, maybe(?: later)?$/, ""));
  return {
    ...next,
    notice:
      how === "ask"
        ? { tone: "asked", cardId: target, offerQuestions: true, text: `“${upperFirst(name)}” is in question ${number ?? "list"}. It stays off the checklist until ${words.inline} confirms. Nothing was sent.` }
        : { tone: "idea", cardId: target, text: `Kept as your idea. It copies as [Proposed by us], never as ${words.possessive} request, and stays off the checklist.` },
  };
}

export function boardReducer(board: Board | null, action: Action): Board | null {
  if (action.type === "sort") return newBoard(action.message, action.projectType);
  if (!board) return board;
  const words = voice(board.client);
  switch (action.type) {
    case "edit": {
      const card = findCard(board, action.id);
      if (!card) return board;
      const text = cleanDraft(action.text);
      const change: Change = { text: text && text !== card.title ? text : undefined };
      if (action.question !== undefined) {
        const question = action.question.trim();
        change.question = question && question !== card.question ? question : undefined;
      }
      if (change.text === undefined) change.idea = false;
      return patch(settle(board), action.id, change);
    }
    case "undoEdit":
      return patch(settle(board), action.id, { text: undefined, idea: false });
    case "ask":
      return takeOut(board, action.id, "ask");
    case "keepIdea":
      return takeOut(board, action.id, "idea");
    case "move": {
      const card = findCard(board, action.id);
      const current = viewBoard(board).cards.find((view) => view.card.id === action.id);
      if (!card || !current || current.column === action.to) return settle(board);
      if (current.finding) {
        return action.to === "ask" ? takeOut(board, action.id, "ask") : { ...settle(board), blocked: { cardId: card.id, reason: `Settle the edit first. ${current.finding.reason}` } };
      }
      const result = checkMove(card, action.to, board.review.message, words);
      if (!result.allowed) return { ...settle(board), blocked: { cardId: card.id, reason: result.reason ?? "", idea: action.to === "confirmed" && !card.origin } };
      const names: Record<Column, string> = { confirmed: "Confirmed", provides: words.provides, ask: words.ask, excluded: "Not included" };
      return {
        ...patch(settle(board), card.id, { toAsk: action.to === "ask" && (board.changes[card.id]?.reply?.column ?? card.home) !== "ask" }),
        notice: { tone: "plain", cardId: card.id, undo: true, text: `Moved “${current.title}” to ${names[action.to]}.${action.to === "ask" && card.deliverable ? " It’s off the checklist for now." : ""}` },
        before: { ...board, before: null },
      };
    }
    case "remove": {
      const card = findCard(board, action.id);
      if (!card) return board;
      const title = board.changes[card.id]?.text ?? board.changes[card.id]?.reply?.text ?? card.title;
      return {
        ...settle(board), removed: [...board.removed, card.id], before: { ...board, before: null },
        notice: { tone: "plain", undo: true, text: `Took “${title}” off the board.${card.evidence.length ? ` ${words.possessiveStart} words are still in the message list.` : ""}` },
      };
    }
    case "restore":
      return { ...settle(board), removed: board.removed.filter((id) => !action.ids.includes(id)) };
    case "addContext":
      return { ...settle(board), context: [...board.context.filter((id) => id !== action.clauseId), action.clauseId] };
    case "removeContext":
      return { ...settle(board), context: board.context.filter((id) => id !== action.clauseId) };
    case "askAbout": {
      const clause = board.review.sentences.flatMap((sentence) => sentence.clauses).find((entry) => entry.id === action.clauseId);
      if (!clause) return board;
      const quote = slice(board.review.message, clause).replace(/[\s.]+$/, "");
      const made = addCard(settle(board), {
        topic: "feature", home: "ask", reading: "unclear", title: upperFirst(quote), evidence: [{ start: clause.start, end: clause.end }], rank: 2, deliverable: false, origin: "manual",
        question: `You wrote “${quote}”. What should that mean for the site?`,
      });
      return { ...made.board, notice: { tone: "asked", cardId: made.id, offerQuestions: true, text: `Added to your questions. It stays off the checklist until ${words.inline} answers. Nothing was sent.` } };
    }
    case "rename": {
      const name = action.name.replace(/\s+/g, " ").trim().slice(0, 40);
      return { ...board, client: name || null, person: name === board.review.client ? board.review.person : true };
    }
    case "applyReplies": {
      if (!action.updates.length) return settle(board);
      let next = settle(board);
      for (const update of action.updates) {
        if (!findCard(next, update.cardId)) continue;
        next = patch(next, update.cardId, {
          text: undefined,
          idea: false,
          asked: false,
          toAsk: false,
          reply: {
            text: update.title,
            quote: update.quote,
            column: update.column,
            reading: update.reading,
            note: update.note,
          },
        });
      }
      const count = action.updates.length;
      return {
        ...next,
        before: { ...board, before: null },
        notice: {
          tone: "plain",
          undo: true,
          text: `Updated ${count} ${count === 1 ? "card" : "cards"} from ${words.possessive} ${count === 1 ? "reply" : "replies"}.`,
        },
      };
    }
    case "lockVersion": {
      const current = viewBoard(board);
      const version = (board.versions?.length ?? 0) + 1;
      const signatures: Record<string, string> = {};
      for (const view of current.cards) signatures[view.card.id] = cardSignature(view);
      const snapshot: VersionSnapshot = {
        version,
        at: action.at ?? new Date().toISOString(),
        signatures,
        cardCount: current.cards.length,
      };
      return {
        ...settle(board),
        signedOff: snapshot,
        versions: [...(board.versions ?? []), snapshot],
        notice: {
          tone: "asked",
          text: `Locked version v${version} (${snapshot.cardCount} cards). Any future edit will be flagged for fresh sign-off.`,
        },
      };
    }
    case "dismiss":
      return settle(board);
    case "undoLast":
      return board.before ? { ...board.before, notice: null, blocked: null } : board;
  }
}
