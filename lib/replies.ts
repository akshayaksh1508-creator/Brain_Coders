import type { BoardView, CardView } from "./board";
import { budgetIn, deadlineIn, exactDateIn, hedgeIn, isNegative, VAGUE } from "./signals";
import { contentTokens, lowerFirst, plain, tokens, upperFirst } from "./text";
import type { Column, Reading, Topic } from "./types";

export interface ParsedSegment {
  number: number | null;
  text: string;
}

export interface ReplyMatch {
  segment: ParsedSegment;
  cardId: string;
  questionNumber: number | null;
  questionText: string;
  matchedBy: "number" | "topic" | "order";
  column: Column;
  reading: Reading;
  title: string;
  note?: string;
}

export interface ReplyPlan {
  matches: ReplyMatch[];
  unmatched: string[];
}

const GREETING_LINE = /^(?:hi|hello|hey|dear|sure|of course|here (?:are|is) (?:my|the|our) (?:answers|replies)|answers?:|replies?:)[\s,!.:-]*$/i;
const SIGNOFF_LINE = /^(?:thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm) (?:regards|wishes)|best|sincerely|speak soon|talk soon)[!.,\s]*$/i;
const NUMBER_TAG = /(?:^|\s)(?:\(?(\d{1,2})\)[.:]?|(\d{1,2})[.):-]|(?:Q|Question)\s*#?(\d{1,2})[.:)-]?|#(\d{1,2})[.:)-]?)\s+/gi;

/** Split a pasted client reply into individual numbered or unnumbered answer segments. */
export function parseReplySegments(raw: string): ParsedSegment[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. Check for numbered answers (line-start or inline, e.g. "1. Yes", "Q2: March 15", "3) £2000").
  const markers: { index: number; end: number; num: number }[] = [];
  for (const match of trimmed.matchAll(NUMBER_TAG)) {
    const num = Number(match[1] ?? match[2] ?? match[3] ?? match[4]);
    if (!Number.isFinite(num) || num < 1 || num > 20) continue;
    // Avoid treating dates like "15 March" or currency/counts as question numbers unless at line start or Q/# prefixed.
    const rawTag = match[0];
    const atLineStart = match.index === 0 || /\n\s*$/.test(trimmed.slice(0, match.index + 1));
    const hasPrefix = /[Q#)]|[.):-]\s+$/.test(rawTag.trimEnd()) || /\d[.):-]/.test(rawTag);
    if (!atLineStart && !hasPrefix) continue;
    markers.push({ index: match.index, end: match.index + rawTag.length, num });
  }

  if (markers.length > 0) {
    const segments: ParsedSegment[] = [];
    for (let i = 0; i < markers.length; i++) {
      const start = markers[i].end;
      const end = i + 1 < markers.length ? markers[i + 1].index : trimmed.length;
      const body = trimmed
        .slice(start, end)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !SIGNOFF_LINE.test(line))
        .join(" ")
        .trim();
      if (body) segments.push({ number: markers[i].num, text: body });
    }
    if (segments.length > 0) return segments;
  }

  // 2. Unnumbered: split by lines first, stripping greetings, sign-offs, and bullets.
  const lines = trimmed
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").trim())
    .filter((line) => line && !GREETING_LINE.test(line) && !SIGNOFF_LINE.test(line));

  if (lines.length === 0) return [];
  if (lines.length > 1) {
    return lines.map((text) => ({ number: null, text }));
  }

  // Single paragraph: split into sentences so each sentence can match its own question.
  const sentences = lines[0]
    .split(/(?<=[.!?])\s+(?=[A-Z0-9£$€₹])/)
    .map((part) => part.trim())
    .filter((part) => part && !GREETING_LINE.test(part) && !SIGNOFF_LINE.test(part));

  return (sentences.length ? sentences : lines).map((text) => ({ number: null, text }));
}

const HOSTING_WORDS = /\b(?:domain|hosting|host|godaddy|namecheap|cloudflare|vercel|netlify|wordpress|wix|squarespace|shopify|dns|server)\b/i;
const CONTENT_WORDS = /\b(?:photos?|photographs?|pictures?|pics?|images?|logo|text|copy|content|wording|write|send|provide|supply|designer|photographer)\b/i;
const SIGNOFF_WORDS = /\b(?:sign ?off|approv(?:e|al)|decid(?:e|ed)|partner|owner|board|committee|stakeholder)\b/i;
const BUDGET_WORDS = /\b(?:budget|spend|cost|price|afford|quote|pay up to)\b|[£$€₹]|\b\d+\s?(?:k|lakhs?|thousand|usd|gbp|eur|inr)\b/i;
const DEADLINE_WORDS = /\b(?:launch|live|ready|deadline|due|asap|soon|week|month|year|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|202\d)\b/i;

