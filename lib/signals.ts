import { plain } from "./text";

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const WEEKDAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";

const HEDGES: RegExp[] = [
  /\bmight\b/i,
  // "may", but not the month in "by May" or "5 May".
  /(?<!\b(?:in|by|before|of|until|for|early|late|mid|end|\d{1,2}(?:st|nd|rd|th)?)[\s-])\b(?:may|May)\b(?!\s*\d)/,
  /\b(?:maybe|perhaps|possibly|probably|potentially|eventually|ideally|hopefully|optional(?:ly)?)\b/i,
  /\b(?:not sure|unsure|undecided|haven't decided|still deciding|don't know|do not know|no idea|tbd|tbc)\b/i,
  /\b(?:thinking (?:about|of)|considering|wondering|toying with|open to|hoping|i think|i guess|we think)\b/i,
  /\b(?:would be (?:nice|good|great|lovely|cool)|nice to have|bonus|if possible|if you can)\b/i,
  /\b(?:some ?day|one day|at some point|down the line|later on|in (?:the )?future|future|phase (?:2|two|3|three)|after (?:the )?launch|post[- ]launch)\b/i,
  /(?<!\bno )(?<!\bor )\blater\b(?! than)/i,
  /\bcould\b(?!\s+you\b)/i,
  /\b(?:suggest(?:ed|s)?|recommend(?:ed|s)?|told (?:me|us)|says? (?:we|i) (?:need|should))\b/i,
  /\b(?:what about|how about|what do you think|is it possible|would it be possible|do we (?:need|want)|do i (?:need|want)|should (?:we|i)|can (?:we|i|it|people|customers|visitors))\b(?=[^.!]*\?)/i,
  /\b(?:can|could|would|will) you do\b/i,
  /\b(?:either|some kind of|some sort of|something like|etc|and so on)\b/i,
  /\b(?:if|unless|depending|assuming|subject to|provided that)\b(?! you have any| you need| you'd like to (?:talk|know))/i,
  /\b(?:but )?not (?:at|for|before) (?:launch|now|the start|the moment)\b(?=[^a-z]*$)/i,
  /\b(?:can wait|not (?:urgent|essential|a priority)|low priority)\b/i,
];

/** The first word that keeps a statement open, exactly as the client typed it. */
export function hedgeIn(text: string): string | null {
  const source = plain(text);
  let best: { at: number; word: string } | null = null;
  for (const pattern of HEDGES) {
    const match = pattern.exec(source);
    if (match && (!best || match.index < best.at)) best = { at: match.index, word: text.slice(match.index, match.index + match[0].length) };
  }
  return best?.word ?? null;
}

const NEGATION =
  /\b(?:no|not|don't|do not|doesn't|does not|didn't|won't|will not|can't|cannot|isn't|aren't|haven't|hasn't|shouldn't|mustn't|without|never|skip|leave out|avoid|remove|drop|scrap|ditch|get rid of|rather not|exclud(?:e|ing)|nothing)\b/i;
const NOT_REALLY_NEGATIVE =
  /\b(?:no later than|no more than|no less than|not only|not just|why not|no problem|no worries|no rush|no hurry|don't (?:forget|hesitate|worry)|not sure|can't wait|cannot wait|don't know|do not know|not urgent|no idea|no budget yet)\b/gi;

export const isNegative = (text: string) => NEGATION.test(plain(text).replace(NOT_REALLY_NEGATIVE, " "));

export const VAGUE =
  /\b(?:modern|simple|clean|nice|nice-looking|good|good-looking|great|cool|sleek|beautiful|pretty|attractive|professional|premium|elegant|minimal(?:ist)?|fresh|classy|stylish|unique|catchy|eye-catching|trendy|high[- ]quality|quality|user[- ]friendly|easy to use|easy to navigate|fast|basic|proper|amazing|awesome|luxur(?:y|ious)|friendly|warm|fun|bold|decent)\b/gi;

const EXACT_DATE = `\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTHS})\\b(?:\\.?,? \\d{4})?|(?:${MONTHS})\\.? \\d{1,2}(?:st|nd|rd|th)?\\b(?:,? \\d{4})?|\\d{4}-\\d{2}-\\d{2}`;
const LOOSE_DATE = [
  "\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?",
  `(?:the )?(?:end|start|beginning|middle) of (?:the |next |this )?(?:${MONTHS}|month|week|year|summer|quarter)`,
  `(?:early|mid|late)[- ](?:${MONTHS})`,
  `(?:next|this) (?:week|month|year|summer|winter|spring|quarter|weekend|${WEEKDAYS})`,
  "(?:about |around |roughly )?(?:\\d+|an?|one|two|three|four|five|six|eight|ten|twelve|a couple of|a few)(?:[- ](?:to[- ])?\\d+)? (?:days?|weeks?|months?)",
  `(?:${MONTHS})(?: \\d{4})?\\b`,
  `(?:${WEEKDAYS}|tomorrow|christmas|diwali|eid|easter|holi|onam|pongal|new year(?:'s)?|summer|winter|spring|then)\\b`,
].join("|");
const RUSH = /\b(?:as soon as possible|a\.?s\.?a\.?p\.?|soon(?:er)?|quickly|quick|urgent(?:ly)?|right away|straight away|immediately|in a hurry|no rush|no hurry|speedy)\b/i;
const LEAD = "(?:by|before|within|no later than|until|due|on|in|for|around|about|from)";
const LAUNCH = /\b(?:live|launch(?:ed|ing)?|ready|up and running|be up|online by|finish(?:ed)?|done|complete(?:d)?|deliver(?:ed|y date)?|deadline|due|go(?:es|ing)? live|need(?:ed)? (?:it|this|the (?:site|website))|actually|instead|is fine|works|is ok(?:ay)?)\b/i;

export interface DateSignal {
  /** Offsets inside the clause, including any "by" before the date. */
  start: number;
  end: number;
  words: string;
  exact: boolean;
}

/** A date that says when the site is due. Opening days and class times are left alone. */
export function deadlineIn(text: string): DateSignal | null {
  const source = plain(text);
  const launch = LAUNCH.test(source);
  for (const [pattern, exact] of [[EXACT_DATE, true], [LOOSE_DATE, false]] as const) {
    const match = new RegExp(`(?:\\b(${LEAD}) )?(?:the )?(?<![\\w/])(${pattern})`, "i").exec(source);
    if (!match) continue;
    const firm = /^(?:by|before|within|no later than|due)$/i.test(match[1] ?? "");
    if (!launch && !firm) continue;
    return { start: match.index, end: match.index + match[0].length, words: text.slice(match.index, match.index + match[0].length), exact };
  }
  const rush = RUSH.exec(source);
  if (rush && !/\bquick (?:question|call|chat|note|update|links?)\b/i.test(source)) {
    return { start: rush.index, end: rush.index + rush[0].length, words: text.slice(rush.index, rush.index + rush[0].length), exact: false };
  }
  return null;
}

const CURRENCY = "₹|\\$|£|€|\\brs\\.?|\\binr|\\busd|\\bgbp|\\beur|\\baed";
const CURRENCY_AFTER = "rupees?|dollars?|pounds?|euros?|inr|usd|gbp|eur|aed|bucks";
const AMOUNT = "\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:k|lakhs?|thousand|crores?|million)\\b)?";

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
  const about = /\b(?:budget|spend|afford|invest|(?:we|i) can pay|(?:we|i)'ll pay|will pay you|keep (?:it|the cost|costs)|do (?:it|this) for|build (?:it|this) for)\b/i.exec(source);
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
  const phrase = money[0];
  const lead = phrase.length - phrase.trimStart().length;
  const hasCurrency = new RegExp(`${CURRENCY}|\\b(?:${CURRENCY_AFTER})\\b`, "i").test(phrase);
  const loose = /\b(?:around|about|roughly|like|approx|between|at least|over|to|and|or so|ish|give or take)\b|~|\d\s?-\s?\D?\d/i.test(`${phrase}${source.slice(money.index + phrase.length, money.index + phrase.length + 10)}`);
  return {
    start: money.index + lead,
    end: money.index + phrase.length,
    words: text.slice(money.index + lead, money.index + phrase.length),
    firm: hasCurrency && !loose,
    hasCurrency,
    hasAmount: true,
  };
}
