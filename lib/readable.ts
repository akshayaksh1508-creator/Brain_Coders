import { hindiIn, SCRIPT_SWAPS, type Rewrite } from "./hinglish";
import { plain, withoutSender } from "./text";
import type { Span } from "./types";

/** A message with its typing straightened out, and the way back to the client's own characters. */
export interface Readable {
  text: string;
  /** Turns a place in `text` into the same place in the original. */
  back: (span: Span) => Span;
}

interface Typed {
  text: string;
  /** Where each character starts and ends in the original. */
  from: number[];
  to: number[];
}

function swap({ text, from, to }: Typed, pattern: RegExp, put: (match: RegExpExecArray) => string): Typed {
  const next: Typed = { text: "", from: [], to: [] };
  let done = 0;
  const keep = (until: number) => {
    for (; done < until; done++) {
      next.from.push(from[done]);
      next.to.push(to[done]);
    }
  };
  for (const match of text.matchAll(pattern)) {
    const said = put(match);
    if (said === match[0]) continue;
    const end = match.index + match[0].length;
    next.text += text.slice(done, match.index) + said;
    keep(match.index);
    for (let i = 0; i < said.length; i++) {
      next.from.push(from[match.index]);
      next.to.push(to[end - 1]);
    }
    done = end;
  }
  next.text += text.slice(done);
  keep(text.length);
  return next;
}

/** Puts rewritten statements in place. Their pieces can come from anywhere inside the statement. */
function rewrite({ text, from, to }: Typed, changes: Rewrite[]): Typed {
  const next: Typed = { text: "", from: [], to: [] };
  const copy = (start: number, end: number) => {
    next.text += text.slice(start, end);
    next.from.push(...from.slice(start, end));
    next.to.push(...to.slice(start, end));
  };
  let done = 0;
  for (const { start, end, parts } of changes) {
    copy(done, start);
    for (const part of parts) {
      next.text += part.text;
      for (let i = 0; i < part.text.length; i++) {
        next.from.push(from[part.start]);
        next.to.push(to[part.end - 1]);
      }
    }
    done = end;
  }
  copy(done, text.length);
  return next;
}

