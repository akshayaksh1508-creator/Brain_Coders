import type { CardView } from "./board";
import { voice, type Voice } from "./client";
import { ruledOut } from "./copy";
import { readable } from "./readable";
import { anyDateIn, hedgeIn, isNegative, MONTHS, onlyDate, PRICE_FOR_OTHERS, saysAmount } from "./signals";
import { APOLOGY, contentTokens, CORRECTS, lowerFirst, plain, tokens, upperFirst, withApostrophes } from "./text";
import type { Column, Reading } from "./types";

export interface Answer {
  /** Where the client's words put the card. Unclear answers stay in Ask. */
  column: Column;
  reading: Reading;
  title: string;
  note?: string;
}

/** A name or a company. Never a capitalised yes or no. */
export const NAMES = "(?!(?:Yes|Yeah|No|Nope|Ok|Okay|Sure)\\b)[A-Z][\\w.'’-]*(?: (?:[A-Z][\\w.'’-]*|&|and|of|the)){0,5}";

const YES = "yes|yeah|yea|yep|yup|definitely|absolutely|certainly|of course|exactly|correct|indeed|true|that's (?:right|correct)|please do|ji haan|haan ji|haan|zaroor|bilkul|chahiye";
const YES_FIRST = new RegExp(`^(?:(?:${YES})\\b|(?:ha|please|(?:i|we|they|it|people) (?:do|would|will|should|are|is))(?=[\\s.!]*$))[\\s,.!:;-]*`, "i");
const NO_FIRST = /^(?:no+|nope|nah|not really|(?:of course|definitely|absolutely|certainly) not|nahi|nahin|nhi)\b(?! (?:problem|worries|issue|rush|hurry|more than|later than|less than|preference|idea|budget yet|date yet))[\s,.!:;-]*(?:(?:thanks|thank you|need(?: for (?:it|that|them))?|way|sorry|chahiye)\b[\s,.!-]*)?/i;
/** "Ok," and "Great question!" in front of the real answer. */
const OPENER = new RegExp(
  `^(?:(?:(?:(?:great|perfect|good|well|right|cool|fine|lovely)(?: (?:question|point|idea|one|stuff))?|to answer your questions?)[,.!:]+\\s*|(?:${CORRECTS}|ok|okay|oh|ah|so|um|hmm|thanks|sure)[\\s,:.!-]+)(?=[a-z0-9£$€₹]))+`,
  "i",
);
const SORRY_FIRST = new RegExp(`^${APOLOGY}[\\s,.:;!-]+(?=[a-z0-9£$€₹])`, "i");
const SORRY_LAST = new RegExp(`[\\s,.;!-]+${APOLOGY}[\\s.!]*$`, "i");
const FEELS_FINE = "good|great|nice|fine|ok|okay|perfect|lovely|cool|alright|all right|brilliant|awesome|amazing|excellent|fab";
const VAGUE_APPROVAL = new RegExp(
  `^(?:(?:(?:that|it|this|everything|all)(?:'s| is| all)? |(?:(?:that|it|this|everything|all) )?(?:looks?|sounds?|seems?|should be|would be) |i'm |we're )?(?:all )?(?:${FEELS_FINE})|right|fair enough|works for (?:me|us)|that works|agreed|got it|noted|sure(?: thing)?|understood|(?:happy|fine) (?:with (?:that|it|this)|by (?:me|us))|no (?:problem|worries|issue)s?|theek hai|theek|accha(?: lag raha hai)?|[👍👌🙂😊✅]+)(?:[.,!\\s]*(?:thanks|thank you|for now|(?:to|by|with|for) (?:me|us)|[👍👌🙂😊✅]))*[\\s.!]*$`,
  "iu",
);
/** Said after a yes, these add nothing: "Yes, no problem", "Yes, that's fine". */
const ADDS_NOTHING =
  /^(?:(?:please|pls|thanks|thank you|no (?:problem|worries|issue)s?|(?:that|it|this)(?:'s| is| would be| will be|'d be)? (?:fine|right|correct|ok|okay|great|good|perfect|lovely|nice|ideal|brilliant|works|helpful|it)|(?:would|will) be (?:great|good|nice|lovely|perfect|ideal|brilliant)|(?:sounds|looks) (?:good|great|perfect|fine)|great|good|perfect|lovely|fine|ok|okay|sure|yes|definitely|absolutely|certainly|of course|exactly|correct|indeed|why not|for sure|go ahead|(?:add|include|do|have|put|use|take|keep|make) (?:it|that|them|this)(?: in| on)?|(?:i|we|you|they|it|people|customers|clients|visitors) (?:(?:do|would|will|are|should|is|can)(?: be)?|(?:(?:do|would|definitely|really) )*(?:want|need|like|love|prefer)(?: (?:to|it|that|them|this))?)|(?:we|i)'d (?:like|love) (?:it|that|them|this|to)|chahiye|ji|haan)\b[\s,.!:;-]*)+$/i;
/** "That's all", "the usual" and "just those" name nothing new. */
const SAYS_LITTLE =
  /^(?:(?:you know|just|only|the|all|any|some|our|as|like)\b[\s,]*)*(?:usual|normal|standard|basics?|same|stuff|things?|something|anything|everything|whatever|that's (?:all|it)|that is (?:all|it)|(?:those|these|them|the ones?)(?: \w+)?|no (?:others?|more)|nothing (?:else|more|special|specific|fancy|in particular)|as (?:above|before|discussed)|etc)(?: (?:stuff|things?|ones?|pages?|features?|please|really))*[\s.!]*$/i;
const LEAVES_IT_TO_US = /\b(?:up to you|your (?:call|choice)|you (?:decide|choose|pick)|(?:don't|do not) (?:mind|care)|not (?:fussed|bothered)|no (?:strong )?(?:preference|opinion)|(?:doesn't|does not) matter|(?:whatever|whichever)\b|either (?:way|is))/i;
const NOT_SETTLED =
  /^yes[\s,/]*no[\s.!]*$|\b(?:yes and no|(?:as|so) long as|(?:haven't|have not|not) (?:really )?(?:thought|decided|settled|agreed|got that far)|(?:let me|^(?:will|need to|have to)|(?:i|we)(?:'ll| will| need to| have to| must| should)(?: just| first| have to)*) (?:check|think|ask|discuss|confirm|decide|see|talk|speak|get back|come back|let you know)|(?:will|'ll|needs? to|has to) (?:decide|confirm|let you know)|get back to you|waiting (?:for|on|to)|no (?:idea|clue)|says? (?:yes|no|not)|tbd|tbc|pata nahi|soch rahe)\b/i;
const NOT_NOW = /\b(?:(?:come |comes )?later(?: on)?|not (?:at launch|for launch|now|for now|right now|just now|yet|at the moment|at this (?:stage|point)|initially|to start with|this time)|after (?:the )?launch|(?:in )?phase (?:2|two)|in (?:the )?future|(?<!\b(?:by|before|for|from|until) )next (?:year|month|season|summer|winter|spring|time)|abhi nahi|baad mein)\b/i;
const LEFT_OUT = /\b(?:(?:leave|left|leaving) (?:(?:it|that|them|this) )?out|not (?:needed|required|necessary|wanted)|no need|skip(?: (?:it|that|them|this))?|(?:drop|scrap|scratch|cancel|remove|forget(?: about)?) (?:it|that|them)|never ?mind|take (?:it|that|them) (?:out|off)|(?:don't|do not) bother|decided against|rather not|mat daalo|hata do|(?:nahi|nhi|nahin) chahiye)\b/i;
/** After a yes, "but we don't need it at launch", "not needed now" and "we can launch without it" say the opposite. */
const TAKES_BACK = /\b(?:(?:(?:don't|do not|doesn't|does not|won't) (?:\w+ )?(?:need|want|require)|(?<!\b(?:don't|do not|can't|cannot|won't|never|not) (?:\w+ ){0,3})(?:leave|leaving|skip|drop|scrap|remove|without)) (?:it|that|them|this|one)\b(?! to\b)|(?:(?:not|isn't|aren't) (?:\w+ )?(?:needed|required|necessary|wanted|essential|important)|no need)(?=[\s.!]*$| (?:now|yet|at|right|just|straight|until|initially|immediately|for (?:now|(?:the )?launch))\b))/i;
/** "We don't need it at launch" adds nothing to a no. */
const SAME_NO = /^(?:(?:we|i|you|it|it's|that's) )?(?:(?:don't|do not|doesn't|does not|won't) (?:\w+ )?(?:need|want|require) (?:it|that|them|this|one|any)|(?:is )?not (?:\w+ )?(?:needed|required|necessary|wanted))(?: (?:at all|now|yet|right now|at the moment|for now|(?:at|for) (?:the )?launch))*[\s.!]*$/i;
/** Without a "yes", an answer still needs to ask for the thing. "People love our classes" does not. */
const ASKS_FOR_IT = /\byes\b|^(?:to |(?:people|they|customers|visitors) (?:can|should|will) )?(?:order|book|buy|pay)\b|\b(?:want|need|would like|'d like|'d love|add|include|take|accept|let|allow|charge|should|must|online|on the (?:web ?)?site)\b|\blaunch\b/i;
const ANOTHER_WAY = /\b(?:contact|call|ring|phone|telephone|e-?mail|text|message|whatsapp|dm|in person|cash|bank transfer|another way|walk[- ]?ins?|on (?:delivery|collection|arrival|pick ?up)|(?:in|at) (?:the |our |my )?(?:door|desk|counter|till|reception|shop|store|studio|salon|cafe|café|restaurant|bakery|office|clinic|gym|school|venue)|just (?:for )?read(?:ing)?|only (?:for )?read(?:ing)?)\b/i;
const ON_THE_SITE = /\b(?:online|on (?:the|our) (?:web ?)?site|through (?:the|our) (?:web ?)?site|on it)\b/i;
const SAYS_WHERE = /\b(?:online|site|website|pages?|forms?)\b/i;
const CLIENT_SIDE = /\b(?:we|i|us|me|my|our|he|she|they)\b/i;
const OUR_SIDE = /^(?:you|u|yourself|your (?:team|side))(?:,? (?:please|pls|thanks|guys))*[\s.!]*$|\b(?:you|u) (?:can|could|should|will|would|to|do|write|take|handle|sort|supply|arrange|provide|source|create|plan)\b|\bplan for (?:it|that|them)\b|\bplease (?:plan|write|source|arrange|supply|provide|create|take|sort|handle|do|use)\b/i;
const SUPPLY_WORD = /^(?:we|i|us|me|will|can|we'll|i'll|we've|i've|have|has|got|already|send|supply|provide|give|share|do|handle|sort|arrange|upload|email|write|make|take|bring|both|all|everyth(?:ing)?|them|it|those|that|the|to|you|over|on|by|and|our|my|a|an|name|please|of|be|own)$/;
const POINTS_BACK = /\b(?:it|them|that|this|those|these|one|ones)\b/i;
/** "No they can call" explains a no. "No group classes" is about something else. */
const NO_SOMETHING = /^no (?!(?:they|people|customers|visitors|clients|members|we|i|you|it|its|it's|that|that's|this|just|only|not|call|contact|email|message|whatsapp|by|in|at|on|for|because|as|since|please|sorry|but|and|need|one|way|thanks|thank)\b)\w/i;
const HOW_FIRM = /\b(?:firm|fixed|room|flexible|limit|max(?:imum)?|first)\b/i;
const CURRENCY = /\b(?:rupees?|inr|dollars?|usd|pounds?|gbp|euros?|eur|aed)\b/i;
/** Words that only start with a capital because they start a sentence. Names keep theirs. */
const SMALL_START =
  /^(?:a|an|the|we|our|my|your|you|they|their|he|she|it|this|that|these|those|there|people|customers|clients|visitors|members|students|patients|guests|staff|anyone|everyone|someone|around|about|roughly|approximately|between|under|over|up|at|on|in|by|from|for|with|without|before|after|until|only|just|but|and|or|so|no|not|if|when|once|as|both|all|any|some|each|every|to|take|add|please|contact|call|email|let|keep|make|use|show|send|charge|should|can|must|will|maximum|max|minimum|less|more|full|part|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|fifty|home|next|end|start|beginning|middle|early|mid|late|tomorrow|through|via|using|like|cash|bank|because|since|another|me|us)\b/i;
const SUBJECT: Record<string, string> = { "How people pay": "Payment", "Page names": "Pages", "Where form messages go": "Form messages" };

const smallStart = (text: string) => (SMALL_START.test(text) ? lowerFirst(text) : text);
const lettersIn = (text: string) => /[\p{L}\p{N}]/u.test(text);
const withoutLater = (text: string) => text.replace(new RegExp(NOT_NOW, "gi"), " ");
const tidy = (title: string) => title.replace(/[\s,]*\b(?:please|pls)$/i, "").replace(/[\s,;:.!-]+$/, "");

/** The reply without its greeting, thanks and "Ok,". */
function withoutPleasantries(reply: string): string {
  return withApostrophes(plain(reply))
    .replace(/^(?:hi|hello|hey|hiya|dear)(?: (?!yes\b|no\b)[a-z][\w.'-]*)?[,!.:]\s*/i, "")
    .replace(SORRY_LAST, "")
    .replace(SORRY_FIRST, "")
    .replace(new RegExp(`(?:^|[\\s,.!-]+)(?:[Mm]any )?(?:[Tt]hanks|[Tt]hank you|[Tt]hx|[Cc]heers)(?: (?:so much|a lot|again))?(?:[\\s,!.-]+${NAMES})?[\\s.!]*$`), "")
    .trim()
    .replace(OPENER, "")
    // "And yes, people can book" still starts with a yes.
    .replace(/^(?:and|also|so|then|well)[\s,]+(?=(?:yes|yeah|yep|no|nope)\b)/i, "");
}

/** "Yes", "No thanks" and "Looks good" say nothing about which question they answer. */
export const isShort = (reply: string) => [YES_FIRST, NO_FIRST, VAGUE_APPROVAL].some((pattern) => pattern.test(withoutPleasantries(reply)));

/** One reply next to the question it answers. */
interface Reply {
  view: CardView;
  /** Exactly what the client wrote. */
  said: string;
  /** The same without "Hi Asha," or "Thanks, Priya". */
  text: string;
  /** The part of the question that needs an answer, with quoted words taken out. */
  asks: string;
  /** What the question is about, without the doubt that made it a question. */
  subject: string;
  yes: boolean;
  no: boolean;
  /** Whatever follows the yes or no. */
  rest: string;
  bareYes: boolean;
  bareNo: boolean;
  /** "Later" and "not at launch". */
  notNow: boolean;
}

function read(words: string, view: CardView): Reply {
  const said = words.trim().replace(/\s+/g, " ");
  const text = withoutPleasantries(said);
  const question = plain(view.question ?? "").replace(/"[^"]*"/g, "it").split(/(?<=[.!?])(?<!\b(?:e\.g|i\.e)\.)\s+/).filter(Boolean).pop() ?? "";
  const asks = question.replace(/^if [^,]+, |^just to confirm: /i, "").trim();
  const title = view.wording.replace(/, (?:maybe(?: later)?|who supplies them)$/i, "");
  // "We will" answers "Who will supply the photos?". It is only a yes to a yes or no question.
  const person = /^who\b/i.test(asks) && /^(?:i|we|they|it|people) \w+[\s.!]*$/i.test(text);
  const no = NO_FIRST.exec(text);
  const yes = no || person ? null : YES_FIRST.exec(text);
  const rest = tidy(text.slice((no ?? yes)?.[0].length ?? 0)).replace(OPENER, "");
  return {
    view, said, text, asks, rest, subject: SUBJECT[title] ?? title, yes: Boolean(yes), no: Boolean(no), notNow: NOT_NOW.test(text),
    bareYes: Boolean(yes) && (!lettersIn(rest) || ADDS_NOTHING.test(rest)), bareNo: Boolean(no) && !lettersIn(rest),
  };
}

const confirm = (title: string): Answer => ({ column: "confirmed", reading: "confirmed", title: upperFirst(tidy(title)) });
const exclude = (title: string): Answer => ({ column: "excluded", reading: "exclusion", title: upperFirst(tidy(title)) });
const hold = ({ said, view }: Reply, note = `Client replied: “${said}”`): Answer => ({ column: "ask", reading: "unclear", title: view.wording, note });
const unanswered = (reply: Reply, why = "doesn’t answer this") => hold(reply, `Client replied “${reply.said}”, which ${why}. Keep it open until they do.`);

const NEW_ANSWER = new RegExp(`(?<=[\\s,.;:!-])(?<![\\s,.;:!-](?:oh|no|ah|hmm|oops|hang on|hold on)[\\s,.!-]+)(?=(?:no[\\s,.!-]+)?${CORRECTS})`, "gi");
/** "Actually" often starts a detail, and "no, sorry" is still a no. The others always replace something. */
const REPLACES = new RegExp(`^(?!actually\\b|i mean\\b)(?:no[\\s,.!-]+)?${CORRECTS}`, "i");
const withoutJoiner = (text: string) => text.trim().replace(/(?<![\s,;:–—-])[\s,;:–—-]+(?:\b(?:but|and|or|so|oh)\b[\s,;:–—-]*)?$/i, "");

/** Whether two answers to one question say different things. */
export const clash = (first: Answer, second: Answer, { card }: CardView) =>
  first.column !== "ask" && second.column !== "ask" &&
  (first.column !== second.column || (["budget", "deadline"].includes(card.topic) && first.title !== second.title));

/** The separate answers in "Yes please. Actually no" and "£2,000, sorry, £3,000". Usually there is one. */
export function answersIn(reply: string, view: CardView, words?: Voice): string[] {
  const cuts = [...plain(reply).matchAll(NEW_ANSWER)].map((match) => match.index);
  const answers: string[] = [];
  let start = 0;
  cuts.forEach((cut, index) => {
    if (!clash(settle(reply.slice(start, cut), view, words), settle(reply.slice(cut, cuts[index + 1]), view, words), view)) return;
    answers.push(reply.slice(start, cut));
    start = cut;
  });
  return [...answers.map(withoutJoiner), reply.slice(start).trim()];
}

/** Decide what column, reading, and title a client's reply produces for a question card. */
export function interpretReply(replyText: string, view: CardView, words: Voice = voice(null)): Answer {
  const clean = readable(replyText).text.replace(/^[\s•]+/, "");
  const answer = decide(clean, view, words);
  // A note quotes the reply as it was typed.
  const quoted = (text: string) => `“${text.trim().replace(/\s+/g, " ")}”`;
  return answer.note ? { ...answer, note: answer.note.replace(quoted(clean), () => quoted(replyText)) } : answer;
}

function decide(replyText: string, view: CardView, words: Voice): Answer {
  const answer = settle(replyText, view, words);
  if (answer.column === "ask") return answer;
  const source = plain(replyText);
  const undone = [...source.matchAll(NEW_ANSWER)].some(({ index }) => {
    const after = source.slice(index);
    return /[,.;!-]\s*$/.test(source.slice(0, index)) && REPLACES.test(after) && !(answer.column === "excluded" && /^sorry\b/i.test(after)) && settle(replyText.slice(index), view, words).column === "ask";
  });
  // The client changed their mind, so neither half can settle the question.
  return undone || answersIn(replyText, view, words).length > 1 ? hold(read(replyText, view)) : answer;
}

/** What one answer says, when the client didn't take any of it back. */
function settle(replyText: string, view: CardView, words: Voice = voice(null)): Answer {
  const reply = read(replyText, view);
  const { said, text, asks } = reply;
  if (text.replace(/\b(?:https?:|www\.)\S+/gi, "").includes("?")) return hold(reply, `Client asked: “${said}”`);
  if (!text || VAGUE_APPROVAL.test(text)) return hold(reply, `Client replied “${said}” — too vague to confirm. Keep open until they give a clear answer.`);
  if (LEAVES_IT_TO_US.test(text) || NOT_SETTLED.test(text)) return hold(reply);
  if (!reply.bareYes && hedgeIn(withoutLater(text))) return hold(reply);

  const settled = view.card.home !== "ask" ? view.card : view.home !== "ask" ? view : null;
  if (settled && /^is it right\b/i.test(asks)) return recheck(reply, settled);
  if (view.card.topic === "deadline") return dateAnswer(reply, words.due);
  if (view.card.topic === "budget") return budgetAnswer(reply);
  if (/^(?:(?:will|can|could|would) you (?:(?:also|please) )?|who will )(?:supply|provide|send|share|arrange)\b|^do you (?:already )?have\b/i.test(asks)) return supplyAnswer(reply);
  return featureAnswer(reply);
}

/** A card the client already settled is only being checked, so a yes puts it back. */
function recheck(reply: Reply, { home, reading }: { home: Column; reading: Reading }): Answer {
  const { wording } = reply.view;
  if (!reply.yes || reply.notNow) return hold(reply);
  return { column: home, reading, title: reply.bareYes ? wording : `${reading === "exclusion" ? ruledOut(wording) : wording}: ${smallStart(reply.rest)}` };
}

function when(due: string, lead: string, words: string): string {
  const date = smallStart(words);
  const length = /^(?:(?:about|around|roughly) )?(?:\d+|an?|one|two|three|four|five|six|eight|ten|twelve|a couple of|a few)\b.*(?:days?|weeks?|months?)$/i.test(date);
  const rough = /^(?:about|around|roughly)$/.test(lead);
  if (length) return `${due} ${lead && !rough ? lead : "in"} ${rough ? `${lead} ` : ""}${date}`;
  if (lead && !/^(?:for|due|until)$/.test(lead)) return `${due} ${lead} ${date}`;
  if (/^(?:next|this|tomorrow)\b/i.test(date)) return `${due} ${date}`;
  return `${due} ${new RegExp(`^(?:(?:early|mid|late)[- ])?(?:${MONTHS})(?: \\d{4})?$`, "i").test(date) ? "in" : "by"} ${date}`;
}

function dateAnswer(reply: Reply, due: string): Answer {
  const { view, said, text, asks, subject, yes, no, rest, bareYes } = reply;
  const found = anyDateIn(text);
  const [, first, second] = /^(\d{1,2})[/.](\d{1,2})/.exec(found?.date ?? "") ?? [];
  if (first && first !== second && Number(first) < 13 && Number(second) < 13) return hold(reply, `Client replied “${said}”. Check whether the day or the month comes first.`);
  if (found) {
    if (isNegative(no ? rest : text)) return hold(reply);
    return confirm(onlyDate(text) ? when(due, found.lead, found.date) : `${subject === "Deadline" ? subject : "Launch date"}: ${smallStart(yes || no ? rest : text)}`);
  }
  // "Is 14 February a firm date, or is there some room?" can be answered without the date.
  const asked = anyDateIn(view.question ?? "");
  if (asked && (HOW_FIRM.test(text) || (yes && !/\bmonth first\b/i.test(asks)))) return confirm(`${when(due, asked.lead, asked.date)}${bareYes ? "" : `, ${lowerFirst(rest)}`}`);
  return unanswered(reply, "gives no date");
}

function budgetAnswer(reply: Reply): Answer {
  const { text, asks, subject, yes, no, rest, bareYes } = reply;
  const figure = yes || no ? rest : text;
  if (PRICE_FOR_OTHERS.test(text) && !/\bbudget\b/i.test(text)) return hold(reply);
  // "We can't go over £2,000" sets a limit. "We can't pay £2,000" does not.
  if (isNegative(figure) && !/\b(?:more than|over|above|exceed|beyond|higher)\b/i.test(figure)) return hold(reply);
  if (saysAmount(text)) {
    const said = figure
      // "Budget wise we can go up to ₹60,000" gives a figure. The rest only leads up to it.
      .replace(/^(?:(?:and|so|as for|for|regarding|in terms of|on) )?(?:(?:the|our|my) )?budget[- ]?wise[\s,:-]*/i, "")
      .replace(/^(?:we|i)(?:(?:'d| would| can(?!'t|not)| could| will|'ll| have|'ve| are|'re|'m| am)(?: (?:only|just|probably|like to|happy to))?)+ (?:(?:go|spend|pay|do|manage|stretch|afford|budgeted|got|thinking(?: of)?) )?(?:to )?(?=(?:about |around |roughly |up to |max |maximum |under |between )?[₹$£€\d])/i, "")
      .replace(/^(?:(?:make|set|call|change) (?=(?:(?:our|my|the|total) )*(?:budget|it|that)\b))?(?:(?:our|my|the|total) )*(?:budget(?:'s| is| of| at| to| would be| will be)?|(?:it|that)(?= (?:to )?\D{0,2}\d)(?: to)?)?\s*:?\s*/i, "").replace(/[\s,]+(?:i meant?|instead)$/i, "");
    return confirm(`Budget: ${smallStart(said)}`);
  }
  const settles = CURRENCY.test(text) || ((yes || HOW_FIRM.test(text)) && !/\bwhich currency\b/i.test(asks));
  if (/\d/.test(subject) && settles) return confirm(`${subject}${bareYes ? "" : `, ${lowerFirst(rest)}`}`);
  return unanswered(reply, "gives no figure");
}

/** "Who will supply the photos?" and "Do you already have a domain?" */
function supplyAnswer(reply: Reply): Answer {
  const { text, asks, subject, yes, no, rest, bareYes } = reply;
  const askedThem = !/^who\b/i.test(asks);
  if (no || isNegative(text)) return hold(reply);
  if (bareYes && !askedThem) return unanswered(reply);
  const parts = subject.split(/\s*(?:,|&|\band\b)\s*/i).filter((part) => contentTokens(part).length);
  const missed = parts.filter((part) => !contentTokens(part).some((word) => tokens(text).includes(word)));
  // "We'll send the photos" leaves the text open.
  if (missed.length > 0 && missed.length < parts.length && !/\b(?:both|all|everything|the rest)\b/i.test(text)) return hold(reply);
  if (OUR_SIDE.test(text)) return /\b(?:we|i)(?:'ll| will| can)\b/i.test(text) ? hold(reply) : confirm(`${subject}, supplied by us`);
  if (!(yes && askedThem) && !CLIENT_SIDE.test(text)) return hold(reply);
  const known = new Set(contentTokens(subject));
  const extra = tokens(rest).some((word) => !known.has(word) && !SUPPLY_WORD.test(word));
  return { column: "provides", reading: "confirmed", title: `The ${lowerFirst(subject.replace(/^the /i, ""))}${extra ? `: ${smallStart(rest)}` : ""}` };
}

/** Everything else: whether something is wanted, and which, who or where. */
function featureAnswer(reply: Reply): Answer {
  const { view, text, asks, subject, yes, no, rest, bareYes, bareNo, notNow } = reply;
  const yesOrNo = /^(?:should|shall|do|does|did|is|are|was|will|would|can|could|have|has|may|must)\b/i.test(asks);
  const either = /\bor\b/i.test(asks) && !/\bor (?:not|be left out|come later|is that for later)\b/i.test(asks);
  const reading = /\bjust for reading\b/i.test(asks);
  const onTheSite = /\bon the site\b/i.test(asks) && !SAYS_WHERE.test(subject);
  const siteQuestion = /\bon the site\b/i.test(asks);
  const heading = onTheSite && (yesOrNo || ON_THE_SITE.test(text)) ? `${subject} on the site` : subject;
  const saysWhen = /\b(?:at|for) (?:the )?launch\b/i.test(text) ? " at launch" : /\b(?:now|yet|at the moment|initially|to start with)\b/i.test(text) ? " for now" : "";
  const limit = /\bat launch\b/i.test(heading) ? "" : LEFT_OUT.test(text) ? saysWhen : /\blaunch\b/i.test(`${asks} ${text}`) ? " at launch" : notNow ? " for now" : "";
  const nothing = `${ruledOut(onTheSite ? `${subject} on the site` : heading)}${limit}`;
  /** The second half of "Do you want a blog, and if so, who will write it?" */
  const alsoAsks = /\band if so, (.+)$/i.exec(asks)?.[1] ?? "";

  const about = contentTokens(subject);
  const asked = new Set([...about, ...tokens(asks), "able", "both"]);
  const things = (part: string) => contentTokens(part).filter((word) => !/^(?:no|not|never|any|able|take|offer|accept|use|allow|let|they|them|he|she|everyone|anyone|\w+n't)$/.test(word));
  const names = (part: string) => about.length > 0 && about.every((word) => tokens(part).includes(word)) && !POINTS_BACK.test(part);
  /** "People should book on the site" only repeats the question. */
  const repeats = (part: string) => !alsoAsks && !isNegative(part) && things(part).every((word) => asked.has(word));
  /** "We don't want booking" rules out class booking. */
  const rulesItOut = (part: string) => isNegative(part) && (names(part) || (things(part).length > 0 && things(part).every((word) => asked.has(word))));

  /** The answer with its subject in front, so the line still makes sense on its own. */
  const line = (lead: string, details: string) => {
    const left = (siteQuestion ? details.replace(/^(?:(?:on|through|via) (?:the|our) (?:web ?)?site|online)\b[\s,.]*|\s+(?:on|through|via) (?:the|our) (?:web ?)?site$/gi, "") : details)
      .replace(/^(?:as |be )?(?:part of|at|for|from|with) (?:the )?launch\b[\s,.]*/i, "")
      .replace(/^(?:please|pls)\b[\s,.]*/i, "");
    if (!lettersIn(left) || (ADDS_NOTHING.test(left) && !/^who\b/i.test(asks)) || (lead === nothing && SAME_NO.test(left))) return lead;
    const joins = lead === nothing ? /^(?:but|and|except)\b/i : /^(?:but|although|though|and|only|just|except|from|with|for|at|on|in|by|until|as|when|once|after|before)\b/i;
    return joins.test(left) ? `${lead}, ${lowerFirst(left)}` : `${lead}: ${smallStart(left)}`;
  };
  const instead = () => exclude(line(nothing, rest));

  if (!yesOrNo && SAYS_LITTLE.test(text)) return unanswered(reply);
  if (rulesItOut(text.split(/[,;.]/)[0]) && !yes && !bareNo && !LEFT_OUT.test(text) && !notNow) return exclude(text);
  if (NO_SOMETHING.test(text)) return hold(reply);

  // The question offered the site or another way, and they picked the other.
  if (siteQuestion && either && !yes && ANOTHER_WAY.test(text) && !ON_THE_SITE.test(text) && !/\b(?:both|upi|card|link)\b/i.test(text)) return instead();
  if (reading && /\bread(?:ing)?\b/i.test(text) && !isNegative(text)) return instead();

  if (notNow) {
    const besides = withoutLater(rest).replace(/\b(?:please|pls|that|it|this|can|could|should|would|do|we|we'll|i|i'll|will|be|but|for|maybe|and)\b/gi, " ");
    if (!lettersIn(besides) || (yesOrNo && !yes && !/\b(?:now|launch|site|online)\b/i.test(besides))) return /\blaunch\b/i.test(asks) || /\bnot\b|\babhi nahi\b/i.test(text) ? exclude(nothing) : hold(reply);
    if (yesOrNo) return hold(reply);
  }

  if (!yesOrNo) {
    // "Which", "who" and "where" need more than a yes.
    if (bareYes) return unanswered(reply);
    if (LEFT_OUT.test(text) && view.card.topic === "feature" && view.card.evidence.length) return exclude(nothing);
    if (bareNo || /^(?:none|nobody|no one|nothing|neither)[\s.!]*$/i.test(text)) return view.card.hedge && view.card.topic === "feature" ? exclude(nothing) : unanswered(reply);
    if (no || /^(?:not|don't|do not|never|nothing|none)\b/i.test(text)) return hold(reply);
    const answer = yes ? rest : text;
    const place = /^which one do you want\b/i.test(asks) ? /^(?:the )?(?:(first|former|1st)|(?:second|latter|last|2nd))(?: (?:one|option))?$/i.exec(tidy(answer)) : null;
    const options = subject.split(/\s+or (?:an? |the )?/i);
    if (place && options.length === 2) return confirm(options[place[1] ? 0 : 1]);
    if (/^which one do you want\b/i.test(asks) && repeats(answer)) return confirm(/^both\b/i.test(answer) ? subject.replace(/\s+or (?:an? |the )?/gi, " and ") : answer.replace(/^(?:an?|the) /i, ""));
    return confirm(names(answer) || view.card.origin === "manual" || view.card.origin === "ai" ? answer : line(heading, answer));
  }

  const isIt = /^(?:is|are)\b/i.test(asks);
  // "Do you need burned-in captions or subtitle files?" offers a choice. A plain yes picks neither.
  if (either && (isIt || !/,.*\bor\b/i.test(asks)) && (bareYes || (bareNo && isIt))) return unanswered(reply);
  // "No, people should order from it" answers the second half of "Is it for reading, or should people order?".
  if (either && isIt && no) {
    const second = settle(rest, view);
    return second.column === "ask" ? hold(reply) : second;
  }
  if (either && /^both\b/i.test(text)) return confirm(siteQuestion ? `${heading}, plus another way` : reading ? heading : `${heading}: both`);
  if (!yes && (no || isNegative(text) || LEFT_OUT.test(text))) {
    if (bareNo || LEFT_OUT.test(text)) return exclude(nothing);
    return no ? instead() : POINTS_BACK.test(text) ? exclude(nothing) : hold(reply);
  }
  if (bareYes) return confirm(heading);
  if (yes && TAKES_BACK.test(rest)) return hold(reply);
  if (!yes && either && !siteQuestion) {
    const [first, second] = asks.split(/,? or (?=[^,]*$)/i).map((part) => tokens(part));
    const picks = (mine: string[], other: string[]) => {
      const words = contentTokens(text);
      return words.some((word) => mine.includes(word) && !other.includes(word)) && !words.some((word) => other.includes(word) && !mine.includes(word));
    };
    if (/\bor just\b/i.test(asks) && picks(second, first)) return exclude(`${nothing}: ${smallStart(text)}`);
    if (picks(first, second) || picks(second, first)) return confirm(reading ? heading : `${heading}: ${smallStart(text)}`);
  }
  // "We'll write it" says yes to a blog and answers who writes it.
  const answersRest = contentTokens(alsoAsks).some((word) => tokens(text).includes(word));
  if (!yes && !answersRest && (!ASKS_FOR_IT.test(text) || (ANOTHER_WAY.test(text) && !ON_THE_SITE.test(text)))) return hold(reply);
  const answer = yes ? rest : tidy(text).replace(/[\s,]*\byes$/i, "");
  if (names(answer) && contentTokens(answer).join() !== about.join()) return confirm(answer);
  return confirm(names(answer) || repeats(answer) ? heading : line(heading, answer));
}
