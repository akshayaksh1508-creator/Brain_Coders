import { clientName } from "./client";
import { budgetIn, deadlineIn, hedgeIn, isNegative, VAGUE } from "./signals";
import { contentTokens, lowerFirst, plain, slice, splitMessage, tokens, upperFirst, type ReadClause } from "./text";
import type { Card, Review, Span, UnusedReason } from "./types";

export const MESSAGE_LIMIT = 4000;
export const QUESTION_LIMIT = 7;

type Draft = Omit<Card, "id">;

const RANK = { conflict: 0, scope: 1, feature: 2, deadline: 3, budget: 4, followUp: 5, content: 6, hosting: 7, style: 8, signoff: 9 };

const FEATURE =
  /\b(?:pages?|gallery|galleries|menu|contact|about(?: us)?|home(?:page)?|blog|news|shop|store|cart|checkout|book(?:ing|ings)?|appointments?|reservations?|order(?:s|ing)?|payments?|deposits?|forms?|log ?in|sign[- ]?(?:in|up)|accounts?|maps?|calendar|timetable|schedule|faqs?|newsletter|search|reviews?|testimonials?|portfolio|chat|whatsapp|video|slideshow|services|pricing|price list|events?|team|dashboard|admin|languages?|seo|analytics|quiz|membership|subscriptions?|delivery|tracking|directions|opening hours|logo|banner|buttons?|filters?|gift cards?|vouchers?|downloads?|listing|directory|catalogue|catalog|brochure)\b/i;
const PAGE_NOUN =
  /\b(?:timetable|gallery|menu|contact(?: us)?|about(?: us)?|home|services|pricing|prices|blog|faqs?|team|portfolio|testimonials|schedule|plans|events|reviews|news|locations?|careers|projects|classes|courses)$/i;
const ASSET =
  /\b(?:logo|photos?|pictures?|images?|videos?|text|copy|content|wording|domain|hosting|brand(?:ing)?(?: guidelines| assets)?|menu|prices|price list|colou?rs|fonts?|artwork|brochure|descriptions?|testimonials|reviews)\b/i;
const VAGUE_OBJECT = /\b(?:something|stuff|things|the usual|usual|the standard|standard|the normal|everything|anything|whatever|the basics|basics|all that)\b/i;
const WEBSITE = /\b(?:web ?site|site|web ?page|online presence|web presence)\b/i;