/** Left behind by chat exports and web pages. */
const INVISIBLE = /[\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g;
const KEYCAP = /(\d)\uFE0F?\u20E3/g;
const EMOJI = /(?:(?![©®™])\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}])(?:[\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}\u{E0020}-\u{E007F}]|(?<=\u200D)\p{Extended_Pictographic})*/gu;
const CROSS = /^[❌❎✖✗✘🚫⛔👎🙅]/u;
/** People put these in front of each thing in a list. */
const LIST_MARK = /^[✅☑✔👉➡▶🔹🔸🔷🔶🔵🟠⭐📌📍]/u;
const DOUBT = /^[🤔🤷]/u;
const SAYS_NO = /(?:^|[.!?,;]\s*)(?:no|not|don'?t|do not|we don'?t|without|never|skip)\b[^.!?,;]*$/i;
const NEGATIVE_NEXT = /^\s*(?:no|not|don'?t|do not|we don'?t|without|never|skip)\b/i;
/** In "budget 15k 🙂 need it by 10 jan" the emoji stands where a comma would. */
const NEW_STATEMENT = /^\s*(?:we|i|our|my|no|not|need|want|please|pls|plz|can|could|would|should|must|will|add|budget|deadline|live|launch|also|maybe|perhaps|thanks?|hope|let|don'?t|by \d)\b/i;

/** "I'll send photos 🙏 can it be up soon?" is a statement and then a question. */
const NEW_QUESTION = /^\s*(?:can|could|would|will|is|are|do|does|how|what|when|who|where|which|should)\b[^.!?]*\?/i;
/** How much of the line around an emoji is looked at, so a message full of them stays quick. */
const NEARBY = 120;

/** "✅ Home ❌ Blog" and "Blog ❌" mean what they show. Other emoji say nothing about the work. */
function emojiWords(match: RegExpExecArray): string {
  const text = match.input;
  const end = match.index + match[0].length;
  const line = text.slice(Math.max(text.lastIndexOf("\n", match.index) + 1, match.index - NEARBY), match.index);
  const [rest] = text.slice(end, end + NEARBY).split("\n", 1);
  const starts = !withoutSender(line).trim();
  // "1. 👍" is the whole answer, so it stays.
  if (!/[\p{L}\p{N}]/u.test(line.replace(/^\W*\d{1,2}[.):]/, "") + rest)) return match[0];
  if (/^[❓❔⁉]/u.test(match[0])) return "? ";
  if (/^[❗❕‼]/u.test(match[0])) return "! ";
  const last = !/[\p{L}\p{N}]/u.test(rest);
  if (DOUBT.test(match[0]) && last && !starts) return "? ";
  if (CROSS.test(match[0])) {
    if (last && !starts) return SAYS_NO.test(line) ? " " : " no";
    return `${starts ? "• " : ", "}${NEGATIVE_NEXT.test(rest) ? "" : "no "}`;
  }
  if (starts) return "• ";
  if (NEW_QUESTION.test(rest) && !/[,;:.!?(]\s*$/.test(line)) return ". ";
  return !last && (LIST_MARK.test(match[0]) || NEW_STATEMENT.test(rest) || /^\s*\p{Lu}/u.test(rest)) && !/[,;:.!?(]\s*$/.test(line) ? ", " : " ";
}

/** Marks from chat apps and documents: "*bold*", "_italic_", "## Pages" and "[x] Blog". What is struck out is no longer wanted. */
const FORMATTING: [RegExp, string][] = [
  [/^[^\S\n]*#{1,6}[^\S\n]+/gm, ""],
  [/(?<=^[^\S\n]*[-*•][^\S\n]+)\[[ x]\][^\S\n]+/gim, ""],
  [/(?<![\w*])\*{1,3}(?=[^\s*][^*\n]*\*)|(?<=[^\s*])\*{1,3}(?![\w*])/g, ""],
  [/(?<![\w_])_{1,2}(?=[^\s_][^_\n]*_)|(?<=[^\s_])_{1,2}(?![\w_])/g, ""],
  [/(?<![\w~])~{1,2}(?=[^\s~][^~\n]*~)/g, "no "],
  [/(?<=[^\s~])~{1,2}(?![\w~])/g, ". "],
];

/** Code pasted from a web page. A script stands as one word that means nothing, so it is still listed as not used. Tags go. */
const CODE: [RegExp, string][] = [
  [/<(script|style)\b[^>]*>[^]*?<\/\1\s*>|<!--[^]*?-->/gi, "code. "],
  [/<\/?(?:script|style|a|abbr|article|b|blockquote|body|button|code|div|em|font|footer|form|h[1-6]|head|header|html|i|iframe|img|input|label|link|main|meta|nav|p|pre|s|section|small|span|strong|sub|sup|svg|table|tbody|td|th|thead|tr|u|ul|ol|video)(?:\s[^<>]*)?\/?>/gi, ""],
  [/<(?:br|hr|li)\s*\/?>/gi, " "],
];

const WEB_ADDRESS = /:\/\/|\bwww\b|@|\.\w+\//i;
const WHOLE_ADDRESS = /(?:@|\bwww\.|:\/\/)\S+\.(?:com|net|org|co|in|io|uk)$/i;
const FILE_OR_SITE = /^(?:com|net|org|js|ts|css|html?|php|pdf|docx?|xlsx?|pptx?|png|jpe?g|gif|svg|webp|mp[34]|zip|csv|txt)$/i;
/** Endings a business may have after its name, as in "kiln.in" and "kiln.studio". */
const SITE_ENDING = /^(?:co|in|io|uk|us|eu|ca|au|de|fr|ie|nz|sg|ae|me|tv|ai|app|dev|biz|info|site|store|studio|design|agency|shop(?! (?:page|section))|online(?! (?:book|order|pay|shop|form|store)))\b/;
const SHORT_FOR_SOMETHING = /(?:^|[\s(])(?:rs|mr|mrs|ms|dr|st|smt|shri|sri|prof|adv|pvt|govt|ph|tel|mob|opp|nr|vs|approx|e\.g|i\.e|eg|ie|a\.m|p\.m)$/i;
const AFTER_A_NUMBER = /^(?:am|pm|k|x|cm|mm|m|km|kg|g|gb|mb|hrs?|mins?|lakhs?|lacs?|crores?)\b/i;

/** Whether the space was left out here: "a menu page.no booking" and "gallery!We", but not "kiln.co.uk", "a.m" or "Node.js". */
function spaceLeftOut(text: string, mark: string, at: number): boolean {
  let start = at;
  while (start > 0 && at - start < 80 && /\S/.test(text[start - 1])) start--;
  const before = text.slice(start, at);
  const after = text.slice(at + mark.length, at + mark.length + 30);
  if (WEB_ADDRESS.test(before) && !(WHOLE_ADDRESS.test(before) && /^\p{Lu}/u.test(after))) return false;
  if (/[!?]/.test(mark) || mark.length > 1) return /^[\p{L}\d£$€₹]/u.test(after);
  if (/^[£$€₹]/.test(after)) return !SHORT_FOR_SOMETHING.test(before);
  const word = /^\p{L}[\p{L}']*/u.exec(after)?.[0];
  if (!word || (word.length === 1 && !/^[ai] /i.test(after))) return false;
  if (/(?:^|[^\p{L}\p{N}])\p{L}$/u.test(before) || SHORT_FOR_SOMETHING.test(before) || (/\d$/.test(before) && AFTER_A_NUMBER.test(word))) return false;
  return !FILE_OR_SITE.test(word) && !SITE_ENDING.test(after) && word !== "of";
}

const DOING = "send|share|give|provide|supply|write|bring|e?mail|upload|do|take|get|handle|pay|arrange|call|whatsapp|forward|pass|let|make|check|sort|choose|pick|design|register|buy|confirm|be|need|have|want|try";
const EXTRA = "(?:(?:also|just|then|probably|really) )*";
/** Apostrophes people leave out when typing fast, where the word can't mean anything else. */
const NO_APOSTROPHE: RegExp[] = [
  /\b(do|does|did|wo|ca|is|are|was|have|has|should|must|would|could)n(t)\b/gi,
  /\b([Ii])(m)\b/g,
  /\b(i|you|we|they)(ve)\b/gi,
  /\b(you|they)(re|ll|d)\b/gi,
  /\b(it|that)(ll)\b/gi,
  /\b(that|what|there|here|she|he)(s)\b/gi,
  /\b(it)(s)(?= (?:an?|the|not|just|easy|possible|ok|okay|fine|ready|live|called|too|been)\b)/gi,
  new RegExp(`\\b(i)(ll)(?= ${EXTRA}(?:${DOING})\\b)`, "gi"),
  new RegExp(`\\b(i|we)(d)(?= ${EXTRA}(?:like|love|prefer|want|rather|need)\\b)`, "gi"),
  new RegExp(`(?<=^|[.!?,;\\n]\\s*|\\b(?:and|but|so|then|where|when|which|that|if)\\s)(we)(ll)(?= ${EXTRA}(?:${DOING})\\b)`, "gi"),
  /(?<=^|[.!?\n]\s*)(we)(re)(?= (?:(?:also|just|currently) )*(?:opening|launching|starting|looking|after|hoping|planning|thinking|running|an?|based|moving|rebranding)\b)/gi,
];

/** Chat spellings with one meaning. */
const CHAT: [RegExp, string][] = [
  // "Would stickers be possible?" and "Is a blog possible?" ask for something without deciding on it.
  [/(?<=^|[.!?\n]\s*)(?:would|is|are) (?=(?!(?:it|that|this|these|those|they|there|you)\b)(?:[\p{L}'’-]+ ){1,5}(?:be )?possible\?)/giu, "maybe we need "],
  [/(?<=(?:^|[.!?\n]\s*)maybe we need (?:[\p{L}'’-]+ ){0,4}[\p{L}'’-]+) (?:be )?possible(?=\?)/giu, ""],
  [/\bwud\b/gi, "would"], [/\bshud\b/gi, "should"], [/\bcud\b/gi, "could"], [/\bwanna\b/gi, "want to"], [/\bgonna\b/gi, "going to"],
  [/\brn\b/g, "right now"], [/\b(?:tmrw|tmr|2moro|tomoro)\b/gi, "tomorrow"], [/\bpics?\b/gi, "photos"], [/\bhrs\b/gi, "hours"], [/\bpgs?\b/gi, "pages"],
  [/(?<=\p{L},? )n(?= \p{L})/gu, "and"], [/(?<=\b(?:site|website|logo|video|page|need|it) )4(?= (?:my|our|the|a)\b)/gi, "for"],
  [/\b(?:mke|mk)\b/gi, "make"], [/\bevryth?ing\b/gi, "everything"], [/\b(?:wen|whn)\b/gi, "when"], [/\b(?:bcz|bcoz|coz|cuz)\b/gi, "because"],
  // "Will drop photos tomorrow" and "will send footage": the sender is the client.
  [/(?<=^|[.!?\n]\s*)will (?:drop|send|share|provide)(?= )/gi, "I'll send"],
  [/(?<=(?:^|[.!?\n]\s*)also),(?= (?:we|i)\b)/gi, ""],
  [/(?<=\bsend )you all (?=(?:our|my|the)\b)/gi, ""],
  // "Got product photos" is something they have. "Got it" is not.
  [/(?<=^|[.!?\n]\s*)got (?=(?:\p{L}+ ){0,3}(?:photos|images|logo|footage|clips|content|text|script)\b)/giu, "We have "],
  [/(?<=\bcan (?:you|u) )(?:have|get) it (?:done|ready)(?= (?:by|before|in)\b)/gi, "do it"],
  // "Do you do business cards too?" is a possible extra, not a decision.
  [/(?<=^|[.!?\n,]\s*|\bby the way,? )do (?:you|u) (?:also )?do (?=\p{L})/giu, "maybe we need "],
  [/(?<=\p{L}|['’"])\s+[-–—]\s+(?=(?:we )?need (?:a|an|the|\d)\b)/gu, ". "],
  // "You write the script" gives the freelancer the job.
  [/(?<=^|[.!?\n]\s*)you (?=(?:write|design|shoot|edit|record|handle|arrange|choose|make) (?:the|a|an|all)\b)/gi, "please "],
  // "4 videos, around 5 mins each" describes the videos.
  [/(?<=\b(?:videos?|reels?|films?|teasers?|ads?|clips?|intros?)), (?=(?:around |about |approx )?\d+ ?(?:secs?|seconds?|mins?|minutes?)\b)/gi, " of "],
];

const SHORT_FORMS = /\b(?:faqs?|seo|upi|sms|pdfs?|gst|vat|inr|usd|gbp|aed|crm|qr|uk|usa|uae|ngo|tv|id)\b/g;
/** "WE NEED A GALLERY" reads like "We need a gallery". */
const calm = (text: string) =>
  text.replace(/[^\n.!?]+/g, (part) => {
    if (part !== part.toUpperCase() || (part.match(/\p{L}/gu) ?? []).length < 10 || !/\S\s+\S+\s+\S/.test(part)) return part;
    const quiet = part.toLowerCase().replace(SHORT_FORMS, (word) => word.toUpperCase()).replace(/\p{L}/u, (letter) => letter.toUpperCase());
    return quiet.length === part.length ? quiet : part;
  });

/**
 * Reads past the way a message was typed: emoji, double spaces, and spaces or apostrophes that were left out.
 * The cards still quote the original, so nothing here changes what the client sees.
 */
export function readable(message: string): Readable {
  let typed: Typed = { text: plain(message), from: [], to: [] };
  for (let i = 0; i < message.length; i++) {
    typed.from.push(i);
    typed.to.push(i + 1);
  }
  typed = swap(typed, INVISIBLE, () => "");
  for (const [pattern, instead] of [...CODE, ...FORMATTING]) typed = swap(typed, pattern, () => instead);
  typed = swap(typed, KEYCAP, (match) => `${match[1]}. `);
  typed = swap(typed, EMOJI, emojiWords);
  typed = swap(typed, /[^\S\n]{2,}|[^\S\n ]/g, () => " ");
  typed = swap(typed, /[.!?]+(?=[^\s.!?])/g, (match) => (spaceLeftOut(match.input, match[0], match.index) ? `${match[0]} ` : match[0]));
  typed = swap(typed, /(?<=\p{L}\)?|\d\)?)[,;](?=\p{L})|(?<=\p{L}),(?=[\d£$€₹])|(?<=\p{L}):(?=[\p{L}\d£$€₹])|(?<=(?:^|[\s:,;])\(?\d{1,2})\)(?=\p{L})/gmu, (match) => `${match[0]} `);
  typed.text = typed.text.split("\n").map((line) => line.slice(0, line.length - withoutSender(line).length) + calm(withoutSender(line))).join("\n");
  for (const pattern of NO_APOSTROPHE) typed = swap(typed, pattern, (match) => `${match[1]}${/nt$/i.test(match[0]) ? "n" : ""}'${match[2]}`);
  for (const [pattern, instead] of CHAT) typed = swap(typed, pattern, () => instead);
  for (const [pattern, put] of SCRIPT_SWAPS) typed = swap(typed, pattern, (match) => put(match[0]));
  let line = 0;
  const changes = typed.text.split("\n").flatMap((words) => {
    const said = withoutSender(words);
    const found = hindiIn(said, line + words.length - said.length);
    line += words.length + 1;
    return found;
  });
  if (changes.length) typed = rewrite(typed, changes);
  const { text, from, to } = typed;
  return { text, back: ({ start, end }) => (end > start ? { start: Math.min(...from.slice(start, end)), end: Math.max(...to.slice(start, end)) } : { start: from[start] ?? message.length, end: from[start] ?? message.length }) };
}
