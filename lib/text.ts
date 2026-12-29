import type { Clause, Sentence, Span } from "./types";

/**
 * Straightens quotes, dashes and odd spaces one character for one character,
 * so offsets in the result still point at the same place in the original.
 */
export function plain(text: string): string {
  return text
    .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, ".")
    .replace(/[\u00A0\u2007\u202F\t]/g, " ");
}

/** Puts back the apostrophe people leave out when typing fast: "dont need a form". */
export const withApostrophes = (text: string) =>
  text.replace(/\b(do|does|did|wo|ca|is|are|was|have|has|should|must|would|could)nt\b/gi, "$1n't");

export const slice = (message: string, span: Span) => message.slice(span.start, span.end);

export const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Lowercases the first letter unless the word is an acronym such as FAQ. */
export const lowerFirst = (text: string) =>
  /^[A-Z][a-z]+\b|^[A-Z]\b/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

/** "Sorry for the slow reply" and "sorry this is so long" say nothing about the project. */
export const APOLOGY =
  "sorry(?: again)?(?: (?:for|about|if|to (?:bother|be|keep|take|chase|bug))\\b|,? (?:i|we)(?:'m|'re|'ve| am| are| was| were| have)? (?:(?:so|a bit|been|only just) )*(?:late|slow|missed|took|taken|didn't|haven't)\\b|,? (?:(?:this|that|it)(?:'s| is| was| has| took)? )?(?:(?:so|a bit|very|been|taken|such a|a) )*(?:late|long|slow|soon|tight|last minute|short notice|delay(?:ed)?|rush(?:ed)?|messy)\\b)[^,.:;!?\\n]*";
const PAUSE = "(?:oh|ah|hmm|oops|hang on|hold on)[\\s,.!-]+";
/** "Sorry,", "no wait" and "scratch that" replace or take back what came just before them. */
export const CORRECTS =
  `(?:${PAUSE})*(?:(?!${APOLOGY})sorry|actually|no[\\s,.!-]+(?:wait|scratch (?:that|it))|wait(?=[,.!-])|(?<=\\b${PAUSE})wait(?![,.!-])|scratch (?:that|it)|correction|on second thoughts?|i mean(?:t)?|or rather)\\b`;

// "[22/12/26, 9:14 pm] Priya: ", "22/12/2026, 21:14 - Priya: " and "9:14 pm Priya: "
const CHAT_PREFIX =
  /^\s*(?:\[\s*(?:\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s*)?\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\s*\]\s*|(?:\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+)\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\s*-?\s*)(?:([^:\n]{1,40}):\s+)?/i;
