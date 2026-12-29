import { answersIn, clash, interpretReply, isShort, NAMES, type Answer } from "./answers";
import type { BoardView, CardView } from "./board";
import { readable } from "./readable";
import { budgetIn, deadlineIn, MONTHS, onlyDate, PRICE_FOR_OTHERS, VAGUE } from "./signals";
import { APOLOGY, contentTokens, CORRECTS, plain, slice, splitMessage, tokens, withoutLabels, withoutSender } from "./text";
import type { Topic } from "./types";

export interface ParsedSegment {
  number: number | null;
  text: string;
}

export interface ReplyMatch extends Answer {
  segment: ParsedSegment;
  cardId: string;
  questionNumber: number | null;
  questionText: string;
  matchedBy: "number" | "topic" | "order";
}

export interface ReplyPlan {
  matches: ReplyMatch[];
  unmatched: string[];
}

/** "Hi Asha," and "Here are my answers:" answer nothing. */
const GREETING = /^(?:[Hh]i+|HI|[Hh]ello|[Hh]ey|[Hh]iya|[Dd]ear|[Gg]ood (?:morning|afternoon|evening))(?:,? (?:there|all|both|again|(?:\w+ )?team|(?!(?:Yes|No|Ok|Okay|Sure)\b)[A-Z][\w.'’-]*)){0,3}[\s,.!:-]*$/;
const COVER_NOTE = /^(?:(?:so|ok|okay|sure|thanks|of course),? )?(?:(?:please )?(?:see|find) )?(?:here (?:are|is) )?(?:(?:my|our|the|some|all) )*(?:answers|replies|responses)(?: (?:to|for|below|are|as|in|on)\b[^.?!:]{0,30})?[\s,.!:-]*$/i;
const EXCUSE = new RegExp(`^${APOLOGY}[\\s,.!-]*$`, "i");
const CORRECTION = new RegExp(`^${CORRECTS}`, "i");
const SIGN_OFF = new RegExp(
  `^(?:[Mm]any )?(?:[Tt]hanks|[Tt]hank you|[Tt]hx|[Cc]heers|(?:(?:[Kk]ind(?:est)?|[Bb]est|[Ww]arm(?:est)?) )?(?:[Rr]egards|[Ww]ishes)|[Bb]est|[Ss]incerely|[Yy]ours \\w+|[Ss]peak soon|[Tt]alk soon|[Ll]ooking forward\\b[^.!?]*)` +
    `(?: (?:so much|very much|a lot|again|in advance|for (?:this|that|everything|your (?:help|time|patience))|and (?:regards|best wishes|speak soon)))*[\\s,.!-]*(?:${NAMES}(?: x+)?)?[\\s.!]*$`,
);
const SIGNATURE = new RegExp(`^(?:${NAMES}|\\+?[\\d\\s()-]{7,}|\\S+@\\S+|(?:https?://|www\\.)\\S+|[Ss]ent from .*|[-_ ]+)[.,]?$`);

const LINE_TAG = /^(?:\(?(\d{1,2})(?:[.):]{1,2}(?!\d)|\)|[.:](?=\d{1,2}(?:[/-]\d{1,2}\b|(?:st|nd|rd|th)?(?: of)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)))|[.:](?=\d{4}))|(\d{1,2}) ?-(?=\s)|(?:q|question|ans|answer) ?\.? ?#?(\d{1,2})(?: ?[.:)-](?!\d)|(?= (?!20[2-4]\d\b))|$)|a(\d{1,2}) ?[.:)-](?!\d)|#(\d{1,2})\b[.:)-]?)[ \t]*/gim;
/** "1 yes" and "2-no" are only answers when the lines count up from 1. */
const LOOSE_TAG = /^(\d)(?:[ \t]+|-)(?=\S)/gm;
const INLINE_TAG = /(?<=[ \t])(?:\(?(\d{1,2})[.)]|(?:q|question) ?#?(\d{1,2}) ?[.:)-]|#(\d{1,2})[.:)-]?|(?<=[,;.][ \t])(\d{1,2}) ?-)(?=[ \t])[ \t]*/gi;
/** In "March 15." and "We have 3." the number belongs to the words before it. */
const COUNTS_SOMETHING = new RegExp(`(?:\\b(?:(?<!\\d(?:st|nd|rd|th)?(?: of)? )(?:${MONTHS})|have|need|want|about|around|only|just|of|to|by|on|or|and|than|is|are|for|at|in|with|per|no|number|under|over|aged?)|[£$€₹-])\\s*$`, "i");

interface Tag {
  start: number;
  end: number;
  number: number;
}

/** Question numbers in a reply. One in the middle of a line counts only when it carries on from the last. */
function questionTags(text: string): Tag[] {
  const read = (pattern: RegExp) =>
    [...text.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length, number: Number(match.slice(1).find(Boolean)) }));
  const loose = read(LOOSE_TAG);
  const strict = read(LINE_TAG).filter((tag, index, all) => {
    const answer = text.slice(tag.end);
    if (tag.number > 12 && new RegExp(`^(?:${MONTHS})\\b`, "i").test(answer)) return false;
    // "2 - 3 weeks" is a range, unless it comes straight after answer 1. "2 - 15 March" answers question 2.
    return !/-\s*$/.test(text.slice(tag.start, tag.end)) || !/^\d/.test(answer) || all[index - 1]?.number === tag.number - 1 || new RegExp(`^\\d{1,2}(?:st|nd|rd|th)? (?:${MONTHS})\\b`, "i").test(answer);
  });
  const leading = !strict.length && loose.length > 1 && loose.every((tag, index) => tag.number === index + 1) ? loose : strict;
  const inline = read(INLINE_TAG).filter((tag) => !leading.some((other) => other.start <= tag.start && other.end >= tag.start) && !COUNTS_SOMETHING.test(text.slice(0, tag.start)));
  const tags: Tag[] = [];
  for (const tag of [...leading, ...inline].sort((a, b) => a.start - b.start)) {
    if (tag.number < 1 || tag.number > 20) continue;
    const later = (number: number) => [...leading, ...inline].some((other) => other.start > tag.start && other.number === number);
    const last = tags[tags.length - 1]?.number ?? 0;
    const follows = last ? tag.number > last && tag.number - last <= 3 && !Array.from({ length: tag.number - last - 1 }, (_, skip) => last + skip + 1).some(later) : tag.number === 1 && later(2);
    if (leading.includes(tag) || follows) tags.push(tag);
  }
  return tags;
}

/** Splits the lines at the client's sign-off and drops the name and number under it. */
function atSignOff(lines: string[]): { said: string[]; after: string[] } {
  const end = lines.findIndex((line) => SIGN_OFF.test(line));
  return end < 0 ? { said: lines, after: [] } : { said: lines.slice(0, end), after: lines.slice(end + 1).filter((line) => !SIGNATURE.test(line)) };
}

const BARE_START = /^(?:yes|yeah|yep|yup|no|nope|nah)\b[\s,.!]*$/i;

/** "Live by 15 March, budget £2,000 and no blog" is three answers. */
const runOn = (part: string) => {
  const { deadline, budget } = topicSignals(part);
  const pieces = part.split(/,\s+(?!20\d\d\b)(?:and |but )?|\s+and\s+(?![\d£$€₹])/i).filter(Boolean);
  // So is "no deposits, 15 March, budget 50,000 and yes to booking", once one of them is a date or a sum.
  const figures = pieces.filter((piece) => onlyDate(piece) || budgetIn(piece));
  const decided = pieces.filter((piece) => !figures.includes(piece) && /^(?:yes|yeah|no|nope) (?!(?:later|more|less|longer|problem|worries|rush|hurry|idea|need|other)\b)\w/i.test(piece));
  const several = figures.length > 0 && figures.length + decided.length > 1 && !BARE_START.test(pieces[0]);
  return (deadline && budget) || several ? pieces : [part];
};

/** One answer for each sentence. A "Yes." or "No." belongs to the sentence after it. */
function unnumbered(lines: string[]): ParsedSegment[] {
  const says = (line: string) => ![GREETING, COVER_NOTE, EXCUSE].some((pattern) => pattern.test(line));
  const { said, after } = atSignOff(lines.filter((line) => line && says(line)));
  return [...said, ...after].flatMap((line) => {
    const { sentences } = splitMessage(line);
    const parts = sentences.length ? sentences.map((sentence) => slice(line, sentence)).filter((part) => says(part) && !SIGN_OFF.test(part)) : [line];
    const joined: string[] = [];
    for (const part of parts.flatMap(runOn)) {
      const last = joined[joined.length - 1];
      if (last && BARE_START.test(last) && !BARE_START.test(part) && !Object.keys(topicSignals(part)).length) joined[joined.length - 1] = `${last} ${part}`;
      else joined.push(part);
    }
    return joined.map((text) => ({ number: null, text }));
  });
}

/** Split a pasted client reply into individual numbered or unnumbered answer segments. */
export function parseReplySegments(raw: string): ParsedSegment[] {
  const text = withoutLabels(raw)
    .split(/\r?\n/)
    .map((line) => withoutSender(line).replace(/^[\s>]*(?:[-*•·]\s+)?/, "").trim())
    .join("\n")
    .trim();
  const tags = questionTags(text);
  const segments = unnumbered(text.slice(0, tags[0]?.start ?? text.length).split("\n"));
  tags.forEach((tag, index) => {
    const lines = text.slice(tag.end, tags[index + 1]?.start ?? text.length).trim().split("\n");
    // After the last answer, a blank line starts something new. So does one before another list.
    const gap = index === tags.length - 1 || tags[index + 1].number <= tag.number ? lines.indexOf("") : -1;
    const { said, after } = atSignOff((gap < 0 ? lines : lines.slice(0, gap)).filter(Boolean));
    const ending = gap < 0 ? [] : lines.slice(gap);
    const last = said[said.length - 1];
    // A name on its own under the last answer is a signature, not more of the answer.
    const signed = index === tags.length - 1 && !after.length && said.length > 1 && new RegExp(`^${NAMES}$`).test(last) && last.split(" ").length < 3 && !SIGNATURE.test(said[said.length - 2]);
    const answer = (signed ? said.slice(0, -1) : said).join(" ").replace(/(?<![\s,;])[\s,;]+$/, "");
    if (answer) segments.push({ number: tag.number, text: answer });
    segments.push(...unnumbered([...(signed ? [last] : []), ...after, ...ending]));
  });
  return segments;
}

const HOSTING_WORDS = /\b(?:domain|hosting|host|godaddy|namecheap|cloudflare|vercel|netlify|wordpress|wix|squarespace|shopify|dns|server)\b/i;
const CONTENT_WORDS = /\b(?:photos?|photographs?|pictures?|pics?|images?|logo|text|copy|content|wording|write|send|provide|supply|designer|photographer)\b/i;
const SIGNOFF_WORDS = /\b(?:sign ?off|approv(?:e|al)|decid(?:e|ed)|partner|owner|board|committee|stakeholder)\b/i;
const BUDGET_WORDS = /\b(?:budget|spend|cost|price|afford|quote|pay up to)\b|[£$€₹]|\b\d+\s?(?:k|lakhs?|thousand|usd|gbp|eur|inr)\b/i;
const DEADLINE_WORDS = /\b(?:launch|go(?:es|ing)? live|live by|ready|deadline|due|asap|soon)\b/i;

function topicSignals(text: string): Partial<Record<Topic, number>> {
  const source = plain(text);
  const scores: Partial<Record<Topic, number>> = {};
  // "We open on 5 May" and "Classes cost £25 each" are not about the launch or the budget.
  if (deadlineIn(source) || onlyDate(source) || DEADLINE_WORDS.test(source)) scores.deadline = 8;
  if (budgetIn(source) || (BUDGET_WORDS.test(source) && !PRICE_FOR_OTHERS.test(source))) scores.budget = 8;
  if (HOSTING_WORDS.test(source)) scores.hosting = 8;
  if (CONTENT_WORDS.test(source)) scores.content = 7;
  if (new RegExp(VAGUE.source, "i").test(source) || /\b(?:colou?rs?|fonts?|style|look|feel|theme|brand|minimal|modern)\b/i.test(source)) scores.style = 6;
  if (SIGNOFF_WORDS.test(source)) scores.signoff = 7;
  return scores;
}

const stem = (word: string) => word.replace(/(?:ings?|ies|es|s|ed)$/i, "");

/** The words a question and its card use. */
function questionWords(view: CardView) {
  const words = new Set(contentTokens(`${view.title} ${view.question ?? ""} ${view.quotes.join(" ")}`));
  // An answer that names the thing itself, such as "deposits" or "booking", counts for more.
  const names = tokens(view.title).filter((word) => word.length >= 3).map(stem).filter((word) => word.length >= 3);
  return { view, words, stems: new Set([...words].map(stem)), names: names.map((word) => new RegExp(`\\b${word}\\w*\\b`, "i")) };
}

/** How well an answer without a number fits each question. */
function scoreQuestions(answer: string, questions: ReturnType<typeof questionWords>[]): { view: CardView; score: number }[] {
  const signals = topicSignals(answer);
  const said = contentTokens(answer);
  const source = plain(answer);
  return questions.map(({ view, words, stems, names }) => {
    let score = signals[view.card.topic] ?? 0;
    for (const word of said) {
      if (words.has(word)) score += 5;
      else if (word.length >= 4 && stems.has(stem(word))) score += 4;
    }
    return { view, score: score + 4 * names.filter((name) => name.test(source)).length };
  });
}

/** Clients often answer under a copy of our questions. Our words are not theirs, so they come out first. */
function withoutOurQuestions(reply: string, board: BoardView): string {
  const ours = board.columns.ask.flatMap((view) => view.question ?? []);
  let left = reply.replace(/^.*\bquick questions?\b.*\bproperly:[ \t]*$/gim, "");
  for (const question of ours) {
    const pattern = new RegExp(plain(question).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s>*]+"), "gi");
    for (const match of [...plain(left).matchAll(pattern)].reverse()) left = `${left.slice(0, match.index)} ${left.slice(match.index + match[0].length)}`;
  }
  return left;
}

/** Match pasted client replies to open questions on the board. */
export function matchReplies(replyMessage: string, board: BoardView): ReplyPlan {
  const open = board.columns.ask;
  const { text: typed, back } = readable(replyMessage);
  const segments = parseReplySegments(withoutOurQuestions(typed, board));

  // The answers are read without emoji and stray spaces, but quoted as they were typed.
  const flat = typed.replace(/\n/g, " ");
  let reached = 0;
  const places = segments.map(({ text }) => {
    const start = flat.indexOf(text, reached);
    if (start >= 0) reached = start + text.length;
    return start;
  });
  const exact = (at: number, text: string) => {
    const start = places[at] < 0 ? -1 : flat.indexOf(text, places[at]);
    return start < 0 ? text : slice(replyMessage, back({ start, end: start + text.length })).replace(/\s*\n[\s>]*/g, " ").trim();
  };
  if (!segments.length || !open.length) return { matches: [], unmatched: segments.map(({ text }, at) => exact(at, text)) };

  const placed = new Map<number, CardView>();
  const matches: { at: number; match: ReplyMatch }[] = [];
  const answered = (view: CardView) => matches.some(({ match }) => match.cardId === view.card.id);
  const place = (at: number, view: CardView, matchedBy: ReplyMatch["matchedBy"]) => {
    placed.set(at, view);
    for (const text of answersIn(segments[at].text, view, board.voice).map((part) => exact(at, part))) {
      matches.push({ at, match: { segment: { ...segments[at], text }, cardId: view.card.id, questionNumber: view.number, questionText: view.question ?? view.title, matchedBy, ...interpretReply(text, view, board.voice) } });
    }
  };
  /** "Sorry, make it £3,000" goes next to the answer it changes. The user picks the one that counts. */
  const placeBeside = (at: number, view: CardView | undefined, matchedBy: ReplyMatch["matchedBy"]) => {
    if (!view) return;
    const answer = interpretReply(segments[at].text, view, board.voice);
    if (matches.some(({ match }) => match.cardId === view.card.id && clash(match, answer, view))) place(at, view, matchedBy);
  };

  // Pass 1: Explicit question number match, counted in the list the client was sent.
  const list = board.sent.length ? board.sent : open.map((view) => view.card.id);
  const target = ({ number }: ParsedSegment) => (number === null ? undefined : open.find((view) => view.card.id === list[number - 1]));
  segments.forEach((segment, at) => {
    const view = target(segment);
    if (view && !answered(view)) place(at, view, "number");
    else placeBeside(at, view, "number");
  });

  // Pass 2: Semantic / topic / keyword scoring for segments without a question number
  const questions = open.map(questionWords);
  const candidates = segments.flatMap((segment, at) =>
    placed.has(at) || target(segment) ? [] : scoreQuestions(segment.text, questions).filter(({ score }) => score > 0).map((entry) => ({ at, ...entry })),
  );
  candidates.sort((a, b) => b.score - a.score);
  for (const { at, view } of candidates) {
    if (placed.has(at)) continue;
    if (!answered(view)) place(at, view, "topic");
    else if (CORRECTION.test(segments[at].text)) placeBeside(at, view, "topic");
  }
  segments.forEach((segment, at) => {
    if (placed.has(at) || target(segment)) return;
    // "Actually no" names nothing, so it is about the answer just before it.
    placeBeside(at, candidates.find((entry) => entry.at === at)?.view ?? (CORRECTION.test(segment.text) ? placed.get(at - 1) : undefined), "topic");
  });

  // Pass 3: Positional fallback for remaining unnumbered replies (e.g. bare "Yes" / "No" in order)
  const left = segments.map((s, at) => ({ s, at })).filter(({ s, at }) => !placed.has(at) && s.number === null);
  const waiting = open.filter((view) => !answered(view));
  const numbered = segments.some((s) => s.number !== null);
  const inOrder = !numbered && left.length === waiting.length ? left : left.filter(({ s }) => isShort(s.text));
  if (inOrder.length === waiting.length) inOrder.forEach(({ at }, i) => place(at, waiting[i], "order"));

  const unmatched = segments.flatMap(({ text }, at) => (placed.has(at) ? [] : exact(at, text)));
  // Sort matches in question order for clean preview, and answers to one question in the order they were written
  matches.sort((a, b) => (a.match.questionNumber ?? 99) - (b.match.questionNumber ?? 99) || a.at - b.at);
  return { matches: matches.map(({ match }) => match), unmatched };
}
