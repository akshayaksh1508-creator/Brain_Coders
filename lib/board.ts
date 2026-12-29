import { capture, readDecision, selections, type Decision, type Item } from "./agreement";
import { missedBy, type AiPoint } from "./ai";
import { interpretReply, type Answer } from "./answers";
import { checkEdit, checkMove, cleanDraft } from "./check";
import { contextLine, voice, type Voice } from "./client";
import { LABEL, ruledOut } from "./copy";
import { QUESTION_LIMIT, reviewMessage } from "./review";
import { projectReview, type ProjectType } from "./templates";
import { lowerFirst, slice, upperFirst, withoutLabels } from "./text";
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
  /** What the client's pasted reply settled, and the replies it rests on. */
  reply?: Answer & { quotes: string[] };
}

export interface Notice {
  tone: "asked" | "idea" | "plain";
  text: string;
  cardId?: string;
  offerQuestions?: boolean;
  undo?: boolean;
}

export interface VersionSnapshot {
  key: string;
  items: Item[];
  project: string;
  background: string[];
  response?: Decision;
  receivedAt?: string;
  version: number;
  at: string;
  signatures: Record<string, string>;
  cardCount: number;
}

export interface Board {
  projectId?: string;
  review: Review;
  projectType?: ProjectType;
  client: string | null;
  person: boolean;
  changes: Record<string, Change>;
  added: Card[];
  removed: string[];
  /** Clause ids the user added as project background. */
  context: string[];
  /**
   * The questions as the client was last sent them. A numbered reply counts in this list, and a yes
   * settles this wording, not one that was edited afterwards.
   */
  sent?: { id: string; wording?: string }[];
  /** AI suggestions the user turned down: a clause id for a missed sentence, a card id for a doubt. */
  dismissed?: string[];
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
  | { type: "askAbout"; clauseId: string; question?: string }
  /** Puts one thing AI noticed on the board as an open question. The user picks it, and it can't settle a card. */
  | { type: "acceptAi"; points: AiPoint[]; clauseId: string }
  | { type: "dismissAi"; id: string }
  /** Moves a settled card back to the questions with wording the user chose to accept. */
  | { type: "doubt"; id: string; question: string }
  | { type: "rename"; name: string }
  | { type: "questionsCopied" }
  | { type: "applyReplies"; updates: { cardId: string; quote: string; column: Column }[] }
  | { type: "lockVersion"; at?: string; key?: string }
  | { type: "closeProject" }
  | { type: "openProject"; board: Board }
  | { type: "saveProject"; id: string }
  | { type: "importDecision"; raw: string; at: string }
  | { type: "dismiss" }
  | { type: "undoLast" };

export const newBoard = (message: string, projectType: ProjectType = "website"): Board => {
  const review = reviewMessage(message);
  return {
    review: projectReview(review, projectType),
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
  /** The column and reading the client's words support, counting their replies. */
  home: Column;
  reading: Reading;
  /** The wording the client was asked about. An edit they haven't seen isn't part of it. */
  wording: string;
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
  /** Card IDs in the order the client was last sent them. Empty until the questions are copied. */
  sent: string[];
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
  if (!card.deliverable) return { tone: "limit", text: "Detail, not a task" };
  return null;
}

const allCards = (board: Board) => [...board.review.cards, ...board.added];
const findCard = (board: Board, id: string) => allCards(board).find((card) => card.id === id);
const voiceFor = (board: Board) => voice(board.client, board.projectType);

/** The card as it stands now. A clear reply settles it, an unclear one keeps it open. */
function standing(card: Card, { reply, idea, asked, text }: Change): Card {
  if (reply && reply.column !== "ask") {
    return {
      ...card, title: reply.title, home: reply.column, reading: reply.reading, origin: undefined, hedge: undefined, note: undefined, question: undefined,
      deliverable: card.deliverable || ["feature", "scope", "content"].includes(card.topic),
    };
  }
  // A sentence added by hand becomes our idea or a question about our wording once the user says which.
  const origin = card.origin === "manual" ? (idea ? "idea" : asked && text !== undefined ? "asked" : "manual") : card.origin;
  return { ...card, origin, ...(reply && { home: "ask" as const, reading: "unclear" as const, note: reply.note }) };
}

const quotesFor = (board: Board, card: Card) => [
  ...card.evidence.map((span) => slice(board.review.message, span)), ...(card.answer ? [card.answer] : []), ...(board.changes[card.id]?.reply?.quotes ?? []),
];
const repliesFor = (board: Board, card: Card) => quotesFor(board, card).slice(card.evidence.length);

/** What to ask about a card that brings no question of its own. */
function ownQuestion(card: Card, title: string, quotes: string[], words: Voice): string {
  const said = (card.answer ? [card.answer] : quotes).map((quote) => `“${quote.replace(/[\s.]+$/, "")}”`).join(" and ");
  if (card.origin === "asked") return `You wrote ${said}. Did you also mean “${lowerFirst(title)}”?`;
  if (card.origin === "idea") return `We could also offer “${lowerFirst(title)}”. Would you like that?`;
  if (card.origin === "manual" || card.origin === "ai") return `You wrote ${said}. What should that mean for ${words.work}?`;
  return `Just to confirm: is “${lowerFirst(title)}” right?`;
}

/** Everything on screen and in every copy comes from here, so they cannot disagree. */
export function viewBoard(board: Board): BoardView {
  const { review } = board;
  const words = voiceFor(board);
  const gone = new Set(board.removed);

  const cards = allCards(board)
    .filter((card) => !gone.has(card.id))
    .map((card): CardView => {
      const change = board.changes[card.id] ?? {};
      const now = standing(card, change);
      const title = change.text ?? now.title;
      const quotes = quotesFor(board, card);
      const own = now.origin === "idea" || now.origin === "asked";
      const finding = own || change.text === undefined ? null : checkEdit(now, change.text, review.message, words, repliesFor(board, card));
      const label: Label =
        now.origin === "idea" ? "proposed" : now.origin === "asked" ? "asking"
        : finding ? (change.idea ? "proposed" : finding.level)
        : now.origin === "manual" ? "check"
        : change.toAsk ? "asking" : now.reading;
      const column: Column = change.toAsk ? "ask" : now.home;
      const wording = (now.origin && now.origin !== "ai") || (now.home !== "ask" && !finding) ? title : now.title;
      const ruled = !now.origin && card.reading === "exclusion" || now.reading === "exclusion";
      return {
        card, title, label, column, quotes, home: now.home, reading: now.reading, tag: tagFor(now, label, words),
        wording: board.sent?.find((entry) => entry.id === card.id)?.wording ?? wording,
        finding: label === "review" || label === "check" ? finding : null,
        note: now.note,
        question: column === "ask" ? change.question || now.question || ownQuestion(now, ruled ? ruledOut(wording) : wording, quotes, words) : undefined,
        number: null,
        asked: Boolean(change.asked) && !finding && column === "ask",
        edited: change.text !== undefined && change.text !== now.title,
        onChecklist: now.deliverable && column === "confirmed" && label === "confirmed",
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
        .filter((clause) => !board.context.includes(clause.id) && !cards.some((view) => (view.card.origin === "manual" || view.card.origin === "ai") && view.card.evidence.some((span) => within(span, clause))))
        .map((clause) => ({ clause, text: slice(review.message, clause), reason: review.unused[clause.id] })),
      context: left.filter((clause) => board.context.includes(clause.id)).map((clause) => ({ clause, text: slice(review.message, clause), line: line(clause) })),
      removed: review.cards.filter((card) => gone.has(card.id) && touching(card)),
    };
  });

  const changedSinceSignOff: string[] = [];
  if (board.signedOff) {
    if (board.signedOff.project !== words.project) changedSinceSignOff.push("project");
    if (JSON.stringify(board.context)!==JSON.stringify(board.signedOff.background)) changedSinceSignOff.push("background");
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
    sent: (board.sent ?? []).map((entry) => entry.id),
    context: sentences.flatMap((view) => view.context.map(({ clause, text, line: said }) => ({ clauseId: clause.id, quote: text, line: said }))),
    checklist: cards.filter((view) => view.onChecklist),
    waiting: sentences.filter((view) => view.unused.some((entry) => entry.reason !== "courtesy") || (view.removed.length > 0 && !view.cards.length)).length,
    changedSinceSignOff,
  };
}

const cardSignature = (view: CardView) => JSON.stringify(capture(view));

/** A new version needs something new in it: a change, or a client's answer to the last one. */
export const canLock = (board: Board, view: BoardView) => !board.signedOff || Boolean(board.signedOff.response) || view.changedSinceSignOff.length > 0;

const order = (view: CardView) => (view.card.home === "ask" ? view.card.rank : 5);
const raised = (view: CardView) => view.asked || view.label === "asking" || Boolean(view.card.origin && view.card.origin !== "ai");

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
  const words = voiceFor(board);
  const change = board.changes[id] ?? {};
  const now = standing(card, change);
  const text = change.text ?? now.title;
  let next = settle(board);
  let target = id;
  if (now.origin && now.origin !== "ai") {
    next = patch(next, id, { asked: how === "ask", ...(card.origin === "manual" && { idea: how === "idea" }) });
  } else if (now.home === "ask") {
    next = patch(next, id, how === "ask" ? { text: undefined, idea: false, asked: true } : { idea: true, asked: false });
  } else {
    // Agreed wording goes back where it was. The new wording gets a card of its own.
    next = patch(next, id, { text: undefined, idea: false });
    const made = addCard(next, {
      topic: card.topic, home: "ask", reading: "unclear", title: text, evidence: card.evidence, rank: 2, deliverable: false,
      origin: how === "ask" ? "asked" : "idea", answer: repliesFor(board, card).join(" ") || undefined,
    });
    next = made.board;
    target = made.id;
  }
  const number = viewBoard(next).questions.find((view) => view.card.id === target)?.number;
  const name = lowerFirst((how === "ask" && !now.origin && now.home === "ask" ? now.title : text).replace(/, maybe(?: later)?$/, ""));
  return {
    ...next,
    notice:
      how === "ask"
        ? { tone: "asked", cardId: target, offerQuestions: true, text: `“${upperFirst(name)}” is in question ${number ?? "list"}. It stays off the checklist until ${words.inline} confirms. Nothing was sent.` }
        : { tone: "idea", cardId: target, text: `Kept as your idea. It copies as [Proposed by us], never as ${words.possessive} request, and stays off the checklist.` },
  };
}

export function boardReducer(board: Board | null, action: Action): Board | null {
  if (action.type === "closeProject") return null;
  if (action.type === "openProject") return action.board;
  if (action.type === "sort") return newBoard(action.message, action.projectType);
  if (!board) return board;
  const words = voiceFor(board);
  const viewOf = (id: string) => viewBoard(board).cards.find((view) => view.card.id === id);
  switch (action.type) {
    case "edit": {
      const card = findCard(board, action.id);
      if (!card) return board;
      const text = cleanDraft(action.text);
      const change: Change = { text: text && text !== standing(card, board.changes[card.id] ?? {}).title ? text : undefined };
      const shown = viewOf(card.id)?.question;
      const question = action.question?.trim();
      // Only a question the user rewrote is kept. The others go on following the card.
      if (shown !== undefined && question !== undefined && question !== shown) change.question = question && question !== card.question ? question : undefined;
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
      const current = viewOf(action.id);
      if (!current || current.column === action.to) return settle(board);
      const { card } = current;
      if (current.finding) {
        return action.to === "ask" ? takeOut(board, action.id, "ask") : { ...settle(board), blocked: { cardId: card.id, reason: `Settle the edit first. ${current.finding.reason}` } };
      }
      const now = standing(card, board.changes[card.id] ?? {});
      const result = checkMove(now, action.to, board.review.message, words, repliesFor(board, card));
      if (!result.allowed) return { ...settle(board), blocked: { cardId: card.id, reason: result.reason ?? "", idea: action.to === "confirmed" && !now.origin } };
      const names: Record<Column, string> = { confirmed: "Confirmed", provides: words.provides, ask: words.ask, excluded: "Not included" };
      return {
        ...patch(settle(board), card.id, { toAsk: action.to === "ask" && now.home !== "ask" }),
        notice: { tone: "plain", cardId: card.id, undo: true, text: `Moved “${current.title}” to ${names[action.to]}.${action.to === "ask" && now.deliverable ? " It’s off the checklist for now." : ""}` },
        before: { ...board, before: null },
      };
    }
    case "acceptAi": {
      const found = missedBy(action.points, viewBoard(board)).find((item) => item.clause.id === action.clauseId);
      if (!found) return board;
      const { clause, topic, why, question } = found;
      const title = upperFirst(slice(board.review.message, clause).replace(/[\s.!]+$/, ""));
      const made = addCard(settle(board), {
        topic, home: "ask", reading: "unclear", title, evidence: [{ start: clause.start, end: clause.end }],
        note: `AI noticed this. ${why}`, question, rank: 5.5, deliverable: false, origin: "ai",
      });
      return {
        ...made.board,
        before: { ...board, before: null },
        notice: { tone: "plain", cardId: made.id, undo: true, text: `Added “${title}” to your questions. Nothing was confirmed.` },
      };
    }
    case "dismissAi":
      return { ...settle(board), dismissed: [...(board.dismissed ?? []).filter((id) => id !== action.id), action.id] };
    case "doubt": {
      const moved = boardReducer(board, { type: "move", id: action.id, to: "ask" });
      return moved?.changes[action.id]?.toAsk && !board.changes[action.id]?.toAsk ? patch(moved, action.id, { question: action.question }) : moved;
    }
    case "remove": {
      const current = viewOf(action.id);
      if (!current) return board;
      const { card, title } = current;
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
        ...(action.question && { question: action.question }),
      });
      return { ...made.board, notice: { tone: "asked", cardId: made.id, offerQuestions: true, text: `Added to your questions. It stays off the checklist until ${words.inline} answers. Nothing was sent.` } };
    }
    case "rename": {
      const name = action.name.replace(/\s+/g, " ").trim().slice(0, 40);
      return { ...board, client: name || null, person: name === board.review.client ? board.review.person : true };
    }
    case "questionsCopied":
      return { ...board, sent: viewBoard(board).questions.map((view) => ({ id: view.card.id, wording: view.wording })) };
    case "applyReplies": {
      const { columns, questions } = viewBoard(board);
      const answers = new Map<string, Answer>();
      let next = settle(board);
      for (const { cardId, quote: pasted, column } of action.updates) {
        const view = columns.ask.find((entry) => entry.card.id === cardId);
        const quote = withoutLabels(pasted).trim();
        // One answer settles one question. A second would quietly replace the first.
        if (!view || !quote || answers.has(cardId)) continue;
        // The client's words decide where the card goes. The user can only choose to keep it open.
        const read = interpretReply(quote, view, words);
        const answer: Answer = column === read.column ? read : { column: "ask", reading: "unclear", title: view.wording, note: `Client replied: “${quote}”` };
        answers.set(cardId, answer);
        const earlier = board.changes[cardId]?.reply;
        const reply = { ...answer, quotes: [...new Set([...(earlier && earlier.column !== "ask" ? earlier.quotes : []), quote])] };
        next = patch(next, cardId, answer.column === "ask" ? { asked: false, toAsk: false, reply } : { text: undefined, question: undefined, idea: false, asked: false, toAsk: false, reply });
      }
      if (!answers.size) return settle(board);
      const settled = [...answers].filter(([, answer]) => answer.column !== "ask").map(([id]) => id);
      const open = answers.size - settled.length;
      return {
        ...next,
        // The numbers still mean the same questions if the rest of the answers come later.
        sent: (board.sent ?? questions.map((view) => ({ id: view.card.id, wording: view.wording }))).map((entry) => (settled.includes(entry.id) ? { id: entry.id } : entry)),
        before: { ...board, before: null },
        notice: {
          tone: "plain",
          undo: true,
          text: `Updated ${answers.size} ${answers.size === 1 ? "card" : "cards"} from ${words.possessive} ${answers.size === 1 ? "reply" : "replies"}.${open ? ` ${open} ${open === 1 ? "question stays" : "questions stay"} open.` : ""}`,
        },
      };
    }
    case "saveProject":
      return {...board, projectId:action.id};
    case "importDecision": {
      const lock = board.signedOff;
      const view = viewBoard(board);
      if (!lock || view.changedSinceSignOff.length || lock.response) return board;
      let response: Decision;
      try { response = readDecision(action.raw,lock); } catch { return board; }
      const updated = {...lock,response,receivedAt:action.at};
      let next:Board = {...settle(board),signedOff:updated,versions:board.versions?.map(v=>v.key===lock.key?updated:v)};
      const updates = Object.entries(response.answers).map(([cardId,quote])=>{
        const card=view.columns.ask.find(c=>c.card.id===cardId)!;
        return {cardId,quote,column:interpretReply(quote,card,view.voice).column};
      });
      if (updates.length) next=boardReducer(next,{type:"applyReplies",updates})!;
      for (const option of selections(response)) {
        // A choice can conflict with an earlier exclusion. Always review its scope before quoting.
        next=addCard(next,{topic:"feature",home:"ask",reading:"unclear",rank:1,deliverable:false,
          title:option.proposedTitle, evidence:[], answer:response.name+" selected "+option.label+" on v"+lock.version,
          question:"Should we include "+option.proposedTitle+" in the revised scope?"}).board;
      }
      return {...next,before:null,notice:{tone:"plain",text:"Response recorded for v"+lock.version+". Review new decisions before quoting."}};
    }
    case "lockVersion": {
      const current = viewBoard(board);
      if (!canLock(board, current)) return settle(board);
      const version = (board.versions?.length ?? 0) + 1;
      const signatures: Record<string, string> = {};
      for (const view of current.cards) signatures[view.card.id] = cardSignature(view);
      const snapshot: VersionSnapshot = {
        version,
        at: action.at ?? new Date().toISOString(),
        signatures,
        key: action.key ?? crypto.randomUUID(),
        items: current.cards.map(capture),
        project:current.voice.project,
        background:[...board.context],
        cardCount: current.cards.length,
      };
      return {
        ...settle(board),
        signedOff: snapshot,
        projectId: board.projectId ?? snapshot.key,
        before: null,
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
      return board.before ? { ...board.before, projectId:board.projectId, notice: null, blocked: null } : board;
  }
}