const REQUEST =
  /(?:^|[,;!.]\s*)(?:(?:and|also|just|so|really) )*(?:needs?|wants?|require|looking for|would like|after|must[- ]haves?:?)\s+|\b(?:we|i|they|the client)(?:(?:'d| would) (?:also |really |just )*(?:like|love|want|prefer)|(?:'ll| will)? ?(?:(?:also|really|definitely|just|only|still|basically|mainly|obviously) )*(?:need|want|require|are after|am after|are looking for|am looking for|must have|have to have|expect)|'(?:re|m) (?:after|looking for|looking to (?:have|get|build)))\s+/i;
const SITE_MUST =
  /^(?:(?:and|also|but|so|then) )*(?:it|this|(?:the |our |my )?(?:new )?(?:site|website|app|web ?page))(?:'ll| will)? (?:(?:also|really|just) )?(?:must|should|needs? to|need|needs|has to|have to|will need to|will need)\s+|^(?:must|should|needs to|has to)\s+(?:also )?/i;
const BUILD_VERB = "build|make|add|create|design|include|set up|put(?: in)?|write|develop|show|integrate|connect|link|display|redo|redesign|replace|move|migrate|translate|install|provide|give us|use|keep";
const IMPERATIVE = new RegExp(`^(?:(?:and|also|then|just|so) )*(?:please |kindly |pls |plz )*(?:also )?(?:${BUILD_VERB})\\s+`, "i");
const ASK_YOU = new RegExp(
  `\\b(?:(?:can|could|would|will) (?:you|u)|we(?:'d)? (?:need|want|like) you to|you(?:'ll| will)? (?:need to|should|must|have to)|you will|you'll)\\s+(?:please |also |just )*(?=(?:${BUILD_VERB}|take|shoot|sort|handle|do)\\b)`,
  "i",
);
const KEEPS_VERB = /^(?:write|design|redo|redesign|replace|move|migrate|translate|connect|link|integrate|show|display|use|keep|take|shoot|handle|install)\b/i;
const OTHERS_MUST = /^(.{2,60}?)\s+(must|should|needs? to|has to|have to|needs?|will need to|(?:is|are) (?:needed|required|essential|important|a must|necessary))\b/i;
const SUPPLY =
  /^(?:(?:and|also|but|then|so) )*(?:(?:i|we|he|she|they|my (?:\w+ ){1,2}?|our (?:\w+ ){1,2}?|[A-Z]\w+ ))\s?(?:'ll|will|can|could|might|may|(?:'re|are|'m|am) (?:going to|happy to)|have to|has to)\s+(?:(?:also|then|be able to|probably|just) )*(?:be )?(send|sending|provide|providing|supply|supplying|give|share|write|handle|take care of|upload|bring|shoot|email|forward|whatsapp|arrange|organi[sz]e|buy|purchase|register|sort out|sort|do|pay for|prepare|collect|pass on|drop off|choose|pick)\s+(?:you |over |across |on )*(.+)$/i;
const SUPPLIED_BY_US = /^(.+?) (?:will be|is|are) (?:provided|supplied|sent|written|handled|done|taken) by (?:us|me|our \w+|my \w+)\b/i;
const OWN = /^(?:(?:and|also|but|so) )*(?:we|i)(?:'ve| have)?(?: already| also| now)*(?: have| got| own)(?: already| got)*\s+(.+)$/i;
const LACK = /\b(?:don't|do not|haven't|have not) (?:have|got|got any|have any)\s+(.+)$/i;

const COURTESY =
  /^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening|day)|thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm) (?:regards|wishes)|best|sincerely|looking forward|hope you|hope this|let me know|talk soon|speak soon|sent from|have a (?:good|great|nice)|ok|okay|bye|take care|subject|re|fwd)\b(?!\s+(?:can|could) (?:you|u)\b)/i;
const QUESTION_FOR_YOU =
  /\b(?:how much|how long|how soon can you|what (?:would|will) (?:it|this|you) (?:cost|charge)|what do you charge|your (?:rates?|price|fees?|availability)|are you (?:free|available)|do you (?:have time|think|offer|also)|(?:can|could) (?:we|you) (?:talk|meet|call|chat|send (?:me |us )?a (?:quote|price)|give (?:me |us )?a (?:quote|price)|quote)|when can you|when could you)\b/i;
const OTHER_VOICE = /\b(?:friend|nephew|niece|cousin|brother|sister|partner|(?:another|other|previous|last) (?:developer|designer|agency|freelancer|guy|company)|agency|someone)\b[^.]*\b(?:said|says|wants|suggest\w*|propos\w*|quoted|thinks?|recommend\w*|offered)\b/i;

const NEVER_SPLIT = /\b(terms and conditions|before and after|click and collect|food and drink|black and white|q and a|pick and mix|privacy and cookies|name and address|date and time)\b/gi;
const JOINER = /\S\s+(?:with|for|showing|about|where|that|to|like|of|so|which|between|from|by|without|per|in|on)\b/i;
const LATER = /\b(?:later|future|eventually|some ?day|one day|phase|after (?:the )?launch|post[- ]launch|down the line|at some point)\b/i;

function tidy(text: string): string {
  return text
    .trim()
    .replace(/^(?:(?:and|also|plus|just|only|then|so|please|even|a|an|the|some|our|my|your|any|new|have|has|be) )+/i, "")
    .replace(/[\s,;:]*(?:\b(?:please|too|as well|also|though|thanks|thank you|if possible|etc|and so on|yet|(?:on|for|to|in) (?:the|our|my) (?:new )?(?:web ?site|site))\b)?[\s.,;:!?()]*$/i, "")
    .replace(/[\s.,;:!?]+$/, "")
    .replace(/^["'(\s]+/, "")
    .trim();
}

function listItems(object: string): string[] {
  const held = object.replace(NEVER_SPLIT, (phrase) => phrase.replace(/ /g, "\u0001"));
  const parts = held.split(/\s*[,;]\s*(?:and |or |plus )?|\s+(?:and|&|plus|\+|n|as well as)\s+/i).filter((part) => part.trim());
  const items: string[] = [];
  for (const part of parts) {
    const last = items[items.length - 1];
    // "a menu with photos and prices" is one thing. "a menu with photos and a map" is two.
    if (last && JOINER.test(last) && !/^(?:an?|the|our|some|also|\d+)\s/i.test(part.trim())) items[items.length - 1] = `${last} and ${part}`;
    else items.push(part);
  }
  return items.map((item) => item.replace(/\u0001/g, " "));
}

interface Items {
  titles: string[];
  style: string[];
  /** Number of pages the client counted, when they gave a number. */
  counted?: { words: string; count: number; named: number };
  websiteOnly?: boolean;
}

const vagueWords = (text: string) => [...text.matchAll(VAGUE)].map((match) => match[0]);
const STYLE_FILLER = /\b(?:look(?:s|ing)?|feel(?:s|ing)?|design|style|vibe|layout|theme|aesthetic|be|and|very|really|a|an|the|to|but|quite|kind of|super|website|site|something|it|have|has|with|on|in|mobile)\b/gi;

function styleOnly(text: string): boolean {
  if (!vagueWords(text).length) return false;
  return !/[a-z0-9]/i.test(text.replace(VAGUE, " ").replace(STYLE_FILLER, " "));
}

function itemsFrom(rawObject: string): Items {
  const who = /^((?:(?:all|our|the) )?(?:customers?|visitors?|people|users?|members?|guests?|staff|parents?|students?|patients?|clients?|them)) to (?:be able to )?(.+)$/i.exec(rawObject.trim());
  if (who) return { titles: [`${upperFirst(tidy(who[1]))} can ${tidy(who[2])}`], style: [] };
  let object = rawObject.trim().replace(/^(?:me|us) /i, "").replace(/^to (?:have|get|see|add|include|build|create|make|be able to|put(?: in)?) /i, "").replace(/^to /i, "").replace(/^(?:it|this|the (?:site|website)) to /i, "").replace(/^you to (?:build|make|create|add) /i, "");
  if (styleOnly(object)) return { titles: [], style: vagueWords(object) };

  const site = /^([^,]*?\b(?:web ?site|site|web ?page|online presence|web presence)\b)(?!\s*map)(.*)$/i.exec(object);
  if (site && !/\band\b|\bwith\b/i.test(site[1])) {
    const style = vagueWords(site[1]);
    const sized = /\b([a-z0-9]+)[- ]page\b/i.exec(site[1]);
    const titles = sized ? [`${upperFirst(sized[1])}-page website`] : [];
    const count = sized ? Number(tokens(sized[1])[0]) : NaN;
    const counted = sized && count > 1 ? { words: sized[1], count, named: 0 } : undefined;
    const has = /^\s*[,:-]?\s*(?:with|including|that (?:has|includes|shows)|which (?:has|includes)|having|featuring|containing|to include|and)\s+(.+)$/i.exec(site[2]);
    const does = /^\s*(?:where|so that|so|that lets?|to|that)\s+(.+)$/i.exec(site[2]);
    if (has) {
      const inner = itemsFrom(has[1]);
      return { titles: [...titles, ...inner.titles], style: [...style, ...inner.style], counted: inner.counted ?? counted };
    }
    if (does) return { titles: [...titles, upperFirst(tidy(does[1]))], style, counted };
    return { titles, style, counted, websiteOnly: !titles.length };
  }

  const pages = /^(?:(?:about |only |just )?([a-z]+|\d+) )?(?:\w+ )?pages?\s*[:(-]+\s*(?:for )?([^)]+)\)?(.*)$/i.exec(object) ?? /^(?:([a-z]+|\d+) )?(?:\w+ )?pages (?:for|called|named) (.+)$/i.exec(object);
  if (pages) {
    const names = listItems(pages[2]).map(tidy).filter(Boolean);
    const count = pages[1] ? Number(tokens(pages[1])[0]) : NaN;
    return {
      titles: names.map((name) => upperFirst(/\bpage$/i.test(name) ? name : `${name} page`)),
      style: [],
      counted: count > 0 ? { words: pages[1], count, named: names.length } : undefined,
    };
  }
  const bare = /^(?:only |just )?([a-z]+|\d+) (?:\w+ )?pages$/i.exec(tidy(object));
  if (bare && Number(tokens(bare[1])[0]) > 0) {
    return { titles: [upperFirst(tidy(object))], style: [], counted: { words: bare[1], count: Number(tokens(bare[1])[0]), named: 0 } };
  }

  const allPages = /,|\band\b/i.test(object) && /\bpages$/i.test(tidy(object));
  if (allPages) object = tidy(object).replace(/\s*\bpages$/i, "");
  // A thing described as having or lacking parts stays whole.
  const parts = isNegative(object) ? [object] : listItems(object);
  const titles: string[] = [];
  const style: string[] = [];
  for (const part of parts) {
    if (styleOnly(part)) {
      style.push(...vagueWords(part));
      continue;
    }
    const title = tidy(part);
    if (!title || !/[a-z]{2}/i.test(title)) continue;
    if (parts.length > 1 && /^[a-z]+ pages$/i.test(title)) {
      titles.push(upperFirst(title.slice(0, -1)));
      continue;
    }
    const pageLike = allPages || (PAGE_NOUN.test(title) && !JOINER.test(title) && !KEEPS_VERB.test(title));
    titles.push(upperFirst(pageLike && !/\bpages?$/i.test(title) ? `${title} page` : title));
  }
  return { titles, style };
}

const HEDGE_LEAD =
  /^(?:(?:and|but|also|so|then|we|i|you|they|it|there|that|this|might|may|maybe|perhaps|possibly|probably|potentially|eventually|ideally|hopefully|later|could|would|will|can|should|shall|do|does|be|is|are|am|'d|'ll|'re|'m|not|don't|sure|unsure|know|no|idea|undecided|if|whether|about|thinking|think|guess|of|considering|wondering|hoping|open|toying|with|need|needed|want|like|love|add|adding|have|having|take|taking|include|including|offer|offering|get|getting|use|using|accept|accepting|to|for|a|an|the|some|our|my|any|on|at|point|in|future|possible|nice|good|great|what|how|either|just|even|really|you|please|bonus|optional|optionally|phase|2|two|we'd|i'd|we'll|we're|i'm|it'd|it's|say|says|said|suggested|suggests|recommended|told|me|us|down|line|day|one|someday)\b[\s,:]*)+/i;
const HEDGE_TAIL =
  /[\s,]*\b(?:later on|later|in (?:the )?future|at some point|some ?day|one day|eventually|down the line|if possible|if you can|maybe|perhaps|possibly|would be (?:nice|good|great|lovely|cool)|(?:might|may|could) (?:come|be added|follow|be nice|happen|work)(?: in)?|can wait|after (?:the )?launch|in phase (?:2|two)|is optional|optional|too|as well|though|etc)\b[\s.,!?]*$|[\s,]*\b(?:but |and )(?:(?:it|that|this|they)(?:'s| is| are)?|not (?:at|for|before) (?:launch|now|the start|the moment))[\s.,!?]*$/i;

/** What a tentative clause is about, with the doubt taken off. */
function subjectOf(text: string): string {
  let core = text.trim().replace(/(?:\s+(?:tho|though|lol|haha|btw))*[\s.!?]+$|(?:\s+(?:tho|though|lol|haha|btw))+$/i, "").replace(/^.*\b(?:said|says|suggest\w*|propos\w*|thinks?|recommend\w*)\s+(?:that )?/i, "");
  core = core.replace(/^(?:customers?|visitors?|people|users?|patients?|members?|guests?|staff) (?:should|must|could|might|can|to) (?:be able to )?/i, "");
  for (let i = 0; i < 3; i++) core = core.replace(HEDGE_TAIL, "");
  const lead = HEDGE_LEAD.exec(core);
  if (lead && lead[0].length < core.length) core = core.slice(lead[0].length);
  // "if budget allows, add a blog": the thing is after the condition.
  const condition = /^[^,]*\b(?:allows?|permits?|possible|time|works? out)\b,?\s*(?:then |please )?(?:add |include |have |we'd like |we could (?:add|have) )?(.+)$/i.exec(core);
  if (condition) core = condition[1];
  return tidy(core);
}

const TOPIC_QUESTION: [RegExp, string][] = [
  [/\bdeposits?\b/i, "If you do take deposits, should people pay them on the site?"],
  [/\b(?:checkout|payments?|pay)\b/i, "Should people be able to pay on the site at launch, or pay another way for now?"],
  [/\border(?:s|ing)?\b/i, "Should online ordering be part of the launch, come later or be left out?"],
  [/\b(?:book(?:ing|ings)?|appointments?|reservations?)\b/i, "Should people be able to book on the site at launch, or contact you to book?"],
  [/\bblog\b/i, "Do you want a blog at launch, and if so, who will write it?"],
  [/\b(?:shop|store|sell)\b/i, "Should people be able to buy on the site at launch, or is that for later?"],
  [/\b(?:log ?in|sign[- ]?in|accounts?|membership)\b/i, "Who needs to sign in, and what should they be able to do once they have?"],
  [/\b(?:languages?|translat\w+)\b/i, "Which languages should the site be in at launch?"],
];

function openQuestion(subject: string): string {
  const known = TOPIC_QUESTION.find(([pattern]) => pattern.test(subject));
  return known?.[1] ?? `You mentioned “${lowerFirst(subject)}”. Should that be part of the launch, come later or be left out?`;
}

function excludedTitles(text: string): string[] | null {
  const verbatim = [upperFirst(tidy(text.replace(/^(?:and|but|also|so|then) /i, "")))];
  if (/\b(?:call|ring|reply|text me|email me|disturb|share this)\b/i.test(text)) return null;
  const named =
    /\b(?:don't|do not|won't|will not|doesn't|does not) (?:really |actually |currently )?(?:need|want|require|include|add|have to have)\s+(?!to\b)(.+)$/i.exec(text) ??
    /^(?:(?:and|but|also|so|definitely|absolutely) )*(?:please )?(?:no|without|skip|avoid|exclude|excluding|leave out|remove|drop|scrap|ditch|get rid of|not)(?: need for)?\s+(?:the |any |a |an )?(.+)$/i.exec(text) ??
    /\b(?:need|want|have) (?:no|zero)\s+(.+)$/i.exec(text) ??
    /^(.+?) (?:is not|isn't|are not|aren't|not) (?:needed|required|necessary|wanted|included)\b/i.exec(text) ??
    /\b(?:don't|do not) (?:need|want) (to .+)$/i.exec(text);
  if (named) {
    return named[1]
      .split(/\s*,\s*(?:and |or |nor )?|\s+(?:or|nor|and)\s+/i)
      .map((part) => upperFirst(tidy(part.replace(/\s+yet[\s.!]*$/i, " for now").replace(/^to (?:have |include |add )?/i, "")).replace(/\s*\b(?:is |are )?(?:needed|required|necessary)\b/i, "")))
      .filter((part) => /[a-z]{2}/i.test(part));
  }
  if (/^(?:please )?(?:don't|do not|never) \w+/i.test(text)) return verbatim;
  if (/^.{2,40}? (?:must not|mustn't|should not|shouldn't) /i.test(text)) return verbatim;
  if (/^(?:customers?|visitors?|people|users?|staff|guests?|members?|clients?|it|the (?:site|website))\b.*\b(?:must not|mustn't|should not|shouldn't|can't|cannot|don't need to|do not need to|won't)\b/i.test(text)) return verbatim;
  return null;
}

class Reader {
  drafts: Draft[] = [];
  unused: Record<string, UnusedReason> = {};
  styles: { words: string[]; evidence: Span[] } = { words: [], evidence: [] };
  counted: { words: string; count: number; named: number; evidence: Span[] }[] = [];
  private requested = new Set<string>();
  private signingOff = false;

  constructor(private message: string) {}

  read(clause: ReadClause) {
    const text = plain(slice(this.message, clause)).replace(/^\s+|\s+$/g, "");
    const headingText = clause.heading ? plain(slice(this.message, clause.heading)) : "";
    const evidence: Span[] = clause.heading ? [clause.heading, clause] : [clause];
    const before = this.drafts.length + this.styles.evidence.length;
    const reason = this.sort(text, headingText, evidence, clause);
    if (this.drafts.length + this.styles.evidence.length === before) this.unused[clause.id] = reason ?? "unread";
  }

  private add(draft: Partial<Draft> & Pick<Draft, "title" | "home" | "reading" | "evidence" | "rank">) {
    this.drafts.push({ topic: "feature", deliverable: draft.home === "confirmed", ...draft });
  }

  private addStyle(words: string[], evidence: Span[]) {
    if (!words.length) return;
    this.styles.words.push(...words);
    this.styles.evidence.push(...evidence);
  }

  private sort(text: string, heading: string, evidence: Span[], clause: ReadClause): UnusedReason | void {
    const scope = heading ? `${heading} ${text}` : text;
    const afterThanks = this.signingOff;
    this.signingOff = /^(?:thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm)\b|sincerely)/i.test(text);
    if (afterThanks && /^(?:(?:[A-Z][\w.'-]*|&|and)\s*){1,5}$/.test(text)) {
      this.signingOff = true;
      return "courtesy";
    }
    if (COURTESY.test(text) && !FEATURE.test(text) && !REQUEST.test(text)) return "courtesy";
    if (/\?\s*$/.test(text) && QUESTION_FOR_YOU.test(text) && !budgetIn(text)) return "question";

    const hedge = hedgeIn(scope) ?? (OTHER_VOICE.test(scope) ? (OTHER_VOICE.exec(scope)?.[0].split(" ").pop() ?? null) : null);
    if (this.supply(text, evidence, hedge)) return;

    let rest = text;
    const budget = budgetIn(rest);
    if (budget) {
      this.budget(budget, evidence, hedge);
      if (!REQUEST.test(rest) && !IMPERATIVE.test(rest)) return;
      rest = (rest.slice(0, budget.start) + rest.slice(budget.end)).replace(/\b(?:our |my |the )?budget(?: is| of)?\b|\b(?:for|under|within|on a)\s*$/gi, " ");
    }
    const deadline = deadlineIn(rest);
    if (deadline) {
      this.deadline(deadline, evidence, hedge, /\?\s*$/.test(text));
      rest = `${rest.slice(0, deadline.start)} ${rest.slice(deadline.end)}`.replace(/\s+/g, " ").trim();
      const named = contentTokens(rest).filter((word) => !/^(?:live|launch|ready|up|finish|done|complet|deliver|deadline|due|go|open|run|sure|when|might|could|may|mayb|hop|ideal|possibl|around|about|it|new|full|whole|everything|latest)/.test(word));
      if (!named.length) return;
    }

    if (isNegative(scope) && !this.positiveRequest(rest)) {
      const lack = LACK.exec(rest);
      if (lack && ASSET.test(lack[1])) {
        for (const item of listItems(lack[1].replace(/\bor\b/gi, "and"))) {
          const title = upperFirst(tidy(item));
          this.add({ title, home: "ask", reading: "unclear", evidence, rank: RANK.content, topic: "content", hedge: "don't have", question: `You said you don’t have the ${lowerFirst(title)} yet. Who will arrange ${/s$/i.test(title) ? "them" : "it"}?` });
        }
        return;
      }
      if (hedge) return this.open(rest, evidence, hedge);
      const titles = excludedTitles(isNegative(rest) ? rest : `no ${rest}`);
      titles?.forEach((title) => this.add({ title, home: "excluded", reading: "exclusion", evidence, rank: 0 }));
      return;
    }

    const object = this.requestObject(rest, scope, clause);
    if (hedge && !(object !== null && /^either$/i.test(hedge))) {
      if (object !== null || FEATURE.test(rest) || heading || /\b(?:add|sell|offer|have|include|take|let|allow|need|want|show)\b/i.test(rest) || /^(?:can wait|later|not (?:urgent|essential|a priority))$/i.test(hedge)) return this.open(rest, evidence, hedge);
      return "unread";
    }
    if (object === null) return /\b(?:we're|we are|i'm|i am|we run|i run|i own|we own|our (?:business|company|studio|shop)|we sell|we make|we offer|we've|my name|based in|located)\b/i.test(text) ? "background" : "unread";

    this.requested.add(clause.sentenceId);
    if (/\bor\b/i.test(object) && !/\bor (?:so|more|less)\b/i.test(object)) {
      const subject = tidy(object).replace(/^either /i, "");
      this.add({ title: upperFirst(subject), home: "ask", reading: "unclear", evidence, rank: RANK.feature, hedge: "or", question: `You wrote “${subject}”. Which one do you want?` });
      return;
    }
    const vague = VAGUE_OBJECT.exec(object);
    if (vague && !styleOnly(object)) {
      const subject = tidy(object);
      this.add({ title: upperFirst(subject), home: "ask", reading: "unclear", evidence, rank: RANK.scope, topic: "scope", hedge: vague[0], question: `You wrote “${subject}”. What exactly should that cover?` });
      return;
    }
    const items = itemsFrom(object);
    this.addStyle(items.style, evidence);
    for (const title of items.titles) this.add({ title, home: "confirmed", reading: "confirmed", evidence, rank: 0 });
    if (items.counted) this.counted.push({ ...items.counted, evidence });
    if (items.websiteOnly) return "background";
  }

  /** "We need a gallery without captions" asks for something even though it contains a negative. */
  private positiveRequest(text: string): boolean {
    const match = REQUEST.exec(text) ?? IMPERATIVE.exec(text);
    if (!match) return false;
    const end = match.index + match[0].length;
    return !isNegative(text.slice(0, end)) && !/^(?:no|not)\b/i.test(text.slice(end));
  }

  private requestObject(text: string, scope: string, clause: ReadClause): string | null {
    const object = this.rawObject(text, scope, clause);
    // "need it in 3 weeks" is about the site itself, not a piece of work.
    return object && /^(?:it|this|that|them)\b(?! to\b)/i.test(object.trim()) ? null : object;
  }

  private rawObject(text: string, scope: string, clause: ReadClause): string | null {
    const you = ASK_YOU.exec(text);
    if (you) {
      const task = text.slice(you.index + you[0].length);
      return KEEPS_VERB.test(task) || /^(?:do|sort)\b/i.test(task) ? task : task.replace(IMPERATIVE, "");
    }
    const request = REQUEST.exec(text);
    if (request) return text.slice(request.index + request[0].length);
    const site = SITE_MUST.exec(text);
    if (site) return text.slice(site[0].length);
    const imperative = IMPERATIVE.exec(text);
    if (imperative) {
      const task = text.replace(/^(?:(?:and|also|then|just|so) )*(?:please |kindly |pls |plz )*(?:also )?/i, "");
      return KEEPS_VERB.test(task) ? task : text.slice(imperative[0].length);
    }
    const others = OTHERS_MUST.exec(text);
    if (others && !/^(?:we|i|you|they|there)$/i.test(others[1]) && !/\b(?:it|so|because|if|which|whether)\b/i.test(others[1]) && !/\b(?:was|were|had|did)\b/i.test(text)) {
      // "Our business needs customers" is not a request. "The menu needs prices" is.
      if (/^needs?$/i.test(others[2]) && !FEATURE.test(others[1])) return null;
      if (/^(?:is|are)/i.test(others[2]) || /\bbe (?:there|ready|live|available|included|done|in|up)[\s.!]*$/i.test(text)) return others[1];
      return text.replace(/\b(?:must|should|needs? to|has to|have to) be able to\b/i, "can");
    }
    const there = /^(?:and |also )?there (?:should|must|needs? to|has to) be\s+(.+)$/i.exec(text);
    if (there) return there[1];

    const verb = /\b(?:we|i|you|they|he|she|is|are|was|were|has|have|had|will|would|can|could|did|does|do)\b/i.test(text);
    const continues = this.requested.has(clause.sentenceId);
    if (continues && /^\w+ (?:can|will)\b/i.test(text)) return text;
    if (verb || text.split(/\s+/).length > 14) return null;
    const asked = scope !== text && (REQUEST.test(`${scope} x`) || /\b(?:need|want|pages|features|must|require|include|scope|list|deliverables)\b/i.test(scope));
    return asked || continues || FEATURE.test(text) ? text.replace(/^(?:features?|deliverables?|scope|must[- ]haves?)\s*[:-]\s*/i, "") : null;
  }

  private open(text: string, evidence: Span[], hedge: string) {
    const subject = subjectOf(text);
    if (!subject || !contentTokens(subject).length) return "unread" as const;
    const later = LATER.test(text) || LATER.test(hedge);
    for (const item of listItems(subject.replace(/\s+\bor\b\s+/gi, ", "))) {
      const name = tidy(item);
      if (!name) continue;
      this.add({ title: `${upperFirst(name)}, maybe${later ? " later" : ""}`, home: "ask", reading: "unclear", evidence, rank: RANK.feature, hedge, question: openQuestion(name) });
    }
  }

  private supply(text: string, evidence: Span[], hedge: string | null): boolean {
    const supplied = SUPPLY.exec(text);
    const passive = SUPPLIED_BY_US.exec(text);
    const own = OWN.exec(text);
    let object = supplied?.[2] ?? passive?.[1];
    if (supplied && /^(?:do|sort|choose|pick|give|share|collect|arrange|organi[sz]e)$/i.test(supplied[1]) && !ASSET.test(supplied[2])) object = undefined;
    if (!object && own && ASSET.test(own[1]) && !/\b(?:old|outdated|need|to)\b/i.test(own[1])) object = own[1];
    if (!object || isNegative(text)) return false;
    object = object.replace(/[\s,]*\b(?:myself|ourselves|for you|to you|by (?:next |this )?\w+|(?:next|this) \w+|tomorrow|soon|later|on \w+day|tonight|over|separately|via \w+|in (?:a|an|\d+) \w+|when .+|once .+)\b[\s.!]*$/i, "");
    for (const item of listItems(object)) {
      const name = tidy(item);
      if (!name) continue;
      const title = /^(?:\d|[A-Z])/.test(name) ? name : `The ${name}`;
      if (hedge && !/^later$/i.test(hedge)) {
        this.add({ title: `${upperFirst(name)}, who supplies them`, home: "ask", reading: "unclear", evidence, rank: RANK.content, topic: "content", hedge, question: `Will you supply the ${name}, or should I plan for that?` });
      } else {
        this.add({ title: passive && !supplied ? `The ${lowerFirst(name)}` : title, home: "provides", reading: "confirmed", evidence, rank: 0, topic: "content" });
      }
    }
    return true;
  }

  private budget(budget: NonNullable<ReturnType<typeof budgetIn>>, evidence: Span[], hedge: string | null) {
    if (budget.firm && !hedge) {
      this.add({ title: `Budget: ${budget.words}`, home: "confirmed", reading: "confirmed", evidence, rank: 0, topic: "budget", deliverable: false, note: "A limit to quote within, not a task" });
      return;
    }
    const question = !budget.hasAmount
      ? "What budget do you have in mind?"
      : budget.hasCurrency
        ? `You mentioned “${budget.words}”. Is that a firm limit, or is there some room?`
        : `You mentioned “${budget.words}”. Which currency is that in, and is it a firm limit?`;
    this.add({ title: budget.hasAmount ? `Budget: ${budget.words}` : "Budget", home: "ask", reading: "unclear", evidence, rank: RANK.budget, topic: "budget", hedge: hedge ?? /\b(?:around|about|roughly|approx\w*|between|over|at least)\b/i.exec(budget.words)?.[0], question });
  }

  private deadline(deadline: NonNullable<ReturnType<typeof deadlineIn>>, evidence: Span[], hedge: string | null, asking: boolean) {
    const approximate = /\b(?:around|about|early|mid|late)\b/i.exec(deadline.words)?.[0];
    if (deadline.exact && !hedge && !asking && !approximate) {
      const words = deadline.words.replace(/^(?:for|on|due|in)\s+/i, "by ");
      this.add({ title: `Launch ${/^(?:by|before|within|no|until)/i.test(words) ? lowerFirst(words) : `by ${words}`}`, home: "confirmed", reading: "confirmed", evidence, rank: 0, topic: "deadline", deliverable: false, note: "A date to plan around, not a task" });
      return;
    }
    const numeric = /\d{1,2}[/.]\d{1,2}\S*/.exec(deadline.words)?.[0];
    const question = numeric
      ? `You wrote ${numeric}. Is that day first or month first?`
      : deadline.exact
      ? `Is ${deadline.words.replace(/^(?:by|before|for|on|around|about|in)\s+(?:the )?/i, "")} a firm date, or is there some room?`
      : "What date do you need the site live by?";
    this.add({ title: "Launch date", home: "ask", reading: "unclear", evidence, rank: RANK.deadline, topic: "deadline", hedge: (asking ? null : hedge) ?? approximate ?? deadline.words, question });
  }
}

const AUDIENCE = /\b(?:staff|admins?|team|customers?|visitors?|members?|guests?|users?|clients?|students?|parents?|teachers?|owners?)\b/i;
const keyOf = (card: Pick<Draft, "title">) =>
  contentTokens(card.title.replace(/, maybe(?: later)?$/, "").replace(AUDIENCE, " ")).filter((word) => !/^(?:launch|now|later|first|start|simple|basic)$/.test(word)).sort();

function sameThing(a: Draft, b: Draft): boolean {
  const [first, second] = [keyOf(a), keyOf(b)];
  if (!first.length || !second.length) return false;
  const [who, whom] = [AUDIENCE.exec(a.title)?.[0].toLowerCase(), AUDIENCE.exec(b.title)?.[0].toLowerCase()];
  if (who && whom && who !== whom) return false;
  const [small, large] = first.length <= second.length ? [first, second] : [second, first];
  const [tentative, firm] = a.reading === "unclear" && b.reading === "confirmed" ? [a, b] : b.reading === "unclear" && a.reading === "confirmed" ? [b, a] : [];
  if (tentative && firm) {
    const [doubt, sure] = [keyOf(tentative), keyOf(firm)];
    // "Merch can wait" casts doubt on "Merch shop". "Bookings might be by phone" casts doubt on "Bookings".
    if (doubt.every((word) => sure.includes(word)) && sure.length - doubt.length < 2) return true;
    if (/\b(?:might|may|could)\b/i.test(tentative.title) && sure.every((word) => doubt.includes(word)) && sure.includes(contentTokens(tentative.title)[0])) return true;
  }
  const loose = (a.reading === "exclusion") !== (b.reading === "exclusion");
  return small.every((word) => large.includes(word)) && (small.length === large.length || (loose && large.length - small.length < 2));
}

const mergeSpans = (spans: Span[]) =>
  spans.filter((span, index) => spans.findIndex((other) => other.start === span.start && other.end === span.end) === index).sort((a, b) => a.start - b.start);

function reconcile(drafts: Draft[]): Draft[] {
  const kept: Draft[] = [];
  for (const draft of drafts) {
    const twin = kept.find((other) => {
      if (draft.topic === "deadline" || draft.topic === "budget") return other.topic === draft.topic;
      if (other.home === "provides" || draft.home === "provides") return other.home === draft.home && sameThing(other, draft);
      return other.topic !== "deadline" && other.topic !== "budget" && sameThing(other, draft);
    });
    if (!twin) {
      kept.push({ ...draft });
      continue;
    }
    const evidence = mergeSpans([...twin.evidence, ...draft.evidence]);
    const agree = twin.home === draft.home && twin.reading === draft.reading;
    const sameFact = draft.topic !== "deadline" && draft.topic !== "budget" ? true : tokens(twin.title).join() === tokens(draft.title).join();
    if (agree && (sameFact || twin.home === "ask")) {
      twin.evidence = evidence;
      continue;
    }
    if ((draft.topic === "deadline" || draft.topic === "budget") && twin.reading !== draft.reading) {
      // "Soon, by 14 February" settles itself: keep the statement that has the figure.
      const firm = twin.reading === "confirmed" ? twin : draft;
      const other = firm === twin ? draft : twin;
      if (!/\d/.test(other.title) && !/\d/.test(other.hedge ?? "") && !/\b(?:might|may|maybe|not sure|if)\b/i.test(other.hedge ?? "")) {
        Object.assign(twin, firm, { evidence });
        continue;
      }
    }
    const title = draft.topic === "deadline" ? "Launch date" : draft.topic === "budget" ? "Budget" : (twin.reading === "confirmed" ? twin : draft).title.replace(/, maybe(?: later)?$/, "");
    Object.assign(twin, {
      title,
      home: "ask",
      reading: "unclear",
      evidence,
      rank: RANK.conflict,
      deliverable: false,
      hedge: undefined,
      note: "These sentences don’t agree",
      question:
        draft.topic === "deadline"
          ? "You gave more than one date. Which one should I plan for?"
          : draft.topic === "budget"
            ? "You gave more than one budget figure. Which one should I work to?"
            : `Your message points both ways on “${lowerFirst(title)}”. Should it be part of the launch or not?`,
    } satisfies Partial<Draft>);
  }
  return kept;
}

const missing = (title: string, question: string, rank: number, topic: Draft["topic"]): Draft => ({
  title, question, rank, topic, home: "ask", reading: "missing", evidence: [], deliverable: false,
});

function gaps(drafts: Draft[], reader: Reader, message: string): Draft[] {
  const all = plain(message);
  const found: Draft[] = [];
  const work = drafts.filter((draft) => draft.deliverable);
  const has = (topic: Draft["topic"]) => drafts.some((draft) => draft.topic === topic);
  const named = (pattern: RegExp) => drafts.some((draft) => draft.reading !== "exclusion" && draft.topic === "feature" && pattern.test(draft.title));
  const pages = work.filter((draft) => /\bpage$/i.test(draft.title)).length;
  const short = reader.counted.find((entry) => entry.count > Math.max(entry.named, pages));

  if (short && !(short.named === 0 && work.length > short.count)) {
    const count = short.words.toLowerCase();
    found.push(
      short.named
        ? { ...missing("The other pages", `You mentioned ${count} pages and named ${short.named}. What are the others?`, RANK.scope, "scope"), reading: "unclear", evidence: short.evidence }
        : missing("Page names", `Which ${count} pages do you need?`, RANK.scope, "scope"),
    );
  } else if (!work.length && !drafts.some((draft) => draft.home === "ask" && (draft.topic === "feature" || draft.topic === "scope"))) {
    found.push(missing("Pages and features", "What should visitors be able to do on the site?", RANK.scope, "scope"));
  }
  if (!has("deadline")) found.push(missing("Launch date", "What date do you need the site live by?", RANK.deadline, "deadline"));
  if (!has("budget")) found.push(missing("Budget", "What budget do you have in mind?", RANK.budget, "budget"));

  const mentions = (pattern: RegExp) => pattern.test(all);
  if (named(/\b(?:class(?:es)?|timetable|lessons?|workshops?|courses?)\b/i) && !mentions(/\bbook|\breserv|\benrol/i))
    found.push(missing("Class booking", "Should people book classes on the site?", RANK.followUp, "feature"));
  else if (named(/\b(?:services|treatments?)\b/i) && !mentions(/\bbook|\breserv|\bappointment/i))
    found.push(missing("Booking", "Should people book on the site, or contact you to arrange it?", RANK.followUp, "feature"));
  if (named(/\b(?:shop|store|cart|sell|order(?:s|ing)?|book(?:ing|ings)?)\b/i) && !mentions(/\bpay|\bdeposit|\bcheckout|\bcash\b|\bupi\b|\bcard\b/i))
    found.push(missing("How people pay", "How should people pay: on the site, in person or another way?", RANK.followUp, "feature"));
  if (named(/\bmenu\b/i) && !mentions(/\border|\bdeliver|\btakeaway|\bbook|\breserv/i))
    found.push(missing("Online ordering", "Is the menu just for reading, or should people order from it?", RANK.followUp, "feature"));
  if (named(/\bform\b/i) && !mentions(/@|\binbox\b/i))
    found.push(missing("Where form messages go", "Where should messages from the form be sent?", RANK.followUp, "feature"));
  if (!has("content")) found.push(missing("Text and photos", "Who will supply the text and photos?", RANK.content, "content"));

  // Smaller decisions only join in while the list is still short.
  const open = () => drafts.filter((draft) => draft.home === "ask").length + found.length;
  if (open() < 4 && !mentions(/\bdomain|\bhosting/i)) found.push(missing("Domain and hosting", "Do you already have a domain name and hosting?", RANK.hosting, "hosting"));
  if (open() < 4) found.push(missing("Sign-off", "Who will approve the finished site, and what will they check?", RANK.signoff, "signoff"));
  return found;
}

/** Sorts one client message into cards. Pure, local and repeatable. */
export function reviewMessage(message: string): Review {
  const { sentences, clauses } = splitMessage(message);
  const headings = new Set(clauses.flatMap((clause) => (clause.heading ? [clause.heading.id] : [])));
  const reader = new Reader(message);
  for (const clause of clauses) if (!headings.has(clause.id)) reader.read(clause);

  if (reader.styles.words.length) {
    const words = [...new Set(reader.styles.words.map((word) => word.toLowerCase()))];
    const joined = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0];
    reader.drafts.push({
      topic: "style", title: `${upperFirst(joined)} feel`, home: "ask", reading: "unclear", evidence: mergeSpans(reader.styles.evidence), hedge: words[0], rank: RANK.style, deliverable: false,
      question: `You said “${words[0]}”. Which websites have the feel you’re after?`,
    });
  }
  const settled = reconcile(reader.drafts);
  const cards = [...settled, ...gaps(settled, reader, message)]
    .map((draft, order) => ({ draft, order }))
    .sort((a, b) => (a.draft.home === "ask" && b.draft.home === "ask" ? a.draft.rank - b.draft.rank : 0) || a.order - b.order)
    .map(({ draft }, index) => ({ ...draft, id: `card${index + 1}` }));
  return { message, ...clientName(message), sentences, cards, unused: reader.unused };
}