function topicSignals(text: string): Partial<Record<Topic, number>> {
  const source = plain(text);
  const scores: Partial<Record<Topic, number>> = {};
  if (deadlineIn(source) || exactDateIn(source) || DEADLINE_WORDS.test(source)) scores.deadline = 8;
  if (budgetIn(source) || BUDGET_WORDS.test(source)) scores.budget = 8;
  if (HOSTING_WORDS.test(source)) scores.hosting = 8;
  if (CONTENT_WORDS.test(source)) scores.content = 7;
  if (VAGUE.test(source) || /\b(?:colou?rs?|fonts?|style|look|feel|theme|brand|minimal|modern)\b/i.test(source)) scores.style = 6;
  if (SIGNOFF_WORDS.test(source)) scores.signoff = 7;
  return scores;
}

const stem = (word: string) => word.replace(/(?:ings?|ies|es|s|ed)$/i, "");

function scoreSegmentToQuestion(segment: string, view: CardView): number {
  let score = 0;
  const signals = topicSignals(segment);
  score += signals[view.card.topic] ?? 0;

  const segTokens = contentTokens(segment);
  const qSource = `${view.title} ${view.question ?? ""} ${view.quotes.join(" ")}`;
  const qTokens = contentTokens(qSource);
  const qStems = new Set(qTokens.map(stem));

  for (const token of segTokens) {
    if (qTokens.includes(token)) score += 5;
    else if (token.length >= 4 && qStems.has(stem(token))) score += 4;
  }

  // Boost when segment directly answers a question's key noun (e.g. "deposits", "booking", "blog", "login").
  const titleWords = tokens(view.title).filter((w) => w.length >= 3);
  for (const word of titleWords) {
    const s = stem(word);
    if (s.length >= 3 && new RegExp(`\\b${s}\\w*\\b`, "i").test(plain(segment))) {
      score += 4;
    }
  }

  return score;
}