const BULLET = /^\s*(?:[-*\u2022\u00B7\u25AA\u25CF>]+|\(?\d{1,2}[.)](?=\s)|\(?[a-h]\))\s*/i;
const ABBREVIATION = /(?:^|[\s(])(?:rs|no|mr|mrs|ms|dr|st|approx|vs|e\.g|i\.e|eg|ie|inc|ltd|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|a\.m|p\.m)$/i;

/** "10 Jan. Actually" ends a sentence. "Rs. 40", "Dr. Rao" and "No. 5" do not. */
function isAbbreviation(before: string, after: string): boolean {
  if (!ABBREVIATION.test(before)) return false;
  if (/(?:^|[\s(])no$/i.test(before)) return /^\s*\d/.test(after);
  return /(?:^|[\s(])(?:rs|mr|mrs|ms|dr|st|vs|e\.g|i\.e|eg|ie)$/i.test(before) || !/^\s*[A-Z]/.test(after);
}

export function chatSender(message: string): string | null {
  for (const line of message.split("\n")) {
    const match = CHAT_PREFIX.exec(plain(line));
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

/** Takes "[22/12/26, 9:14 pm] Priya: " off the front of a line copied from a chat. */
export const withoutSender = (line: string) => line.slice(CHAT_PREFIX.exec(plain(line))?.[0].length ?? 0);

/** Takes out our own labels, so "[Confirmed] Blog" typed or pasted by somebody never looks like a decision. */
export const withoutLabels = (text: string) =>
  text.replace(/\[\s*(?:confirmed(?: exclusion)?|unclear|missing|needs review|check this|proposed by us|ask the client|project context)\s*\][^\S\n]*/gi, "");

interface Line extends Span {
  bullet: boolean;
  /** The words before a list written on one line, and the words after it. */
  around?: "before" | "after";
}

const COUNTED_THING = "phase|stage|page|step|option|no|number|part|version|room|section|question|round|unit|class|grade|level|day|week|table|floor|chapter|item|plan|tier|group|team|block|flat|suite|shop";
const NUMBER_MARK = new RegExp(`(?<=^|[\\s:,;])(?<!\\b(?:${COUNTED_THING})\\s)\\(?(\\d{1,2})([.)])\\s+(?=\\p{L})`, "giu");

/** Splits "We need: 1) home 2) menu 3) contact" into the same parts as a list with one item on each line. */
function listOnOneLine(text: string, start: number, end: number): Line[] | null {
  const run: RegExpMatchArray[] = [];
  for (const mark of text.slice(start, end).matchAll(NUMBER_MARK)) {
    if (Number(mark[1]) === run.length + 1 && (!run.length || mark[2] === run[0][2])) run.push(mark);
  }
  if (run.length < 2) return null;
  const at = (mark: RegExpMatchArray) => start + mark.index!;
  const items = run.map((mark, index) => ({ start: at(mark) + mark[0].length, end: index + 1 < run.length ? at(run[index + 1]) : end, bullet: true }));
  const last = items[items.length - 1];
  const [item] = sentencesIn(text, last);
  const rest = { start: item?.end ?? end, end, bullet: false, around: "after" as const };
  last.end = rest.start;
  const lead = { start, end: at(run[0]), bullet: false, around: "before" as const };
  return [lead, ...items, rest].filter((line) => trim(text, line.start, line.end));
}

function lines(message: string): Line[] {
  const text = plain(message);
  const result: Line[] = [];
  let offset = 0;
  for (const raw of text.split("\n")) {
    let start = offset;
    let bullet = false;
    const chat = CHAT_PREFIX.exec(raw);
    if (chat) start += chat[0].length;
    const listed = listOnOneLine(text, start, offset + raw.length);
    if (listed) {
      result.push(...listed);
      offset += raw.length + 1;
      continue;
    }
    const mark = BULLET.exec(text.slice(start, offset + raw.length));
    if (mark?.[0].trim()) {
      start += mark[0].length;
      bullet = true;
    }
    result.push({ start, end: offset + raw.length, bullet });
    offset += raw.length + 1;
  }
  return result;
}

function trim(text: string, start: number, end: number): Span | null {
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  return /[\p{L}\p{N}]/u.test(text.slice(start, end)) ? { start, end } : null;
}

function sentencesIn(text: string, line: Line): Span[] {
  const found: Span[] = [];
  let from = line.start;
  for (let i = line.start; i < line.end; i++) {
    if (!/[.!?]/.test(text[i])) continue;
    let end = i + 1;
    while (end < line.end && /[.!?)"']/.test(text[end])) end++;
    const atEnd = end >= line.end;
    if (!atEnd && !/\s/.test(text[end])) continue;
    if (text[i] === "." && end === i + 1 && !atEnd && isAbbreviation(text.slice(from, i), text.slice(end, line.end))) continue;
    const span = trim(text, from, end);
    if (span) found.push(span);
    from = end;
    i = end - 1;
  }
  const rest = trim(text, from, line.end);
  if (rest) found.push(rest);
  return found;
}

const VERBISH =
  "might|may|could|must|should|will|would|needs?|has|have|can|wants?|is|are|isn't|aren't|doesn't|don't|won't|can't|comes?";
const CLAUSE_START = new RegExp(
  "^(?:" +
    [
      "(?:we|i|you|he|she)\\b",
      "there (?:is|are|should|must|will)\\b",
      "(?:it|they|that|this) (?:must|should|needs? to|has to|have to)\\b",
      "(?:maybe|perhaps|possibly|probably|potentially|eventually|ideally|later|hopefully|if possible|if you can)\\b",
      "(?:no|not|don't|dont|do not|without|never|skip)\\b",
      "(?:just|only)\\b",
      "(?:(?:our|my|the|total) )?(?:budget|deadline)\\b",
      "(?:please|build|add|create|make|design|include|set up|write|keep|use|remove|drop|scrap|ditch|get rid of)\\b",
      "(?:lose|cancel|bin|scratch|forget(?: about)?|leave out|cut) (?:the|our|my|that|those|any)\\b",
      `(?:(?:my|our|the|your|all|some|any) )?(?:(?!(?:and|or|but|with|for|to|that|which|who|where|when|if)\\b)[a-z0-9'/-]+ ){1,3}(?:${VERBISH})\\b`,
    ].join("|") +
    ")",
  "i",
);
const SHARED_VERB = new RegExp(`^(?:(?:my|our|the|your|all|some|any) )?(?:(?!(?:and|or|but|we|i|you|it|they|he|she|there|no|please|maybe|perhaps)\\b)[a-z0-9'/-]+ ){1,3}(?:${VERBISH})\\b`, "i");
const ANY_VERB = new RegExp(`\\b(?:${VERBISH}|need|want|like|love|please|build|add|create|make|design|include|write|keep|remove|take|yes|no|not)\\b|'(?:ll|re|ve|d|m)\\b`, "i");
const SEPARATOR =
  /\s*[,;:]\s+(?:(?:and|but|so|also|then|though|although|while|plus)\s+)?|\s+(?:and|but|so|though|although|while|plus)\s+|\s+-+\s+|\s+(?=(?:no|oh),? wait\b|scratch that\b|or rather\b|(?:sorry|actually|i meant?),? [£$€₹]?\d|(?:just|only)\s)/gi;
/** "15 March, sorry, 20 March" says two things. */
const CORRECTION = new RegExp(`^${CORRECTS}`, "i");
const SAYS_NO = new RegExp(`^(?:(?:and|but|so|also|${CORRECTS})[\\s,]+)*(?:(?:we|i) )?(?:no|not|don't|dont|do not|without|skip)\\b`, "i");
/** "Actually we don't" says something, although it names nothing. */
const TAKEN_BACK = new RegExp(`^${CORRECTS}.*\\b(?:no|not|don't|dont|doesn't|won't|can't)$`, "i");
const NOT_NEEDED = /^(?:(?:we|i|they) )?(?:(?:don't|dont|do not|won't) (?:really |actually )?(?:need|want) (?:it|that|this|them|one)|not (?:needed|required|necessary)|no need(?: for (?:it|that|them))?)(?: (?:yet|now|for now|right now|at the moment|(?:at|for|before|by) (?:the )?launch|just yet|straight away|immediately|to start with|this (?:month|year)))*[\s.!]*$/i;
/** Words that add doubt or timing but name nothing, as in "but not at launch". */
const EMPTY_WORDS = new Set(
  ("a an the and but or so also then though although while plus we i it that this they them you is are be was will would can could " +
    "may might maybe perhaps possibly probably potentially eventually ideally hopefully later soon now yet still just only not no never " +
    "don't isn't doesn't won't can't if possible at for in on of to launch first start future urgent essential please really too either " +
    "wait come after day point some hi hello hey thanks sure need needed want do one ok okay tho lol u me yes yeah actually sorry easy easier doable feasible affordable difficult hard expensive ").split(" "),
);

const namesNothing = (text: string) =>
  (text.toLowerCase().match(/[a-z0-9']+/g) ?? []).every((word) => EMPTY_WORDS.has(word));

/** Words that carry a sentence on. "My sister says no blog" is one statement, and so is "I doubt we will send photos". */
const JOINS = "and|but|or|so|because|since|as|if|when|where|that|which|who|what|how|until|once|before|after|" +
  "says?|said|thinks?|thought|feels?|hopes?|believes?|reckons?|guess|doubts?|suggests?|suggested|told|tells?|wish(?:es)?|insists?|claims?|sure|knows?|asked|asks|mentioned";
/**
 * Where a message typed without punctuation starts something new: "a gallery no blog i will send photos budget 40k live by 5 march".
 * The word before decides, so "a page with no ads" and "our budget" stay whole.
 */
const RUN_ON = new RegExp(
  [
    `(?<!\\b(?:${JOINS}|with|has|have|had|is|are|was|be|there's|need|want|got|of|in|at|by|for|to|no|it's|definitely|absolutely)\\s*)\\s+(?=no (?!(?:later|more|less|longer|one|need|problem|worries|rush|hurry|idea|matter|extra|additional)\\b|\\w+er than\\b)[a-z])`,
    `(?<!\\b(?:${JOINS}|photos?|text|things?|logo|content|files?)\\s*)\\s+(?=(?:i|we)(?:'ll| will| can) (?:send|give|provide|share|write|email|supply|handle|whatsapp|upload) (?:you |over )*[a-z]{3,})`,
    `(?<!\\b(?:${JOINS}|would|will|could|can|might|is|are|do|then|with|for|in|to|an?|the)\\s*)\\s+(?=maybe (?!(?:not|later|next|in|at|some ?day|one day|if|no|yes|too|after|phase|even)\\b)[a-z])`,
    `(?<!\\b(?:${JOINS}|our|my|the|total|a|on|in|within|of|for|low|tight|small|big|no|fixed|is|this|whole)\\s*)\\s+(?=budget (?:is |of |around |about |max |under |up to )*[₹$£€]?\\d)`,
    `(?<!\\b(?:${JOINS}|be|go|goes|going|it|site|website|is|are|get|all|everything|to|up|page|this|the|our|must|should|being|not)\\s*)\\s+(?=(?:live|launch|ready|needed|finished) (?:by|before) |deadline (?:is )?(?:by )?\\d)`,
  ].join("|"),
  "gi",
);

function clausesIn(text: string, sentence: Span): Span[] {
  const typed = text.slice(sentence.start, sentence.end);
  if (/[,;:]/.test(typed) || typed.split(/\s+/).length < 10) return partsOf(text, sentence);
  const cuts = [...typed.matchAll(RUN_ON)].map((match) => sentence.start + match.index);
  return [sentence.start, ...cuts].flatMap((start, index) => partsOf(text, { start, end: cuts[index] ?? sentence.end }));
}

function partsOf(text: string, sentence: Span): Span[] {
  const whole = text.slice(sentence.start, sentence.end);
  // "Newsletter yes, chat no" is two answers.
  const answer = /^[^,;]{2,40}? (?:yes|no)\b/i;
  // A condition at the front governs everything after it.
  if (/^\s*(?:if|unless|once|when|depending|assuming|subject to|provided)\b/i.test(whole)) return [trim(text, sentence.start, sentence.end) ?? sentence];
  const parts: Span[] = [];
  let from = sentence.start;
  SEPARATOR.lastIndex = 0;
  for (let match; (match = SEPARATOR.exec(whole)); ) {
    const at = sentence.start + match.index;
    const next = at + match[0].length;
    const before = text.slice(sentence.start, at);
    if ((before.match(/\(/g)?.length ?? 0) > (before.match(/\)/g)?.length ?? 0)) continue;
    const rest = text.slice(next, sentence.end);
    const said = text.slice(from, at);
    // "no contact form just a map" is two things. "We just need a map" is one.
    if (!match[0].trim() && /^(?:just|only)\b/i.test(rest) && !SAYS_NO.test(said)) continue;
    if ((CORRECTION.test(rest) && !namesNothing(said)) || TAKEN_BACK.test(said)) {
      parts.push({ start: from, end: at });
      from = next;
      continue;
    }
    // "We might take deposits later but need a gallery" is one maybe and one request.
    const contrast = /\bbut\s+$/i.test(match[0]) && /^(?:(?:also|still|really|definitely|do) )*(?:needs?|wants?|require|would (?:like|love))\b/i.test(rest);
    // "a contact form now, blog later" is one request and one maybe.
    const putOff = /[,;]/.test(match[0]) && /\b(?:now|first|(?:at|for) launch|to start(?: with)?)$/i.test(said) && /^[^,;]{2,40} (?:later|next|after (?:the )?launch|in phase (?:2|two))[\s.!]*$/i.test(rest);
    // "a blog, but we don't need it at launch" asks for something and then puts it off.
    const until = rest.search(/[,;]/);
    const head = until < 0 ? rest : rest.slice(0, until);
    if (NOT_NEEDED.test(head) && !namesNothing(said)) {
      parts.push({ start: from, end: at });
      from = next;
      continue;
    }
    if (!contrast && !putOff && !CLAUSE_START.test(rest) && !(answer.test(rest) && /\s(?:yes|no)$/i.test(text.slice(from, at)))) continue;
    // In "the logo and colours are on our Instagram", both words belong to "are".
    if (/^\s+and\s+$/i.test(match[0]) && SHARED_VERB.test(rest) && !ANY_VERB.test(text.slice(from, at))) continue;
    // "a gallery, but it can wait" and "a shop, but not at launch" qualify what came before.
    if (namesNothing(head)) continue;
    if (/^(?:it|they|that|this)\b/i.test(rest) && /\b(?:later|not|wait|maybe|might|possib|eventually)/i.test(head)) continue;
    if (namesNothing(text.slice(from, at))) continue;
    parts.push({ start: from, end: at });
    from = next;
  }
  parts.push({ start: from, end: sentence.end });
  return parts.flatMap((part) => trim(text, part.start, part.end) ?? []);
}

export interface ReadClause extends Clause {
  /** Heading that governs this bullet, as in "We need:". */
  heading?: Clause;
  /** The clause just before it in the same sentence. */
  previous?: Clause;
}

/** Headings people write without a colon, as in "Not needed" above a list. */
const KNOWN_HEADING =
  /^(?:(?:the|our|my|your|key|main|core|other|extra|project|website|site|total|estimated|target|desired|required) )*(?:pages(?: (?:needed|required|we need))?|features|functionality|requirements|deliverables|scope(?: of work)?|budget|deadline|timeline|launch date|due date|must[- ]haves?|should[- ]haves?|could[- ]haves?|won't[- ]haves?|(?:nice|good)[- ]to[- ]haves?|optional(?: extras?| items?| features?)?|extras|wish ?list|phase (?:1|2|3|one|two|three)|future|later|not (?:needed|required|included|in scope|wanted|now|for launch)|(?:out of|outside|in) scope|exclusions?|excluded|included|(?:we )?don't (?:need|want)|(?:what )?we (?:need|want)|we(?:'ll| will) (?:provide|send|supply)|(?:client|we) provides?|provided by (?:us|the client|client)|from (?:us|me)|open questions?|to (?:confirm|decide|discuss)|undecided)$/i;

export function splitMessage(message: string): { sentences: Sentence[]; clauses: ReadClause[] } {
  const text = plain(message);
  const sentences: Sentence[] = [];
  const clauses: ReadClause[] = [];
  let heading: Clause | undefined;

  for (const line of lines(message)) {
    if (line.end - line.start === 0) continue;
    const spans = sentencesIn(text, line);
    const headed = heading && line.around !== "after" && (line.bullet || (spans.length === 1 && line.end - line.start < 48 && !/\b(?:we|i|you)\b/i.test(text.slice(line.start, line.end))));
    if (!headed) heading = undefined;
    for (const span of spans) {
      const id = `s${sentences.length + 1}`;
      const parts = clausesIn(text, span).map((part, index) => ({ ...part, id: `${id}c${index + 1}`, sentenceId: id }));
      sentences.push({ ...span, id, clauses: parts });
      parts.forEach((part, index) =>
        clauses.push({
          ...part,
          heading,
          previous: parts[index - 1],
        }),
      );
      if (/:\s*$/.test(text.slice(span.start, span.end)) || (spans.length === 1 && KNOWN_HEADING.test(text.slice(span.start, span.end))) || (line.around === "before" && span === spans[spans.length - 1])) heading = parts[parts.length - 1];
    }
  }
  return { sentences, clauses };
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
};
const SAME_WORD: Record<string, string> = {
  timetable: "schedule", picture: "photo", image: "photo", photograph: "photo", pic: "photo", homepage: "home", landing: "home",
  payment: "pay", purchase: "buy", login: "signin", logon: "signin", signon: "signin", pric: "price", cost: "price", text: "copy", wording: "copy",
  colour: "color", customer: "visitor", user: "visitor", people: "visitor", client: "visitor", shopper: "visitor", store: "shop", ecommerce: "shop",
  shown: "show", sent: "send", written: "write",
  faq: "faqs", enquiry: "contact", inquiry: "contact", testimonial: "review", february: "feb", january: "jan", march: "mar", april: "apr",
  june: "jun", july: "jul", august: "aug", september: "sep", sept: "sep", october: "oct", november: "nov", december: "dec",
  rupee: "inr", "₹": "inr", rs: "inr", "$": "usd", dollar: "usd", "£": "gbp", pound: "gbp", "€": "eur", euro: "eur",
};

function stem(word: string): string {
  let base = word.replace(/'s$|'$/, "");
  if (SAME_WORD[base]) return SAME_WORD[base];
  if (base.length > 4 && base.endsWith("ies")) base = `${base.slice(0, -3)}y`;
  else if (base.length > 3 && /[^su]s$/.test(base)) base = base.replace(/(?<=x|ch|sh)es$|s$/, "");
  if (SAME_WORD[base]) return SAME_WORD[base];
  const cut = base.length > 5 ? base.replace(/(?:ing|ed)$/, "") : base;
  if (cut !== base && cut.length >= 3) base = cut.replace(/([bdgmnprt])\1$/, "$1");
  return SAME_WORD[base] ?? base;
}

/** Comparable tokens: "three" and "3", "40k" and "40,000", "timetable" and "schedule" come out equal. */
export function tokens(input: string): string[] {
  const text = plain(input)
    .toLowerCase()
    .replace(/\b(?:sign|log)[\s-]+(?:in|ins|on)\b/g, "login")
    .replace(/\be-commerce\b/g, "ecommerce")
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?|crores?|million)\b/g, (_, amount, unit: string) =>
      String(Math.round(parseFloat(amount) * (unit[0] === "k" || unit[0] === "t" ? 1e3 : unit[0] === "l" ? 1e5 : unit[0] === "c" ? 1e7 : 1e6))),
    )
    .replace(/(\d+)(?:st|nd|rd|th)\b/g, "$1")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/-/g, " ");
  return (text.match(/[₹$£€]|\d+(?:\.\d+)?|[\p{L}][\p{L}']*/gu) ?? []).map((word) =>
    word in NUMBER_WORDS ? String(NUMBER_WORDS[word]) : stem(word),
  );
}

const PLAIN_WORDS = new Set(
  ("a an the and or of to for in on at with by from as is are be it its this that these those there we i you your our my their us me " +
    "will would can should must need want have has do doe get please also just some any all page section site website web online build " +
    "creat create make add includ include show display give provid provide clear new only so able which who where").split(" "),
);

export const contentTokens = (text: string) => tokens(text).filter((word) => !PLAIN_WORDS.has(word));
