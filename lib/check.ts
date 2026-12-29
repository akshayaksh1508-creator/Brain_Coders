import type { Voice } from "./client";
import { readable } from "./readable";
import { hedgeIn, isNegative } from "./signals";
import { contentTokens, lowerFirst, plain, slice, tokens, withoutLabels } from "./text";
import type { Card, Column, Finding } from "./types";

const AUDIENCE = new Set(["staff", "admin", "team", "visitor", "member", "guest", "student", "parent", "teacher", "owner", "patient"]);
const TIMING = /\b(?:at launch|for launch|for now|at first|initially|to start with|before launch|this year)\b/i;
const DOUBT = /^(?:no|not|don't|without|mayb|maybe|perhap|perhaps|possibl|possibly|probabl|probably|later|might|may|could|if|optional|eventuall|eventually|soon|around|about|roughly|approx|approximatel|approximately|than|yet|now|still|open)$/;
/** Words that set a limit. Losing or gaining one changes what was agreed. */
const LIMITS = ["only", "up to", "at least", "at most", "no more than", "maximum", "minimum", "exactly", "except", "without", "private", "free", "offline"];
const SAME_LIMIT: Record<string, string> = { max: "maximum", min: "minimum" };
const limitsIn = (text: string) => {
  const words = plain(text).toLowerCase().replace(/\b(?:max|min)\b/g, (word) => SAME_LIMIT[word]);
  return LIMITS.filter((limit) => new RegExp(`\\b${limit}\\b`).test(words));
};
const DATE_LEAD = /\b(by|before|on|after|until|from)\b(?= (?:the )?(?:\d|[a-z]+ \d))/i;
const ROUGH_FIGURE = /\b(around|about|roughly|approx\w*)(?=\.? (?:[£$€₹]|(?:rs|inr|usd|gbp|eur)\b\.?)? ?\d)/i;
const APPROXIMATE = /^(?:around|about|roughly|approx|approximately)$/i;
const PROMISE = /\b(?:add|show|display|publish|let|sell|take|accept|include|offer|build|enable|allow|support|set up|with|yes|need|must|will)\b/i;
const OUR_JOB = /\b(?:we|we'll|us|our team|i|i'll|you|you'll|freelancer|developer|designer)\b/i;
const THEIR_JOB = /\b(?:client|they|they'll|them)\b.*\b(?:provides?|suppl\w+|sends?|gives?|writes?|handles?|does|do|will)\b|\b(?:provided|supplied|sent|written) by\b/i;
const KNOWN_WORK =
  /\b(?:shop|store|cart|checkout|book(?:ing|ings)?|order(?:s|ing)?|payments?|pay|deposits?|log ?in|sign[- ]?in|accounts?|blog|chat(?:bot)?|newsletter|search|reviews?|app|map|members?(?:hip)?|subscriptions?|delivery|tracking|languages?|translation|seo|hosting|domain|photos?|photography|copywriting|logo|video|animations?|dashboard|admin|forms?|calendar|email|maintenance|support|training)\b/gi;

/** Labels typed or pasted into a card carry no authority. */
export const cleanDraft = (text: string) =>
  withoutLabels(text)
    .replace(/\s*[\r\n]+\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

/** "On or before 1 March" says the same as "by 1 March", and "their designer" is still the client's side. */
const sameMeaning = (text: string) =>
  text.replace(/\b(?:on or before|no later than)\b/gi, "by").replace(/\b(from|by) (?:their|the client[’']s) (?:own )?(?:developer|designer)\b/gi, "$1 them");

/** Hinglish and Hindi are compared through the same English the reading rules use. */
const inEnglish = (words: string) => readable(words).text;
const comparable = (text: string) => tokens(text).join(" ");

/** Pairs every figure with the word it counts, so "3 pages" and "3 weeks" differ. */
function figures(text: string): string[] {
  const words = tokens(text).filter((word) => !["a", "the", "of", "about", "around"].includes(word));
  return words.flatMap((word, index) => (/^\d/.test(word) ? [`${word} ${/^(?:inr|usd|gbp|eur)$/.test(words[index - 1] ?? "") ? words[index - 1] : (words[index + 1] ?? "")}`] : []));
}

/** Whether an edit is still as undecided as the client was. "Shop at launch" shares a word with "not at launch", but not the doubt. */
function staysOpen(text: string, hedge: string): boolean {
  if (hedgeIn(text) || /\?\s*$/.test(text)) return true;
  // The client's own "shayad" can stay in an English line.
  if (tokens(text).some((word) => word.length > 3 && tokens(hedge).includes(word) && /^(?:shaya?d|baad|pata|dekhenge)$/.test(word))) return true;
  if (APPROXIMATE.test(hedge)) return /\b(?:around|about|roughly|approx\w*|or so)\b|~/i.test(text);
  if (/^or$/i.test(hedge)) return /\bor\b/i.test(text);
  return !hedgeIn(hedge) && tokens(text).some((word) => tokens(hedge).includes(word) && !/^(?:or|to|the|it|can)$/.test(word));
}

/**
 * Compares an edit with the client's own words, in the message and in later replies. Returns null when
 * the edit promises nothing new. Always compares with the original, never with an earlier edit.
 */
export function checkEdit(card: Card, draft: string, message: string, voice: Voice, replies: string[] = []): Finding | null {
  const text = sameMeaning(cleanDraft(draft));
  if (!text || comparable(text) === comparable(card.title)) return null;
  const quote = plain([...card.evidence.map((span) => inEnglish(slice(message, span))), ...replies].join(" "));
  const review = (reason: string): Finding => ({ level: "review", reason: `${reason} It stays off the checklist until ${voice.inline} says yes.` });
  const check = (reason: string): Finding => ({ level: "check", reason: `${reason} It stays off the checklist until that’s settled.` });

  const known = `${quote} ${card.title}`;
  const knownTokens = new Set(tokens(known));
  /** The words as they were typed. The comparison only keeps their stems. */
  const typed = (stems: string[]) => stems.map((stem) => plain(text).match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)?.find((word) => tokens(word).includes(stem)) ?? stem).join(", ");
  const added = contentTokens(text).filter((word) => !knownTokens.has(word) && !/^\d/.test(word) && !DOUBT.test(word) && !/^versions?$/.test(word) && !(card.home === "provides" && /^(?:them|they)$/.test(word)) && !(card.topic === "deadline" && /^(?:go|live|launch|ready|online)$/.test(word)));
  const addedWork = [...new Set((plain(text).match(KNOWN_WORK) ?? []).filter((word) => tokens(word).some((token) => !knownTokens.has(token))))];

  if (!quote) return review(`${voice.subject} never mentioned this, so your edit fills in the answer.`);

  if (card.reading === "unclear") {
    const knownNumbers = figures(known).map((figure) => figure.split(" ")[0]);
    const newNumber = figures(text).find((figure) => !knownNumbers.includes(figure.split(" ")[0]));
    if (newNumber) return review(`${voice.wrote} no such figure. Your edit adds “${newNumber.split(" ")[0]}”.`);
    if (card.hedge && !staysOpen(text, card.hedge)) return review(`Your edit turns “${card.hedge}” into a promise.`);
    if (addedWork.length) return review(`Your edit adds “${addedWork.join(" and ")}”, which ${voice.inline} didn’t ask for here.`);
    return added.length ? check(`${voice.wrote} nothing about “${typed(added)}” here.`) : null;
  }

  const excluded = card.reading === "exclusion";
  if (excluded) {
    const denies = isNegative(text);
    if (!denies && (PROMISE.test(plain(text)) || isNegative(card.title))) return review(`${voice.subject} ruled this out. Your edit turns “${firstNegative(quote)}” into a yes.`);
    const timing = TIMING.exec(quote)?.[0];
    if (timing && !TIMING.test(text)) return review(`${voice.subject} only ruled this out “${timing}”. Your edit drops that limit.`);
  } else if (isNegative(text) && !isNegative(known)) {
    return review(`Your edit adds a “no” that ${voice.inline} didn’t write.`);
  }

  const [limits, drafted] = [limitsIn(card.title), limitsIn(text)];
  const lifted = limits.find((limit) => !drafted.includes(limit));
  if (lifted) return review(`${voice.wrote} “${lifted}”. Your edit drops that limit.`);
  const imposed = drafted.find((limit) => !limitsIn(known).includes(limit));
  if (imposed) return review(`Your edit adds “${imposed}”, a limit ${voice.inline} didn’t set.`);
  const [lead, newLead] = [DATE_LEAD.exec(card.title)?.[1].toLowerCase(), DATE_LEAD.exec(text)?.[1].toLowerCase()];
  if (card.topic === "deadline" && lead && newLead && lead !== newLead) return review(`${voice.wrote} “${lead}” that date. Your edit says “${newLead}”.`);
  const joined = plain(card.title).split(/\s*(?:(?<!\d),|,(?!\d))\s*|\s+(?:and|or|&)\s+/i);
  const left = joined.length > 1 && !excluded ? joined.find((part) => contentTokens(part).length > 0 && !contentTokens(part).some((word) => tokens(text).includes(word))) : undefined;
  if (left) return review(`Your edit leaves out “${left.trim()}”, which ${voice.inline} asked for.`);

  const rough = ROUGH_FIGURE.exec(plain(card.title))?.[1];
  if (rough && !ROUGH_FIGURE.test(plain(text)) && !/~|\bor so\b/i.test(text)) return review(`${voice.wrote} “${rough}”. Your edit makes that figure exact.`);
  const knownFigures = figures(known);
  for (const figure of figures(text)) {
    if (knownFigures.includes(figure)) continue;
    const [number, unit] = figure.split(" ");
    const same = knownFigures.find((other) => other.split(" ")[0] === number);
    if (same && (!unit || knownTokens.has(unit) || same.endsWith(" "))) continue;
    return review(same ? `Your edit changes what the “${number}” counts.` : `Your edit adds “${number}”. ${voice.wrote} no such figure here.`);
  }

  if (card.home === "provides" && OUR_JOB.test(plain(text)) && !OUR_JOB.test(plain(card.title))) return review(`${voice.wrote} this is their job. Your edit gives it to you.`);
  const named = voice.name !== "Client" && plain(text).toLowerCase().includes(`${plain(voice.name).toLowerCase()} `) && /\b(?:provides?|sends?|suppl\w+|writes?|gives?)\b/i.test(text);
  if (card.home === "confirmed" && (THEIR_JOB.test(plain(text)) || named) && !/\b(?:suppl|provid|send|sent)/i.test(quote)) return review(`Your edit hands this to ${voice.inline}, who didn’t offer to do it.`);

  const dropped = tokens(card.title).filter((word) => AUDIENCE.has(word) && !tokens(text).includes(word));
  if (dropped.length) return review(`Your edit drops who this is for. ${voice.wrote} “${quote}”`);
  if (addedWork.length) return review(`Your edit adds “${addedWork.join(" and ")}”, which ${voice.inline} didn’t ask for here.`);
  if (added.length) return check(`“${typed(added)}” ${added.length > 1 ? "aren’t" : "isn’t"} in ${voice.possessive} words.`);
  if (!excluded && hedgeIn(text) && !hedgeIn(known)) return check(`${voice.subject} asked for this plainly. Your edit makes it sound undecided.`);
  const lost = figures(card.title).some((figure) => !figures(text).some((other) => other.split(" ")[0] === figure.split(" ")[0]));
  if (lost) return check(`Your edit drops a figure ${voice.inline} gave.`);
  const kept = contentTokens(card.title).filter((word) => tokens(text).includes(word));
  if (contentTokens(card.title).length && !kept.length) return check(`Your edit no longer says what ${voice.inline} asked for.`);
  return null;
}

const firstNegative = (quote: string) => /\b(?:no|not|don't|do not|without|never|isn't|aren't|won't|skip|can't|cannot)\b/i.exec(quote)?.[0] ?? "no";

export interface MoveResult {
  allowed: boolean;
  reason?: string;
}

/** A move can never supply missing evidence. Asking about something is always allowed. */
export function checkMove(card: Card, to: Column, message: string, voice: Voice, replies: string[] = []): MoveResult {
  if (to === "ask" || (to === card.home && (!card.origin || card.origin === "ai"))) return { allowed: true };
  const quote = [...card.evidence.map((span) => slice(message, span)), ...replies].map((words) => `“${words}”`).join(" and ");
  const stays = " Nothing was changed.";
  // The client's own full stop is enough: “We need a gallery.”
  const said = /[.!?]”$/.test(quote) ? quote : `${quote}.`;
  if (card.origin && card.origin !== "ai") return { allowed: false, reason: `This is your own wording, not ${voice.possessive}. Only ${voice.inline} can settle it.${stays}` };
  if (!quote) {
    return { allowed: false, reason: to === "excluded" ? `${voice.subject} never ruled this out. An unanswered question isn’t a no.${stays}` : `${voice.possessiveStart} message doesn’t mention this, so nothing supports the move.${stays}` };
  }
  if (card.reading === "unclear") {
    const why = card.hedge ? `${voice.wrote} “${card.hedge}”.` : `${voice.wrote} ${said}`;
    return { allowed: false, reason: `${why} ${card.title.replace(/, maybe(?: later)?$/, "")} is still open.${stays}` };
  }
  if (card.home === "provides") return { allowed: false, reason: `${voice.wrote} ${quote}, so this is their job${to === "confirmed" ? ", not yours" : ""}.${stays}` };
  if (card.reading === "exclusion") return { allowed: false, reason: `${voice.wrote} ${said} That rules it out.${stays}` };
  return { allowed: false, reason: to === "excluded" ? `${voice.subject} asked for this: ${said}${stays}` : `${voice.wrote} ${said} They didn’t offer to provide ${lowerFirst(card.title)}.${stays}` };
}