const BARE_YES = /^(?:yes|yeah|yep|yup|definitely|absolutely|correct|at launch|please|haan|ha|ji haan|chahiye|zaroor)(?:[.,!\s]+(?:please|thanks|thank you))?[\s.!]*$/i;
const VAGUE_APPROVAL = /^(?:looks good|sounds good|all good|good|great|nice|fine|ok|okay|cool|alright|fair enough|works for me|that works|agreed|right|got it|noted|sure|theek hai|accha lag raha hai|👍|👌)(?:[.,!\s]+(?:thanks|thank you|for now|to me))?[\s.!]*$/i;
const BARE_NO = /^(?:no|nope|nah|neither|none|not needed|no need|skip|leave (?:it )?out|don't need(?: it| that)?|not at launch|not for now|nahi|nhi|nahi chahiye|mat daalo|hata do|abhi nahi)(?:[.,!\s]+(?:thanks|thank you))?[\s.!]*$/i;
const UNDECIDED = /\b(?:not sure|unsure|undecided|tbd|tbc|don't know|do not know|haven't decided|have not decided|still deciding|up in the air|no idea yet|pata nahi|dekhte hain|soch rahe hain|baad mein|shayad|confirm nahi)\b/i;
const PROVIDES_REPLY = /\b(?:we(?:'ll| will| have| already)?|i(?:'ll| will| have| already)?|our \w+ will)\s+(?:send|provide|supply|give|have|own|use|sort|handle|register|buy)\b|\b(?:on|with)\s+(?:godaddy|namecheap|cloudflare|squarespace|wix|wordpress)\b/i;

/** Decide what column, reading, and title a client's reply produces for a question card. */
export function interpretReply(replyText: string, view: CardView): { column: Column; reading: Reading; title: string; note?: string } {
  const clean = replyText.trim().replace(/\s+/g, " ");
  const hasConcreteBudget = view.card.topic === "budget" && Boolean(budgetIn(clean) || /[£$€₹]\s*\d|\d+\s?(?:k|lakhs?|thousand)\b/i.test(clean));
  const hasConcreteDate = view.card.topic === "deadline" && Boolean(deadlineIn(clean) || exactDateIn(clean));

  if (VAGUE_APPROVAL.test(clean)) {
    return {
      column: "ask",
      reading: "unclear",
      title: view.title,
      note: `Client replied “${clean}” — too vague to confirm. Keep open until they give a clear answer.`,
    };
  }

  if ((UNDECIDED.test(clean) || (hedgeIn(clean) && !hasConcreteBudget && !hasConcreteDate)) && !BARE_NO.test(clean)) {
    return {
      column: "ask",
      reading: "unclear",
      title: view.title,
      note: `Client replied: “${clean}”`,
    };
  }

  if (BARE_NO.test(clean) || (isNegative(clean) && !hasConcreteBudget && !hasConcreteDate)) {
    const stripped = clean
      .replace(/^(?:no|nope|nah)[,.:!\s-]*/i, "")
      .replace(/\b(?:thanks|thank you|please)\b[\s.!]*$/i, "")
      .trim();
    const title =
      !stripped || BARE_NO.test(clean)
        ? (/^(?:no|not)\b/i.test(view.title) ? view.title : `No ${lowerFirst(view.title)}`)
        : upperFirst(stripped.replace(/[.!]+$/, ""));
    return {
      column: "excluded",
      reading: "exclusion",
      title,
    };
  }

  if ((view.card.topic === "content" || view.card.topic === "hosting") && PROVIDES_REPLY.test(clean)) {
    const stripped = clean.replace(/^(?:yes|yeah|sure)[,.:!\s-]*/i, "").replace(/[.!]+$/, "").trim();
    return {
      column: "provides",
      reading: "confirmed",
      title: stripped ? upperFirst(stripped) : view.title,
    };
  }

  // Confirmed answer
  if (BARE_YES.test(clean)) {
    return {
      column: "confirmed",
      reading: "confirmed",
      title: view.title,
    };
  }

  let stripped = clean
    .replace(/^(?:yes|yeah|yep|sure|ok|okay|definitely)[,.:!\s-]+/i, "")
    .replace(/[.!]+$/, "")
    .trim();

  if (view.card.topic === "budget" && !/\bbudget\b/i.test(stripped)) {
    stripped = `Budget: ${lowerFirst(stripped)}`;
  } else if (view.card.topic === "deadline" && exactDateIn(stripped) && !/\b(?:live|launch|ready|by|before|due)\b/i.test(stripped)) {
    stripped = `Live by ${stripped}`;
  }

  return {
    column: "confirmed",
    reading: "confirmed",
    title: stripped ? upperFirst(stripped) : view.title,
  };
}

/** Match pasted client replies to open questions on the board. */
export function matchReplies(replyMessage: string, board: BoardView): ReplyPlan {
  const segments = parseReplySegments(replyMessage);
  const open = board.columns.ask;
  if (!segments.length || !open.length) return { matches: [], unmatched: segments.map((s) => s.text) };

  const usedCards = new Set<string>();
  const matchedSegs = new Set<number>();
  const matches: ReplyMatch[] = [];

  // Pass 1: Explicit question number match
  segments.forEach((segment, segIdx) => {
    if (segment.number === null) return;
    const target = open.find((view) => view.number === segment.number) ?? open[segment.number - 1];
    if (!target || usedCards.has(target.card.id)) return;
    usedCards.add(target.card.id);
    matchedSegs.add(segIdx);
    const interpreted = interpretReply(segment.text, target);
    matches.push({
      segment,
      cardId: target.card.id,
      questionNumber: target.number,
      questionText: target.question ?? target.title,
      matchedBy: "number",
      ...interpreted,
    });
  });

  // Pass 2: Semantic / topic / keyword scoring for unnumbered segments
  const candidates: { segIdx: number; view: CardView; score: number }[] = [];
  segments.forEach((segment, segIdx) => {
    if (matchedSegs.has(segIdx)) return;
    for (const view of open) {
      if (usedCards.has(view.card.id)) continue;
      const score = scoreSegmentToQuestion(segment.text, view);
      if (score > 0) candidates.push({ segIdx, view, score });
    }
  });
  candidates.sort((a, b) => b.score - a.score);

  for (const { segIdx, view } of candidates) {
    if (matchedSegs.has(segIdx) || usedCards.has(view.card.id)) continue;
    usedCards.add(view.card.id);
    matchedSegs.add(segIdx);
    const segment = segments[segIdx];
    const interpreted = interpretReply(segment.text, view);
    matches.push({
      segment,
      cardId: view.card.id,
      questionNumber: view.number,
      questionText: view.question ?? view.title,
      matchedBy: "topic",
      ...interpreted,
    });
  }

  // Pass 3: Positional fallback for remaining unnumbered replies (e.g. bare "Yes" / "No" in order)
  const remainingSegs = segments.map((s, idx) => ({ s, idx })).filter(({ s, idx }) => !matchedSegs.has(idx) && s.number === null);
  const remainingCards = open.filter((view) => !usedCards.has(view.card.id));
  if (remainingSegs.length > 0 && remainingCards.length > 0 && (remainingSegs.length === remainingCards.length || remainingCards.length === 1)) {
    const count = Math.min(remainingSegs.length, remainingCards.length);
    for (let i = 0; i < count; i++) {
      const { s, idx } = remainingSegs[i];
      const view = remainingCards[i];
      usedCards.add(view.card.id);
      matchedSegs.add(idx);
      const interpreted = interpretReply(s.text, view);
      matches.push({
        segment: s,
        cardId: view.card.id,
        questionNumber: view.number,
        questionText: view.question ?? view.title,
        matchedBy: "order",
        ...interpreted,
      });
    }
  }

  const unmatched = segments.filter((_, idx) => !matchedSegs.has(idx)).map((s) => s.text);
  // Sort matches in question order for clean preview
  matches.sort((a, b) => (a.questionNumber ?? 99) - (b.questionNumber ?? 99));
  return { matches, unmatched };
}
