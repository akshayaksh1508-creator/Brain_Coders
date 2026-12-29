import { plain, withApostrophes } from "./text";

export const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const WEEKDAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";

const HEDGES: RegExp[] = [
  /\bmight\b/i,
  // "may", but not the month in "by May" or "5 May".
  /(?<!\b(?:in|by|before|of|until|for|early|late|mid|end|\d{1,2}(?:st|nd|rd|th)?)[\s-])\b(?:may|May)\b(?!\s*\d)/,
  /\b(?:maybe|perhaps|possibly|probably|potentially|eventually|ideally|hopefully|(?<!\bnot )optional(?:ly)?)\b/i,
  /\b(?:not sure|unsure|undecided|(?:haven't|hasn't|have not|has not|not)(?: yet)? decided|still deciding|(?:isn't|is not|aren't|are not|not) (?:(?:so|really|quite|too|very|100%) )?(?:sure|convinced)|don't know|do not know|no idea|tbd|tbc|unclear|(?:it )?depends|up in the air|(?:i|we) doubt)\b/i,
  // Headings that keep everything under them open.
  /\b(?:still open|open questions?|to (?:be )?(?:decided?|confirm(?:ed)?|discuss(?:ed)?)|wish ?list|ideas?)(?=\s*:)/i,
  /\b(?:thinking (?:about|of)|considering|wondering|toying with|open to|hoping|i think|i guess|we think)\b/i,
  /\b(?:would be (?:nice|good|great|lovely|cool)|nice to have|bonus|if possible|if you can)\b|'d be (?:nice|good|great|lovely|cool)\b/i,
  /\b(?:some ?day|one day|at some point|down the line|later on|in (?:the )?future|future|phase (?:2|two|3|three)|after (?:the )?launch|post[- ]launch)\b/i,
  /(?<!\b(?:no|not|or|(?:can't|cannot|mustn't|not) be) )\blater\b(?! than)/i,
  /\bcould\b(?!\s+you\b)/i,
  // Somebody else's opinion of what is needed.
  /\b(?:thinks?|feels?|believes?|reckons?|said|says?|saying) (?:that )?(?:we|i|you|it|the (?:site|website)) (?:\w+ )?(?:need|should|must|could|want)\b/i,
  /\b(?:suggest(?:ed|s)?|recommend(?:ed|s)?|told (?:me|us)|(?:was|were|been) told|says? (?:we|i) (?:need|should))\b/i,
  /\b(?:what about|how about|what do you think|is it possible|would it be possible|do we (?:need|want)|do i (?:need|want)|should (?:we|i)|can (?:we|i|it|people|customers|visitors))\b(?=[^.!]*\?)/i,
  /\b(?:can|could|would|will) you do\b/i,
  /\b(?:either|some kind of|some sort of|something like|etc|and so on)\b/i,
  /\b(?:if|unless|depending|assuming|subject to|provided that)\b(?! you have any| you need| you'd like to (?:talk|know))/i,
  /\b(?:but )?not (?:at|for|before) (?:(?:the )?launch|now|the start|the moment)\b(?=[^a-z]*$)/i,
  /\bnot (?:now|yet|right now|just yet|today|this time)\b(?=[^a-z]*$)/i,
  /\b(?:can wait|(?:not|isn't|aren't) (?:(?:so|that|very|as|really|terribly) )?(?:urgent|essential|important|a priority)|less (?:urgent|important)|low(?:er)? priority)\b/i,
  /\b(?:shayad|shyd|baad mein|badme|dekhte hain|pata nahi|confirm nahi|abhi nahi|soch rahe hain|agar budget|agar possible)\b/i,
];

export interface HedgeSignal {
  /** Offsets inside the text that was read. */
  start: number;
  end: number;
  word: string;
}

/** The first word that keeps a statement open and where it sits, exactly as the client typed it. */
export function hedgeAt(text: string): HedgeSignal | null {
  const source = plain(text);
  let best: HedgeSignal | null = null;
  for (const pattern of HEDGES) {
    const match = pattern.exec(source);
    if (match && (!best || match.index < best.start)) best = { start: match.index, end: match.index + match[0].length, word: text.slice(match.index, match.index + match[0].length) };
  }
  return best;
}

/** The first word that keeps a statement open, exactly as the client typed it. */
export const hedgeIn = (text: string): string | null => hedgeAt(text)?.word ?? null;

const NEGATION =
  /\b(?:no|not|don't|do not|doesn't|does not|didn't|won't|will not|can't|cannot|isn't|aren't|haven't|hasn't|shouldn't|mustn't|without|never|skip|leave out|avoid|remove|drop|scrap|ditch|get rid of|rather not|exclud(?:e[ds]?|ing)|exclusions?|out of scope|nothing|nahi chahiye|nhi chahiye|nahin chahiye|mat daalo|mat lagao|hata do|ke bina|bina (?:\w+ ){1,3}ke|bina (?:kisi|koi)|nahi banana|nahi lagana|nahi karna)\b/i;
const NOT_REALLY_NEGATIVE =
  /\b(?:no later than|no more than|no less than|not only|not just|why not|no problem|no worries|no rush|no hurry|don't (?:forget|hesitate|worry)|not sure|can't wait|cannot wait|don't know|do not know|not urgent|no idea|no budget yet|pata nahi|confirm nahi|budget nahi|idea nahi)\b/gi;

export const isNegative = (text: string) => NEGATION.test(withApostrophes(plain(text)).replace(NOT_REALLY_NEGATIVE, " "));

export const VAGUE =
  /\b(?:modern|simple|clean|nice|nice-looking|good|good-looking|great|cool|sleek|beautiful|pretty|attractive|professional|premium|elegant|minimal(?:ist)?|fresh|classy|stylish|unique|catchy|eye-catching|trendy|high[- ]quality|quality|user[- ]friendly|easy to use|easy to navigate|fast|basic|proper|amazing|awesome|luxur(?:y|ious)|friendly|warm|fun|bold|decent|calm|quiet|serious|co[sz]y|playful|colou?rful|trustworthy|polished|airy|bright|slick|inviting|welcoming|chic|rustic|vibrant|timeless|understated|fancy|tidy|uncluttered|energetic|youthful)\b/gi;

const EXACT_DATE = `\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTHS})\\b(?:\\.?,? \\d{4})?|(?:${MONTHS})\\.? \\d{1,2}(?:st|nd|rd|th)?\\b(?:,? \\d{4})?|\\d{4}-\\d{2}-\\d{2}`;
/** May the month. "We may add it" is the other one. */
const MAY_MONTH =
  "(?:(?<=\\b(?:in|by|before|until|till|of|early|mid|late|this|next|for|from|since|on|during|around|about|end|is|date|deadline|launch|live|due|ready|or|and|to)[ -])|(?<=[:;,(/-] ?)|(?<=^\\s*))" +
  "may\\b(?: \\d{4}\\b|(?=[\\s.,;:!?)]*$|[.,;:!?)]|\\s+(?:or|and|please|if|at|is|would|works|latest|so|for|with|because|but|when|next|this)\\b))";
const LOOSE_DATE = [
  "\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?",
  `(?:the )?(?:end|start|beginning|middle) of (?:the |next |this )?(?:${MONTHS}|month|week|year|summer|quarter)`,
  `(?:early|mid|late)[- ](?:${MONTHS})`,
  `(?:next|this) (?:week|month|year|summer|winter|spring|quarter|weekend|${WEEKDAYS})`,
  "(?:about |around |roughly )?(?:\\d+|an?|one|two|three|four|five|six|eight|ten|twelve|a couple of|a few)(?:[- ](?:to[- ])?\\d+)? (?:days?|weeks?|months?)",
  `(?:${MONTHS.replace("|may|", "|")})(?: \\d{4})?\\b`,
  MAY_MONTH,
  `(?:${WEEKDAYS}|tomorrow|christmas|diwali|eid|easter|holi|onam|pongal|new year(?:'s)?|summer|winter|spring|then)\\b`,
].join("|");
const RUSH = /\b(?:as soon as possible|a\.?s\.?a\.?p\.?|soon(?:er)?|quickly|quick|urgent(?:ly)?|right away|straight away|immediately|in a hurry|no rush|no hurry|speedy)\b/i;
const LEAD = "(?:by|before|within|no later than|until|due|on|in|for|around|about|from)";
const LAUNCH = /\b(?:live|launch(?:ed|ing)?|ready|up and running|be up|online by|finish(?:ed)?|done|complete(?:d)?|deliver(?:ed|y date)?|deadline|due|time(?:line|frame)(?=\s*(?::|is\b))|go(?:es|ing)? live|need(?:ed)? (?:it|this|the (?:site|website)|by|in|within|before)|actually|instead|is fine|works|is ok(?:ay)?|target(?: date)?(?: is|:)?|(?:do|build|make|finish) (?:it|this|that|the (?:site|website)) (?:in|within|by|before))\b/i;
/** The words right before a date that make it the launch: "live on", "ready for". */
const LAUNCHES = /\b(?:live|launch(?:ed|ing)?|ready|online|deadline(?: is)?|finish(?:ed)?|done|deliver(?:ed)?)[\s:]*$/i;

/** A full date such as "3 February 2027", whatever it is about. */
export function exactDateIn(text: string): string | null {
  const match = new RegExp(EXACT_DATE, "i").exec(plain(text));
  return match && text.slice(match.index, match.index + match[0].length);
}

export interface DateSignal {
  /** Offsets inside the clause, including any "by" before the date. */
  start: number;
  end: number;
  words: string;
  exact: boolean;
}

const datesIn = (source: string, pattern: string) => [...source.matchAll(new RegExp(`(?:\\b(${LEAD}) )?(?:the )?(?<![\\w/])(${pattern})`, "gi"))];
const isFirm = (date: RegExpMatchArray) => /^(?:by|before|within|no later than|due)$/i.test(date[1] ?? "");

/** A date that says when the site is due. Opening days and class times are left alone. */
export function deadlineIn(text: string): DateSignal | null {
  const source = plain(text);
  const launch = LAUNCH.test(source);
  for (const [pattern, exact] of [[EXACT_DATE, true], [LOOSE_DATE, false]] as const) {
    let match = datesIn(source, pattern)[0];
    if (!match) continue;
    const firm = isFirm(match);
    if (!launch && !firm) continue;
    let isExact = exact;
    // "The wedding is 14 Feb, so it must be live by 1 Jan" gives two dates. The launch is the one that goes with "live by".
    if (!firm && !LAUNCHES.test(source.slice(0, match.index))) {
      const end = match.index + match[0].length;
      const after = [EXACT_DATE, LOOSE_DATE].flatMap((kind) => datesIn(source, kind).filter((date) => date.index >= end).map((date) => ({ date, exact: kind === EXACT_DATE })));
      const due = after.find(({ date }) => LAUNCHES.test(source.slice(end, date.index)) || (isFirm(date) && LAUNCH.test(source.slice(end, date.index + date[1].length))));
      if (due) [match, isExact] = [due.date, due.exact];
    }
    return { start: match.index, end: match.index + match[0].length, words: text.slice(match.index, match.index + match[0].length), exact: isExact };
  }
  const rush = RUSH.exec(source);
  // "It isn't urgent" is not a rush.
  if (rush && !/(?:\bnot|n't|\bless|\bnever) (?:\w+ )?$/i.test(source.slice(0, rush.index)) && !/\b(?:loads?|opens?|runs?|works?|responds?)\b[^.]*\bquick/i.test(source) && !/\bquick (?:question|call|chat|note|update|links?)\b/i.test(source)) {
    return { start: rush.index, end: rush.index + rush[0].length, words: text.slice(rush.index, rush.index + rush[0].length), exact: false };
  }
  return null;
}

export interface AnyDate {
  start: number;
  end: number;
  /** The word before it, such as "before". */
  lead: string;
  date: string;
}

/** Any date at all. Only for an answer to "what date", because "We open on 5 May" is not a deadline. */
export function anyDateIn(text: string): AnyDate | null {
  const source = plain(text);
  for (const pattern of [EXACT_DATE, LOOSE_DATE]) {
    const match = new RegExp(`(?:\\b(${LEAD}) )?((?:the )?(?<![\\w/])(?:${pattern}))`, "i").exec(source);
    if (match && !/^then$/i.test(match[2])) return { start: match.index, end: match.index + match[0].length, lead: (match[1] ?? "").toLowerCase(), date: match[2] };
  }
  return null;
}

/** Words that can stand around a date without changing what it means. */
const AROUND_DATE =
  /\b(?:yes|yeah|we|i|it|us|need|needs|want|would|'d|'ll|will|like|love|to|be|have|has|must|should|go|going|live|launch(?:ed|ing)?|ready|up|online|running|and|the|our|a|site|website|page|target|date|deadline|is|for|at|by|on|please|pls|thanks|thank you|latest|perfect|fine|works|great|done|finished|actually|instead|everything|this|that|if|sorry|make|change|better|meant|mean|say)\b|'(?:s|d|ll|m|re)\b/gi;

/** "We need it live by 15 March" is only a date. "We open on 15 March" says more. */
export function onlyDate(text: string): boolean {
  const found = anyDateIn(text);
  return Boolean(found) && !/[a-z0-9]/i.test(`${text.slice(0, found!.start)} ${text.slice(found!.end)}`.replace(AROUND_DATE, " "));
}

const CURRENCY = "₹|\\$|£|€|\\brs\\.?|\\binr|\\busd|\\bgbp|\\beur|\\baed";
const CURRENCY_AFTER = "rupees?|dollars?|pounds?|euros?|inr|usd|gbp|eur|aed|bucks|hazaar|hazar";
const AMOUNT = "\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?(?:\\s?(?:k|lakhs?|thousand|hazaar|hazar|crores?|million)\\b)?";

const ABOUT_BUDGET = /\b(?:budget|spend|afford|invest|(?:we|i) can pay|(?:we|i)'ll pay|will pay you|(?:can't|cannot|won't) (?:pay|go) (?:more than|over|above)|keep (?:it|the cost|costs)|do (?:it|this) for|build (?:it|this) for)\b/i;
/** "The trust pays up to £4,000" and "50k is fine", but not "Members pay £20 a month". */
const PAYS_FOR_IT = new RegExp(`\\b(?:pays?|can go|funds?|funding|grant)\\b[^.]*\\b(?:up to|max(?:imum)?(?: of)?|of)\\s*(?:${CURRENCY})`, "i");
const SUM = `(?:${CURRENCY})\\s?\\d|\\d[\\d,.]*\\s?(?:k\\b|lakhs?\\b|thousand\\b|rupees?\\b|dollars?\\b|pounds?\\b|euros?\\b|${CURRENCY_AFTER})`;
/** A whole sum, with its currency or unit. */
export const MONEY = `(?:(?:${CURRENCY})\\s?${AMOUNT}|\\d[\\d,.]*\\s?(?:k|lakhs?|thousand)\\b)(?:\\s?(?:${CURRENCY_AFTER})\\b)?|\\d[\\d,.]*\\s?(?:${CURRENCY_AFTER})\\b`;
/** "We have" and "I've only got", in front of a sum. */
const HAVE = `\\b(?:we|i)(?: only| just)?(?:'ve| have)(?: got)? (?:only |just |about |around |up to )*`;
/** "The total must stay under £2,500", "We have ₹50,000 for this" and "no more than $900". */
const LIMIT = new RegExp(
  [
    `\\bkeep (?:(?:the|our|all) )?(?:total|costs?|bill|whole thing|project)\\b[^.]*(?:${SUM})`,
    `^(?:(?:the|our) )?(?:total(?: cost)?|costs?|whole thing|whole project|project|it|everything) (?:must|should|has to|needs to|can't|cannot|shouldn't|mustn't)\\b[^.]*\\b(?:under|below|max(?:imum)?|within|more than|over|above|exceed|up to)\\s*(?:${SUM})`,
    `${HAVE}(?:${SUM})[^.]*\\b(?:for (?:this|it|everything|(?:the|a|an|our|my)(?: [\\w-]+){0,3} (?:web ?site|site|project|work|job))|in total|set aside|to spend|altogether|saved)\\b`,
    // "We have £500 and need a blog", but not "We have 20k followers and need a blog".
    `${HAVE}(?:${MONEY})(?=[\\s.!]*$|,? (?:and|but) (?:(?:we|i) )?(?:(?:also|really|do) )*(?:need|want|would|'d|require)\\b)`,
    `\\b(?:need|want|get|have) (?:it|this|everything|the (?:site|website))(?: \\w+)? for (?:under |below |less than |up to |max )?(?:${SUM})`,
    `^(?:(?:no|not) more than|(?:don't|do not|can't|cannot) (?:go|be) (?:over|above|more than)|max(?:imum)?) (?:${SUM})`,
    `^(?:under|below|less than|up to) (?:${SUM})[^\\s]*(?:,? (?:max|total|in total|all in|please|pls|if possible|ideally|tops))*[\\s.!]*$`,
    `^(?:about |around |up to )?(?:${SUM})[^.\\s]*(?: \\w+)? (?:max(?:imum)?|tops|or less|or under|at most|(?:in )?total|all in)\\b`,
    `\\b(?:we|i) (?:can|could) (?:go|stretch|manage)(?: up)?(?: to)? (?:${SUM})`,
  ].join("|"),
  "i",
);
/** "A website with a gallery for £500" prices the whole job. "A page to sell tickets for £20" doesn't. */
const FOR_A_SUM = new RegExp(`(?<=\\b(?:needs?|wants?|like|after|looking for|build|make|create|design|get)\\b.*)\\bfor (?:under |below |less than |up to |max |around |about |roughly )?(?:${SUM})`, "i");
export const SOLD_BY_THEM = /\b(?:sell(?:s|ing)?|sold|tickets?|pric\w+|charg\w+|costs?|fees?|deposits?|vouchers?|gift|subscri\w+|memberships?|class(?:es)?|courses?|workshops?|sessions?|rent\w*|hire|donat\w+|refunds?|deliver\w*|items?|products?|offers?|deals?|packages?|plans?|treatments?|rooms?|tables?|pay|paid|payments?)\b/i;
const FIGURE_IS_FINE = new RegExp(`(?:(?:${CURRENCY})\\s?\\d[\\d,.]*(?:\\s?k\\b)?|\\d[\\d,.]*\\s?(?:k|lakhs?|thousand)\\b)[^.]{0,20}\\bis (?:ok|okay|fine|good|alright|the (?:max|maximum|limit|most)|our (?:max|limit))\\b`, "i");
export const PRICE_FOR_OTHERS = /\b(?:customers?|visitors?|members?|guests?|students?|parents?|patients?|clients?|people|users?|per|each|every|an? (?:month|week|year|day|class|session|night|person|head))\b/i;

/** A sum of money, with or without a currency. A year or "3 pages" is not one. */
const SUM_SAID = new RegExp(`${SUM}|\\d\\s?(?:hundred|grand|crores?|million)\\b|\\b\\d{1,3}(?:,\\d{2,3})+\\b|\\b(?!20[23]\\d\\b)\\d{3,}\\b|\\b(?:hundred|thousand|grand|lakhs?|crores?)\\b`, "i");
export const saysAmount = (text: string) => SUM_SAID.test(plain(text));

const ONE_SUM = new RegExp(`(?:${CURRENCY})?\\s?${AMOUNT}(?:\\s?(?:${CURRENCY_AFTER})\\b)?`, "gi");
const AROUND_SUM =
  /\b(?:yes|yeah|we|i|it|us|need|want|would|like|to|be|have|has|can|could|must|should|go|and|the|our|my|a|is|was|for|at|on|please|pls|thanks|thank you|fine|actually|instead|this|that|sorry|make|change|better|meant|mean|say|more|closer|around|about|roughly|approx(?:imately)?|up|under|over|below|less|than|max(?:imum)?|tops|budget|total|figure|limit|or|so|now|of|between|least|most|only|just)\b|'(?:s|d|ll|m|re)\b/gi;
/** "Make it £3,000" is only a sum. "Tickets are £20" says more. */
export const onlySum = (text: string) => saysAmount(text) && !/[a-z0-9]/i.test(plain(text).replace(ONE_SUM, " ").replace(AROUND_SUM, " "));
/** Where the last sum or date in a text starts. */
export function lastFigure(text: string, kind: "sum" | "date"): number {
  const found = [...plain(text).matchAll(new RegExp(kind === "sum" ? SUM : `${EXACT_DATE}|${LOOSE_DATE}`, "gi"))];
  return found[found.length - 1]?.index ?? -1;
}

export interface BudgetSignal {
  start: number;
  end: number;
  words: string;
  /** Has a currency and a single figure with nothing approximate about it. */
  firm: boolean;
  hasCurrency: boolean;
  hasAmount: boolean;
}

export function budgetIn(text: string): BudgetSignal | null {
  const source = plain(text).replace(/\bif (?:the |our |my )?budget\b/gi, (words) => " ".repeat(words.length));
  const about = ABOUT_BUDGET.exec(source) ?? (PRICE_FOR_OTHERS.test(source) ? null : LIMIT.exec(source) ?? PAYS_FOR_IT.exec(source) ?? FIGURE_IS_FINE.exec(source) ?? (SOLD_BY_THEM.test(source) ? null : FOR_A_SUM.exec(source)));
  if (!about) return null;
  const pattern = new RegExp(
    `(?:(?:up to|under|below|max(?:imum)?(?: of)?|around|about|roughly|like|approx(?:imately)?\\.?|~|between|at least|over)\\s*)?(?:${CURRENCY})?\\s?${AMOUNT}(?:\\s?(?:-|to|and)\\s?(?:${CURRENCY})?\\s?${AMOUNT})?(?:\\s?(?:${CURRENCY_AFTER})\\b)?(?:\\s?(?:max(?:imum)?|tops)\\b)?(?![\\d,.]*\\d|\\s*(?:%|(?:days?|weeks?|months?|pages?|products?|items?)\\b))`,
    "i",
  );
  // The figure usually follows the word: "in 3 weeks, budget 500". Otherwise look before it.
  const after = pattern.exec(source.slice(about.index));
  const money = after ? Object.assign(after, { index: after.index + about.index }) : pattern.exec(source);
  if (!money) {
    if (!/\bbudget\b|\bafford\b/i.test(source)) return null;
    return { start: about.index, end: about.index + about[0].length, words: about[0], firm: false, hasCurrency: false, hasAmount: false };
  }
  // In "must not cost more than £900" the figure is a ceiling, so "more than" would say the opposite.
  const reversed = isNegative(source.slice(0, money.index + money[0].length)) ? /^\s*(?:over|more than|above)\s+/i.exec(money[0]) : null;
  if (reversed) {
    money.index += reversed[0].length;
    money[0] = money[0].slice(reversed[0].length);
  }
  const phrase = money[0];
  const lead = phrase.length - phrase.trimStart().length;
  const hasCurrency = new RegExp(`${CURRENCY}|\\b(?:${CURRENCY_AFTER})\\b`, "i").test(phrase);
  // "£500 to £800" is a range. "£500 to cover a blog" is not.
  const near = source.slice(money.index + phrase.length, money.index + phrase.length + 10).replace(/\b(?:to|and)\b(?!\s*\D?\s?\d)/gi, " ");
  const loose = /\b(?:around|about|roughly|like|approx|between|at least|over|to|and|or so|ish|give or take)\b|~|\d\s?-\s?\D?\d/i.test(`${phrase}${near}`);
  return {
    start: money.index + lead,
    end: money.index + phrase.length,
    words: text.slice(money.index + lead, money.index + phrase.length),
    firm: hasCurrency && !loose,
    hasCurrency,
    hasAmount: true,
  };
}
