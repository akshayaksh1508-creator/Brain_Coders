import { clientName } from "./client";
import { budgetIn, deadlineIn, exactDateIn, hedgeIn, isNegative, VAGUE } from "./signals";
import { contentTokens, lowerFirst, plain, slice, splitMessage, tokens, upperFirst, withApostrophes, type ReadClause } from "./text";
import type { Card, Review, Span, UnusedReason } from "./types";

export const MESSAGE_LIMIT = 4000;
export const QUESTION_LIMIT = 7;

type Draft = Omit<Card, "id">;

const RANK = { conflict: 0, scope: 1, feature: 2, deadline: 3, budget: 4, followUp: 5, content: 6, hosting: 7, style: 8, signoff: 9 };

const FEATURE =
  /\b(?:pages?|gallery|galleries|menu|contact|about(?: us)?|home(?:page)?|blog|news|shop|store|cart|checkout|book(?:ing|ings)?|appointments?|reservations?|order(?:s|ing)?|payments?|deposits?|forms?|log ?in|sign[- ]?(?:in|up)|accounts?|maps?|calendar|timetable|schedule|faqs?|newsletter|search|reviews?|testimonials?|portfolio|chat|whatsapp|video|slideshow|services|pricing|price list|events?|team|dashboard|admin|languages?|seo|analytics|quiz|membership|subscriptions?|delivery|tracking|directions|opening hours|logo|banner|buttons?|filters?|gift cards?|vouchers?|downloads?|listing|directory|catalogue|catalog|brochure|phone number|email address|contact details|profiles?|timings|opening times|rates|sections?)\b/i;
const PAGE_NOUN =
  /\b(?:timetable|gallery|menu|contact(?: us)?|about(?: us)?|home|services|pricing|prices|blog|faqs?|team|portfolio|testimonials|schedule|plans|events|reviews|news|locations?|careers|projects|classes|courses)$/i;
const ASSET =
  /\b(?:logo|photos?|pictures?|images?|videos?|text|copy|content|wording|domain|hosting|brand(?:ing)?(?: guidelines| assets)?|menu|prices|price list|colou?rs|fonts?|artwork|brochure|descriptions?|testimonials|reviews)\b/i;
const VAGUE_OBJECT = /\b(?:something|stuff|things|the usual|usual|the standard|standard|the normal|everything|anything|whatever|the basics|basics|all that)\b/i;
const WEBSITE = /\b(?:web ?site|site|web ?page|online presence|web presence)\b/i;

const REQUEST =
  /(?<=^(?:we|i) .+ )and (?:also )?(?:need|want|require)\s+|(?:^|[,;!.]\s*)(?:(?:and|also|just|so|really) )*(?:needs?|wants?|require|looking for|would like|after|must[- ]haves?)\s*:?\s+|\b(?:we|i|they|the client)(?:(?:'d| would) (?:also |really |just )*(?:like|love|want|prefer)|(?:'ll| will)? ?(?:(?:also|really|definitely|just|only|still|basically|mainly|obviously) )*(?:need|want|require|are after|am after|are looking for|am looking for|must have|have to have|(?:must|should) be able to|expect (?:the (?:web ?)?site|it) to)|'(?:re|m) (?:after|looking for|looking to (?:have|get|build)))\s+/i;
const SITE_MUST =
  /^(?:(?:and|also|but|so|then) )*(?:it|this|(?:the |our |my )?(?:new )?(?:site|website|app|web ?page))(?:'ll| will)? (?:(?:also|really|just) )?(?:must|should|needs? to|need|needs|has to|have to|will need to|will need)\s+|^(?:must|should|needs to|has to)\s+(?:also )?/i;
const BUILD_VERB = "build|make|add|create|design|include|set up|put(?: in)?|write|develop|show|integrate|connect|link|display|redo|redesign|replace|move|migrate|translate|install|provide|give us|use|keep";
const IMPERATIVE = new RegExp(`^(?:(?:and|also|then|just|so) )*(?:please |kindly |pls |plz )*(?:also )?(?:${BUILD_VERB})\\s+`, "i");
const ASK_YOU = new RegExp(
  `\\b(?:(?:can|could|would|will) (?:you|u)|we(?:'d)? (?:need|want|like) you to|you(?:'ll| will)? (?:need to|should|must|have to)|you will|you'll)\\s+(?:please |also |just )*(?=(?:${BUILD_VERB}|take|shoot|sort|handle|do)\\b)`,
  "i",
);
const KEEPS_VERB = /^(?:write|design|redo|redesign|replace|move|migrate|translate|connect|link|integrate|show|display|use|keep|take|shoot|handle|install)\b/i;
const OTHERS_MUST = /^(.{2,60}?)\s+(must|should|needs? to|has to|have to|needs?|requires?|will need to|(?:is|are) (?:needed|required|essential|important|a must|necessary))\b/i;
const SUPPLY =
  /^(?:(?:and|also|but|then|so) )*(?:(?:i|we|he|she|they|my (?:\w+ ){1,2}?|our (?:\w+ ){1,2}?|[A-Z]\w+ ))\s?(?:'ll|will|can|could|might|may|(?:'re|are|'m|am) (?:going to|happy to)|have to|has to)\s+(?:(?:also|then|be able to|probably|just) )*(?:be )?(send|sending|gather|compile|provide|providing|supply|supplying|give|share|write|handle|take care of|upload|bring|shoot|email|forward|whatsapp|arrange|organi[sz]e|buy|purchase|register|sort out|sort|do|pay for|prepare|collect|pass on|drop off|choose|pick)\s+(?:you |over |across |on )*(.+)$/i;
const SUPPLIED_BY_US = /^(.+?) (?:will be|is being|are being|is|are) (?:provided|supplied|sent|written|handled|done|taken|made|designed|drawn|prepared) by (?:us|me|our \w+|my \w+)\b/i;
const MATERIAL =
  /\b(?:logo|photos?|photographs?|pictures?|pics?|images?|videos?|text|copy|content|wording|domain|hosting|brand(?:ing)?|menu|prices|price list|colou?rs|fonts?|artwork|brochures?|descriptions?|testimonials|reviews|bios?|profiles?|icons?|illustrations?|drawings?|captions?|lists?|reports?|pdfs?|files?|documents?|leaflets?|flyers?|itinerar(?:y|ies)|catalogues?|details|tips|articles?|recipes?|case stud(?:y|ies)|translations?|spreadsheets?|information|write-?ups?|docs?|slides?|music|audio|recordings?)\b/i;
const HELPER =
  "(?:(?:my|our|the) (?:\\w+ )?(?:daughter|son|wife|husband|partner|nephew|niece|brother|sister|cousin|friend|colleague|mother|father|mum|mom|dad|supplier|designer|photographer|writer|copywriter|illustrator|assistant|manager|secretary|director|principal|owner|printer|editor|volunteer|intern|agency)|someone (?:from|on|in|at) (?:our|my|the) \\w+|one of (?:us|our \\w+))";
const LEAD_IN = "^(?:(?:and|also|but|then|so) )*";
/** "My sister is drawing the icons", "Our printer sends the artwork", "The report will come from us". The first group is what they supply. */
const HELPER_SUPPLIES: RegExp[] = [
  new RegExp(`${LEAD_IN}${HELPER}(?:'s| is| are) (?:(?:also|already|now|currently) )*(?:writing|designing|drawing|taking|making|preparing|creating|doing|shooting|sending|collecting|editing|translating|supplying|providing) (.+)$`, "i"),
  new RegExp(`${LEAD_IN}${HELPER} (?:(?:has|already|also|usually|always|will) )*(?:provides?|supply|supplies|sends?|gives?|gave|writes?|wrote|written|takes?|took|taken|makes?|made|designs?|designed|draws?|drew|drawn|prepares?|prepared|creates?|created|shoots?|shot|does|did|done|handles?) (.+)$`, "i"),
  new RegExp(`${LEAD_IN}(?:i|we) (?:write|take|make|do|design|supply|provide|handle|prepare|shoot|draw) (.+? (?:myself|ourselves|for you|to you)\\b.*)$`, "i"),
  new RegExp(`${LEAD_IN}(?:i|we)(?:'m| am|'re| are) (?:(?:also|already|now|currently) )*(?:writing|designing|drawing|taking|making|preparing|creating|doing|shooting|collecting|translating) ((?:the|all|our|my) .+)$`, "i"),
  new RegExp(`${LEAD_IN}(?:i|we) (?:give|send|email|share|whatsapp) (?:you|u) (.+)$`, "i"),
  new RegExp(`${LEAD_IN}(.+?) (?:(?:will|should) )?(?:also )?(?:comes?|arrives?) (?:directly |straight )?from (?:us|me|${HELPER})\\b.*$`, "i"),
];
/** "We will send:" above a list. */
const SUPPLY_HEADING =
  /^(?:from (?:us|me|our side|the client)|(?:what )?(?:we|i)(?:'ll| will| can)?(?: already| also)* (?:send|provide|supply|give|share|have|bring)(?: you)?|(?:provided|supplied) by (?:us|me|the client)|(?:the )?client (?:to |will )?(?:provides?|supply|supplies))\s*:?\s*$/i;
const PEOPLE = "customers?|visitors?|people|users?|members?|guests?|parents?|students?|pupils?|patients?|clients?|shoppers?|buyers?|readers?|subscribers?|tenants?|learners?|donors?|fans";
/** Things that act on the finished site, or the freelancer. None of them is the client's side. */
const NOT_A_SUPPLIER = new RegExp(`${LEAD_IN}(?:the |our |my |all )?(?:\\w+ )?(?:${PEOPLE}|you|it|this|that|site|website|page|app|form|system|button|calendar|newsletter|bot|chatbot)\\s?(?:'ll|will|can|could|might|may|has|have)\\b`, "i");

/** "Members can log in" describes the finished site. "Members can pay at the desk" does not. */
const CAN_DO = new RegExp(
  `${LEAD_IN}(?!your\\b)(?:(?:the|our|all|registered|new) )?(?:[a-z'-]+ )?(?:${PEOPLE}|staff|[a-z]{3,}s) (?:can|will(?: be able to)?) (?:(?:also|then|easily|only|just) )*(log ?in|sign (?:in|up)|request|book|reserve|order|pay|buy|donate|search|browse|download|upload|view|see|track|update|edit|add|manage|post|submit|register|enrol|apply|subscribe|filter|choose|pick|select|compare|rate|report|send|leave|read|find|join|renew|change)\\b`,
  "i",
);
const TRADE_VERB = /^(?:book|reserve|order|pay|buy|donate|register)$/i;
const OFFLINE =
  /\b(?:by (?:phone|post|mail|cash|cheque|hand|bank transfer|calling|ringing|emailing|visiting|texting)|in (?:person|cash|(?:the |our )?(?:shop|store|studio|office|branch|clinic|salon))|(?:at|behind|outside|near) (?:the |our )?(?:door|gate|desk|counter|reception|till|venue|shop|store|office)|on arrival|over the phone|call(?:ing)? us|phone us|currently|already|at the moment|nowadays|usually|normally|these days|(?:old|current|existing) (?:web ?site|site|app|system))\b/i;
/** "We want more customers" is a hope for the business, not a piece of work. */
const GOAL =
  /^(?:to (?:get|attract|reach|have|bring in|find|win) )?(?:(?:more|new|extra|lots of|many|about|around|over|up to|\d[\d,]*\+?|a|good|better) )+(?:\w+ )?(?:visitors?|customers?|people|users?|students?|members?|guests?|clients?|patients?|sales|traffic|enquiries|bookings|orders|leads|donations|response)[\s.!]*(?:\b(?:a|an|per|each|every|from|through|in|via|online|this|next|by)\b.*)?$/i;
const GREETING_ONLY = /^(?:[Hh]i|HI|[Hh]ello|[Hh]ey|[Dd]ear|[Gg]ood (?:morning|afternoon|evening|day))(?:,? (?:there|all|everyone|both|folks|again|sir|madam|sir\/madam|(?:\w+ )?team|[A-Z][\w.'-]*)){0,4}[\s,!.:]*$/;
const PHONE_NUMBER = /\+?\d[\d\s()-]{6,}\d/;
const STYLE_WISH = /^(?:(?:and|also|but|just|so) )*(?:(?:please )?(?:keep|make) (?:it|this|that|things|everything|the (?:site|website|design|look|layout))(?: all)?|(?:(?:the|our) )?(?:overall )?(?:tone|style|look|design|feel|layout|mood)(?: and feel)? (?:should|must|needs? to|has to) (?:be|feel|stay)) (.+)$/i;
const LOOKS = /^(?:to )?(?:(?:also|really|just) )*(?:look|feel|seem)(?: and feel)?\s+(?!(?:at|for|into|after|up)\b)(.+)$/i;
const ANSWER = /^(?:(?:and|but|also) )*(.{2,40}?)\s*[-:]?\s*\b(yes|no)(?: please| thanks)?[\s.!]*$/i;
const COLOURS = /^(?:(?:our|the|brand) )*colou?rs?(?:\s*[:-]\s*| (?:are|should be|must be) (?!(?:on|in|with|at|from|by|up|not)\b))(?=\S)/i;
/** "Each project needs ten images and a short text" is one rule about every project. */
const EACH_ONE = new RegExp(`^(?:(?:each|every|all) .*\\b(?:needs?|must|should|requires?)|(?:(?:the|our|all) )?(?:\\w+ )?(?:${PEOPLE}|staff) needs?)\\b`, "i");
const EDITS = /^(?:change|edit|update|manage|upload|see|view|add|choose|pick|share|remove|send)\b/i;
/** Things a client says to the freelancer, which are about the conversation and not the site. */
const TALK =
  /^(?:to )?(?:(?:also|just|first|really) )*(?:(?:talk|speak|meet|discuss|understand|hire|agree|decide|think|hear)\b|be (?:careful|sure|clear|honest)\b|ask (?:you|my|our|the)\b|check (?:with|if|that|whether|my|our)\b|know (?:how|what|if|when|whether|your|more|the (?:price|cost))\b|see (?:your|some|if|examples)\b|(?:call|ring|email|message|show|send|tell|keep|let) (?:you|me|us)\b|start (?:soon|now|next|in|on|by|as|work)\b|sure\b|your\b|(?:(?:an?|some|any|the|your|more|rough) )*(?:someone|somebody|help|advice|quote(?! (?:form|request|page|button|calculator|tool)s?\b)|quotation|estimate|invoice|price for|cost for|examples? of|developer|designer|freelancer)\b)|\bto (?:the|this) (?:thread|email|chat|group|call|loop)[\s.!]*$/i;
/** "No, wait" and "scrap that" take back whatever came just before. */
const TAKES_BACK =
  /^(?:(?:oh|hmm|and|but|so|sorry|actually) *,? *)*(?:no,? wait|wait,? no|scrap (?:that|it)|forget (?:that|it)|never ?mind|ignore that|leave that|on second thoughts?|(?:we|i)(?:'ve| have)? changed (?:my|our) minds?)\b/i;
const REASON_AFTER = new RegExp(`\\s*(?:,|\\bas\\b|\\bbecause\\b|\\bsince\\b)\\s*(?:(?:the|our|all) )?(?:${PEOPLE}|we|i|they|it|it's|that|that's|this|nobody|no one|everyone)\\b.*$`, "i");
const NOT_CONTENT = /\b(?:payments?|bookings?|orders?|delivery|deliveries|enquir(?:y|ies)|calls?)\b/i;
const UNNAMED = /^(?:them|it|those|these|that|this)\b|^(?:both|all|everything|more|some|one|you|us)$/i;
const BUSINESS_AIM = /^(?:our |the |main )*(?:aim|goal|purpose|objective|target|background)s?\s*(?::|\bis\b)/i;
const SIGNPOST = /^(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|finally|lastly|next|by the way|btw|(?:so )?basically|one more thing|oh and)\s*[,:]\s*(?=\S)/i;
/** "Guests book through Airbnb" is how things work now. */
const HABIT = new RegExp(`^(?:(?:the|our|most|all) )?(?:${PEOPLE}) (?:book|order|pay|buy|reserve|register|donate)\\b(?!.*\\b(?:online|site|website)\\b)|^(?:that|this|it|they|these|those)\\b`, "i");
/** "The website should answer that first" names nothing by itself. */
const POINTS_BACK = new RegExp(`^(?:to )?(?!be\\b)[a-z]+ (?:it|this|that)(?=[\\s.!]*$| (?:first|again|too|as well|instead|now|soon|please)\\b)|^(?:for )?(?:${PEOPLE}|them) to feel\\b`, "i");
const NOTHING_TO_EXCLUDE = /^(?:money|time|idea|clue|problem|worries|rush|hurry|sorry|thanks|thank you|please|need|way|one|doubt)\b|\b(?:it|this|that) again\b|^(?:it|this|that)$/i;
const ADDRESSES_YOU = /^(?:please )?(?:(?:have a )?look at|go to|(?:see|check|visit|read|call|ring|email|open|click|find)(?: out| on)? (?:us|me|our|my|the|your)\b)/i;
const NOT_ON_SITE = /^not (?:(?:on|through|via) (?:the |our )?(?:web ?)?site|online)[\s.!]*$/i;
const UP_BEFORE_THAT = /\b(?:up|live|ready|online|done|finished|launched|completed?|running)\b.*?\b(before|by) (?:that|then)\b/i;
const NOT_A_LIST = /\b(?:sends?|made|makes?|takes?|took|gives?|gave|call|ring|works?|worked|runs?|sells?|sold|got|gets?|said|says|comes?|came|used|likes?|loves?|went|goes|happens?|costs?|closed|opened|opens|closes|started|built|broke|broken|agreed|discussed|decided|handles?|deals?|collects?|uses|manages?|prefers?|knows?|means|thinks?|keeps?|asks?|asking|approves?|stays? with)\b/i;
const SPEAKS = /\b(?:said|says|saying|wrote|writes|asked|asks|told|tells|suggested|suggests|commented|emailed|replied|messaged|mentioned|quoted|complained)\b[^."\n]*$/i;
const OWN = /^(?:(?:and|also|but|so) )*(?:we|i)(?:'ve| have)?(?: already| also| now)*(?: have| got| own)(?: already| got)*\s+(.+)$/i;
const LACK = /\b(?:don't|do not|haven't|have not) (?:have|got|got any|have any)\s+(.+)$/i;

const COURTESY =
  /^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening|day)|thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm) (?:regards|wishes)|best|sincerely|looking forward|hope you|hope this|let me know|talk soon|speak soon|sent from|have a (?:good|great|nice)|ok|okay|bye|take care|subject|re|fwd)\b(?!\s+(?:can|could) (?:you|u)\b)/i;
const QUESTION_FOR_YOU =
  /\b(?:how much|how long|how soon can you|what (?:would|will) (?:it|this|you) (?:cost|charge)|what do you charge|your (?:rates?|price|fees?|availability)|are you (?:free|available)|do you (?:have time|think|offer|also)|(?:can|could) (?:we|you) (?:talk|meet|call|chat|send (?:me |us )?a (?:quote|price)|give (?:me |us )?a (?:quote|price)|quote)|when can you|when could you)\b/i;
const OTHER_VOICE = /\b(?:friend|nephew|niece|cousin|brother|sister|partner|(?:another|other|previous|last) (?:developer|designer|agency|freelancer|guy|company)|agency|someone)\b[^.]*\b(?:said|says|wants|suggest\w*|propos\w*|quoted|thinks?|recommend\w*|offered)\b/i;

const NEVER_SPLIT = /\b(front and centre|front and center|terms and conditions|before and after|click and collect|food and drink|black and white|q and a|pick and mix|privacy and cookies|name and address|date and time)\b/gi;
const LANGUAGE = "(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|urdu|arabic|french|spanish|german|italian|portuguese|dutch|polish|welsh|irish|chinese|mandarin|japanese|korean|russian|turkish|greek)";
const LANGUAGES = new RegExp(`\\b${LANGUAGE}(?:(?:, (?:and )?| and | & )${LANGUAGE})+\\b`, "gi");
const JOINER = /\S\s+(?:with|for|showing|about|where|that|to|like|of|so|which|between|from|by|without|per|in|on)\b/i;
const OPENS_WITH_DOUBT = /^(?:(?:and|also|but|or) )*(?:(?:we|i)(?:'re| are|'m| am) (?:also )?(?:considering|thinking (?:of|about)|toying with)|maybe|perhaps|possibly|probably|potentially|could|can|should|might|would)\b/i;
const LATER = /\b(?:later|future|eventually|some ?day|one day|phase|after (?:the )?launch|post[- ]launch|down the line|at some point)\b/i;

function tidy(text: string): string {
  return text
    .trim()
    .replace(/^(?:(?:and|also|plus|just|only|then|so|please|even|a|an|the|some|our|my|your|any|new|have|has|be) )+/i, "")
    .replace(/[\s,;:]*(?:\b(?:please|too|as well|also|though|thanks|thank you|if possible|etc|and so on|yet|(?:on|for|to|in) (?:the|our|my) (?:new )?(?:web ?site|site))\b)?[\s.,;:!?()]*$/i, "")
    .replace(/[\s.,;:!?]+$/, "")
    .replace(/^["'(\s]+/, "")
    .trim()
    .replace(/^([^()]*\([^()]+)$/, "$1)");
}

function listItems(object: string): string[] {
  const held = object.replace(NEVER_SPLIT, (phrase) => phrase.replace(/ /g, "\u0001")).replace(LANGUAGES, (phrase) => phrase.replace(/ /g, "\u0001").replace(/,/g, "\u0002"));
  const parts = held.split(/\s*(?:(?<!\d),|,(?!\d)|;)\s*(?:and |or |plus )?|\s+(?:and|&|plus|\+|n|as well as)\s+/i).filter((part) => part.trim());
  const items: string[] = [];
  for (const part of parts) {
    const last = items[items.length - 1];
    // "a menu with photos and prices" is one thing. "a menu with photos and a map" is two.
    if (last && JOINER.test(last) && !/^(?:an?|the|our|some|also|\d+)\s/i.test(part.trim())) items[items.length - 1] = `${last} and ${part}`;
    else items.push(part);
  }
  return items.map((item) => item.replace(/\u0001/g, " ").replace(/\u0002/g, ","));
}

interface Items {
  titles: string[];
  style: string[];
  /** Titles the client put a question mark after, as in "home, blog, shop??". */
  doubtful?: string[];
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

const moodWords = (text: string) => tidy(text).split(/\s*(?:(?<!\d),|,(?!\d))\s*(?:and |but )?|\s+(?:and|but)\s+/i).filter(Boolean);

function itemsFrom(rawObject: string): Items {
  const who = /^((?:(?:all|our|the) )?(?:customers?|visitors?|people|users?|members?|guests?|staff|parents?|students?|patients?|clients?|them)) to (?:be able to )?(.+)$/i.exec(rawObject.trim());
  if (who) return { titles: [`${/^them$/i.test(who[1]) ? "They" : upperFirst(tidy(who[1]))} can ${tidy(who[2])}`], style: [] };
  let object = rawObject.trim().replace(/^(?:me|us) /i, "").replace(/^to (?:have|get|see|add|include|build|create|make|be able to|put(?: in)?) /i, "").replace(/^to /i, "").replace(/^(?:it|this|the (?:site|website)) to /i, "").replace(/^you to (?:build|make|create|add) /i, "").replace(/^(?:include|contain|feature)s?\s*:?\s+(?=\S)/i, "");
  if (EACH_ONE.test(object)) return { titles: [upperFirst(tidy(object))], style: [] };
  if (styleOnly(object)) return { titles: [], style: vagueWords(object) };
  const looks = LOOKS.exec(object);
  if (looks) return { titles: [], style: /^like\b/i.test(looks[1]) ? [] : moodWords(looks[1]) };

  // "a calm, elegant website": every word before "website" describes the look.
  const mood = /^(?:(?:an?|the|our|my|new) )*([\w-]+(?:(?:,? and |, )[\w-]+)+) ((?:web ?site|site|web ?page)\b.*)$/i.exec(object);
  if (mood && vagueWords(mood[1]).length && !FEATURE.test(mood[1])) {
    const inner = itemsFrom(mood[2]);
    return { ...inner, style: [...moodWords(mood[1]), ...inner.style] };
  }

  const site = /^([^,]*?\b(?:web ?site|site|web ?page|online presence|web presence)\b)(?!\s*map)(.*)$/i.exec(object);
  if (site && !/\band\b|\bwith\b/i.test(site[1])) {
    const style = vagueWords(site[1]);
    const sized = /\b([a-z0-9]+)[- ]page\b/i.exec(site[1]);
    const kind = tidy(site[1]).replace(VAGUE, " ").replace(/\s+/g, " ").trim();
    const titles = sized ? [`${upperFirst(sized[1])}-page website`] : FEATURE.test(kind) ? [upperFirst(tidy(kind))] : [];
    const count = sized ? Number(tokens(sized[1])[0]) : NaN;
    const counted = sized && count > 1 ? { words: sized[1], count, named: 0 } : undefined;
    // "for our cafe" says whose site it is. "for my bakery and cafe" is still one business.
    const owner = /^\s*for\s+(?:(?!\b(?:with|and|including|that|which|where)\b)[^,:])+?(?=\s*(?:[,:]|\b(?:with|including|that|which|where|having|featuring|comprising|consisting|and an?)\b))/i.exec(site[2]);
    const tail = owner ? site[2].slice(owner[0].length) : site[2];
    const has = /^\s*[,:-]?\s*(?:with|including|that (?:has|includes|shows)|which (?:has|includes)|having|featuring|containing|comprising|consisting of|made up of|to include|and)\s+(.+)$/i.exec(tail);
    const listed = /^\s*:\s*(.+)$/.exec(tail);
    const spoken = /^\s*in\s+(.+)$/i.exec(tail);
    if (spoken && new RegExp(LANGUAGE, "i").test(spoken[1])) return { titles: [...titles, `In ${tidy(spoken[1])}`], style, counted };
    const does = /^\s*(?:where|so that|so|that lets?|to|that)\s+(.+)$/i.exec(tail);
    if (has || listed) {
      const inner = itemsFrom((has ?? listed)![1]);
      const named = listed && counted ? { ...counted, named: inner.titles.length } : counted;
      return { titles: [...titles, ...inner.titles], style: [...style, ...inner.style], doubtful: inner.doubtful, counted: inner.counted ?? named };
    }
    if (does) return { titles: [...titles, upperFirst(tidy(does[1]))], style, counted };
    return { titles, style, counted, websiteOnly: !titles.length };
  }

  const pages = /^(?:(?:about |only |just )?([a-z]+|\d+) )?(?:\w+ )?pages?\s*[:(-]+\s*(?:for )?([^)]+)\)?(.*)$/i.exec(object) ?? /^(?:([a-z]+|\d+) )?(?:\w+ )?pages (?:for|called|named) (.+)$/i.exec(object);
  if (pages) {
    const titled = (name: string) => upperFirst(/\bpage$/i.test(tidy(name)) ? tidy(name) : `${tidy(name)} page`);
    const names = listItems(pages[2]).filter((name) => tidy(name));
    const count = pages[1] ? Number(tokens(pages[1])[0]) : NaN;
    return {
      titles: names.map(titled),
      style: [],
      doubtful: names.filter((name) => name.includes("?")).map(titled),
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
  const doubtful: string[] = [];
  for (const part of parts) {
    if (styleOnly(part)) {
      style.push(...vagueWords(part));
      continue;
    }
    const title = tidy(part);
    if (!title || !/[a-z]{2}/i.test(title)) continue;
    if (parts.length > 1 && /^[a-z]+ pages$/i.test(title)) {
      titles.push(upperFirst(title.slice(0, -1)));
      if (part.includes("?")) doubtful.push(titles[titles.length - 1]);
      continue;
    }
    const pageLike = allPages || (PAGE_NOUN.test(title) && !JOINER.test(title) && !KEEPS_VERB.test(title) && !EDITS.test(title));
    titles.push(upperFirst(pageLike && !/\bpages?$/i.test(title) ? `${title} page` : title));
    if (part.includes("?")) doubtful.push(titles[titles.length - 1]);
  }
  return { titles, style, doubtful };
}

const HEDGE_LEAD =
  /^(?:(?:and|but|also|so|then|we|i|you|u|they|it|there|that|this|might|may|maybe|perhaps|possibly|probably|potentially|eventually|ideally|hopefully|later|could|would|will|can|should|shall|do|does|be|is|are|am|'d|'ll|'re|'m|not|don't|sure|unsure|know|no|idea|undecided|if|whether|about|thinking|think|guess|of|considering|wondering|hoping|open|toying|with|need|needed|want|like|love|add|adding|have|having|take|taking|include|including|offer|offering|get|getting|use|using|accept|accepting|to|for|a|an|the|some|our|my|any|on|at|point|in|future|possible|nice|good|great|what|how|either|just|even|really|you|please|bonus|optional|optionally|phase|2|two|we'd|i'd|we'll|we're|i'm|it'd|it's|say|says|said|suggested|suggests|recommended|told|me|us|down|line|day|one|someday)\b[\s,:]*)+/i;
const HEDGE_TAIL =
  /[\s,]*\b(?:(?:not sure|unsure|undecided|don't know|do not know|still deciding|no idea)(?: yet| right now| for now)?|later on|later|in (?:the )?future|at some point|some ?day|one day|eventually|down the line|if possible|if you can|(?:maybe|perhaps|possibly)(?: (?:in|by|around|next|this) [\w ]+)?|(?:would be|also) (?:nice|good|great|lovely|cool)(?: to [\w ]+)?|(?:might|may|could) (?:come|be added|follow|be nice|happen|work)(?: in)?|can wait|after (?:the )?launch|in phase (?:2|two)|is optional|optional|too|as well|though|etc)\b[\s.,!?]*$|[\s,]*\b(?:but |and )(?:(?:it|that|this|they)(?:'s| is| are)?|not (?:(?:at|for|before) (?:launch|now|the start|the moment)|now|yet|right now|just yet|today|this time))[\s.,!?]*$/i;

/** What a tentative clause is about, with the doubt taken off. */
function subjectOf(text: string): string {
  let core = text.trim().replace(/(?:\s+(?:tho|though|lol|haha|btw))*[\s.!?]+$|(?:\s+(?:tho|though|lol|haha|btw))+$/i, "").replace(/^.*\b(?:said|says|told(?: us| me| them)?|suggest\w*|propos\w*|thinks?|recommend\w*)\s+(?:that )?/i, "");
  core = core.replace(/^.*\bdecided\b(?: yet)?(?: (?:whether|if|on|about))*(?: (?:to|we (?:need|want|should)) )?/i, "").replace(/^(?:(?:maybe|perhaps|and|also|but) )*(?:could|can|should|might|would) (?:the |our |my )?(?:(?:web ?)?site|page|app) (?:also )?(?:be|have|work|include|support|show) /i, "");
  core = core.replace(/^(?:customers?|visitors?|people|users?|patients?|members?|guests?|staff) (?:should|must|could|might|can|to) (?:be able to )?/i, "");
  for (let i = 0; i < 3; i++) core = core.replace(HEDGE_TAIL, "");
  const lead = HEDGE_LEAD.exec(core);
  if (lead && lead[0].length < core.length) core = core.slice(lead[0].length);
  core = core.replace(/^((?:the |our |my )?(?:\w+ ){1,2})be (?=in\b|on\b|available\b)/i, "$1");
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
  if (/^no (?:[\w'-]+ ){1,3}(?:should|must|can|may|will)\b/i.test(text)) return verbatim;
  const named =
    /\b(?:don't|do not|won't|will not|doesn't|does not) (?:really |actually |currently )?(?:need|want|require|include|add|have to have)\s*:?\s+(?!to\b)(.+)$/i.exec(text) ??
    /^(?:(?:and|but|also|so|definitely|absolutely) )*(?:please )?(?:no|without|skip|avoid|exclude|excluding|leave out|remove|drop|scrap|ditch|get rid of|not)(?: need for)?\s+(?:the |any |a |an )?(.+)$/i.exec(text) ??
    /\b(?:need|want|like) to (?:get rid of|remove|drop|avoid|skip|exclude|leave out|scrap|ditch|stop|lose)\s+(?:the |any |a |an )?(.+)$/i.exec(text) ??
    /\b(?:need|want|have) (?:no|zero)\s+(.+)$/i.exec(text) ??
    /^(.+?) (?:is not|isn't|are not|aren't|not) (?:needed|required|necessary|wanted|included|allowed|permitted)\b/i.exec(text) ??
    /\b(?:don't|do not) (?:need|want) (to .+)$/i.exec(text);
  if (named) {
    // "no cart, people pay on delivery" rules out the cart. The rest explains why.
    return named[1]
      .replace(REASON_AFTER, "")
      .split(/\s*(?:(?<!\d),|,(?!\d))\s*(?:and |or |nor )?|\s+(?:or|nor|and)\s+/i)
      .map((part) => upperFirst(tidy(part.replace(/\s+yet[\s.!]*$/i, " for now").replace(/^to (?:have |include |add )?/i, "")).replace(/\s*\b(?:is |are )?(?:needed|required|necessary)\b/i, "")))
      .filter((part) => /[a-z]{2}/i.test(part) && !NOTHING_TO_EXCLUDE.test(part));
  }
  if (/^(?:please )?(?:don't|do not|never) \w+/i.test(text)) return verbatim;
  if (/^.{2,40}? (?:must not|mustn't|should not|shouldn't|(?:is|are) not to be) /i.test(text)) return verbatim;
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
  /** Quoted words of a third person, as in: A guest wrote "add a pool page". */
  private reported: Span[] = [];

  constructor(private message: string) {
    const text = plain(message);
    for (const quote of text.matchAll(/"[^"\n]+"|(?<!\w)'[^\n]+?'(?!\w)/g)) {
      const line = text.slice(text.lastIndexOf("\n", quote.index) + 1, quote.index);
      if (SPEAKS.test(line)) this.reported.push({ start: quote.index, end: quote.index + quote[0].length });
    }
  }

  read(clause: ReadClause) {
    const text = withApostrophes(plain(slice(this.message, clause))).trim().replace(SIGNPOST, "");
    const headingText = clause.heading ? plain(slice(this.message, clause.heading)) : "";
    const evidence: Span[] = clause.heading ? [clause.heading, clause] : [clause];
    const before = this.drafts.length + this.styles.evidence.length;
    const secondHand = this.reported.some((span) => clause.start < span.end && clause.end > span.start);
    const reason = secondHand ? "unread" : this.sort(text, headingText, evidence, clause);
    const used = this.drafts.some((draft) => draft.evidence.some((span) => span.start === clause.start && span.end === clause.end));
    if (!used && this.drafts.length + this.styles.evidence.length === before) this.unused[clause.id] = reason ?? "unread";
  }

  private add(draft: Partial<Draft> & Pick<Draft, "title" | "home" | "reading" | "evidence" | "rank">) {
    this.drafts.push({ topic: "feature", deliverable: draft.home === "confirmed", ...draft });
  }

  private addStyle(words: string[], evidence: Span[]) {
    if (!words.length) return;
    this.styles.words.push(...words);
    this.styles.evidence.push(...evidence);
  }

  /** Puts the clause before this one on the same card. */
  private withPrevious(clause: ReadClause): Span[] {
    if (!clause.previous) return [clause];
    delete this.unused[clause.previous.id];
    return [clause.previous, clause];
  }

  private reopen(draft: Draft, evidence: Span[], hedge: string) {
    Object.assign(draft, {
      home: "ask", reading: "unclear", deliverable: false, rank: RANK.conflict, hedge, evidence: [...draft.evidence, ...evidence],
      question: `You asked for “${lowerFirst(draft.title)}”, then wrote “${hedge}”. Should it be part of the launch?`,
    } satisfies Partial<Draft>);
  }

  /** Reopens what the sentence before asked for or ruled out. */
  private takeBack(text: string, evidence: Span[], clause: ReadClause): boolean {
    const last = this.drafts[this.drafts.length - 1];
    if (!last || last.home === "ask") return false;
    // "On second thought, no blog" says itself what changed.
    if (/^[^.!?\n]*[a-z]/i.test(this.message.slice(clause.end)) && !/[.!?]\s*$/.test(slice(this.message, clause))) return false;
    const from = last.evidence[last.evidence.length - 1];
    if (/\n\s*\n/.test(this.message.slice(from.end, clause.start))) return false;
    for (const draft of this.drafts) {
      if (draft.home === "ask" || draft.evidence[draft.evidence.length - 1] !== from) continue;
      const about = lowerFirst(draft.title);
      Object.assign(draft, {
        home: "ask", reading: "unclear", deliverable: false, rank: RANK.conflict, note: "Taken back straight after", evidence: [...draft.evidence, ...evidence],
        question: `You mentioned “${about}”, then wrote “${tidy(text)}”. What should I go with?`,
      } satisfies Partial<Draft>);
    }
    return true;
  }

  private sort(text: string, heading: string, evidence: Span[], clause: ReadClause): UnusedReason | void {
    const scope = heading ? `${heading} ${text}` : text;
    const afterThanks = this.signingOff;
    this.signingOff = /^(?:thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm)\b|sincerely)/i.test(text);
    if (afterThanks && /^(?:(?:[A-Z][\w.'-]*|&|and)\s*){1,5}$/.test(text)) {
      this.signingOff = true;
      return "courtesy";
    }
    if (GREETING_ONLY.test(text)) return "courtesy";
    if (BUSINESS_AIM.test(text) && !exactDateIn(text)) return "background";
    if (COURTESY.test(text) && !FEATURE.test(text) && !REQUEST.test(text)) return "courtesy";
    if (/\?\s*$/.test(text) && QUESTION_FOR_YOU.test(text) && !budgetIn(text)) return "question";

    const hedge = hedgeIn(scope) ?? (OTHER_VOICE.test(scope) ? (OTHER_VOICE.exec(scope)?.[0].split(" ").pop() ?? null) : null);
    if (SUPPLY_HEADING.test(heading)) {
      if (!MATERIAL.test(text) || isNegative(text)) return "unread";
      this.supplies(text, evidence, hedge);
      return;
    }
    if (this.supply(text, evidence, hedge)) return;

    if (TAKES_BACK.test(text) && contentTokens(text.replace(TAKES_BACK, "")).length < 2 && this.takeBack(text, evidence, clause)) return;

    // "We'd love a live stream, but the budget may not stretch" leaves the live stream open.
    const opinion = /^(?:but )?(?:i|we) (?:think|guess)\b.*\b(?:it|that|this)\b/i.test(text);
    if (hedge && clause.previous && (opinion || !FEATURE.test(text))) {
      const { previous } = clause;
      const joined = plain(this.message.slice(previous.end, clause.start));
      const doubted = this.drafts.filter((draft) => draft.home !== "ask" && draft.topic === "feature" && draft.evidence.some((span) => span.start === previous.start));
      if (doubted.length && (/\b(?:but|though|although)\b/i.test(joined) || opinion)) {
        for (const draft of doubted) this.reopen(draft, evidence, hedge);
        return;
      }
    }

    const answer = hedge ? null : ANSWER.exec(text);
    if (answer && contentTokens(answer[1]).length && !/\b(?:is|are|was|says?|said|if|we|i|you|it|that|well|oh|ok|okay|sure|yeah|right|great|perfect|hmm|absolutely|definitely)\b/i.test(answer[1])) {
      const yes = /yes/i.test(answer[2]);
      for (const item of listItems(answer[1])) {
        const title = upperFirst(tidy(item));
        if (title) this.add({ title, home: yes ? "confirmed" : "excluded", reading: yes ? "confirmed" : "exclusion", evidence, rank: 0 });
      }
      return;
    }
    if (!hedge && COLOURS.test(text) && !text.includes("?") && !isNegative(text)) {
      this.add({ title: upperFirst(tidy(text)), home: "confirmed", reading: "confirmed", evidence, rank: 0 });
      return;
    }

    let rest = text;
    const budget = budgetIn(rest);
    if (budget) {
      this.budget(budget, evidence, hedge);
      if ((!REQUEST.test(rest) && !IMPERATIVE.test(rest)) || /\bkeep (?:(?:the|our|all|it|this) ?)*(?:total|costs?|bill|whole thing|project)?\b/i.test(rest)) return;
      rest = (rest.slice(0, budget.start) + rest.slice(budget.end)).replace(/\b(?:our |my |the )?budget(?: is| of)?\b|\b(?:for|under|within|on a)\s*$/gi, " ");
    }
    const asked = REQUEST.exec(rest) ?? ASK_YOU.exec(rest) ?? IMPERATIVE.exec(rest);
    if (asked && (TALK.test(rest.slice(asked.index + asked[0].length)) || TALK.test(rest.slice(asked.index)))) return "question";
    if (ADDRESSES_YOU.test(rest) && !hedge) return "unread";

    const reference = UP_BEFORE_THAT.exec(rest);
    if (reference) {
      const earlier = clause.previous ? slice(this.message, clause.previous) : "";
      const date = exactDateIn(earlier);
      if (date && !hedge && !hedgeIn(earlier) && !isNegative(rest)) {
        this.add({ title: `Launch ${reference[1].toLowerCase()} ${date}`, home: "confirmed", reading: "confirmed", evidence: this.withPrevious(clause), rank: 0, topic: "deadline", deliverable: false });
        return;
      }
      if (/\bthat\b/i.test(reference[0])) {
        this.add({ title: "Launch date", home: "ask", reading: "unclear", evidence, rank: RANK.deadline, topic: "deadline", hedge: hedge ?? `${reference[1]} that`, question: "What date do you need the site live by?" });
        return;
      }
    }
    const deadline = deadlineIn(rest);
    if (deadline) {
      this.deadline(deadline, evidence, hedge, /\?\s*$/.test(text));
      rest = `${rest.slice(0, deadline.start)} ${rest.slice(deadline.end)}`.replace(/\s+/g, " ").trim();
      const named = contentTokens(rest).filter((word) => !/^(?:live|launch|ready|up|finish|done|complet|deliver|deadline|due|go|open|run|sure|when|might|could|may|mayb|hop|ideal|possibl|around|about|it|new|full|whole|everything|latest)/.test(word));
      if (!named.length) return;
    }

    if (NOT_ON_SITE.test(rest) && clause.previous && !hedge) {
      const about = tidy(slice(this.message, clause.previous));
      this.add({ title: `${upperFirst(about)}, ${rest.replace(/[\s.!]+$/, "")}`, home: "excluded", reading: "exclusion", evidence: this.withPrevious(clause), rank: 0 });
      return;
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

    const wish = STYLE_WISH.exec(rest);
    if (wish && (vagueWords(wish[1]).length || /^(?:please )?keep\b/i.test(rest))) {
      if (!vagueWords(wish[1]).length) return "unread";
      this.addStyle(vagueWords(wish[1]), evidence);
      return;
    }

    const object = this.requestObject(rest, scope, clause);
    if (hedge && !(object !== null && /^either$/i.test(hedge))) {
      if (object !== null || FEATURE.test(rest) || heading || /\b(?:add|sell|offer|have|include|take|let|allow|need|want|show|decided)\b/i.test(rest) || (OPENS_WITH_DOUBT.test(rest) && !/\b(?:we|i|you)(?:'ll|'re|'m| will| are| am)\b(?! (?:also )?(?:considering|thinking|toying))/i.test(rest)) || /^(?:can wait|later|not (?:urgent|essential|a priority))$/i.test(hedge)) return this.open(rest, evidence, hedge);
      if (/\b(?:maybe|perhaps|possibly|optional)[\s.!?]*$/i.test(rest) && rest.split(/\s+/).length < 8) return this.open(rest, evidence, hedge);
      // "Careers might move to phase two" casts doubt on the careers page asked for earlier.
      const words = contentTokens(rest);
      const doubted = this.drafts.find((draft) => draft.deliverable && keyOf(draft).length > 0 && keyOf(draft).every((word) => words.includes(word)));
      if (doubted) return this.reopen(doubted, evidence, hedge);
      return "unread";
    }
    if (object === null) return /\b(?:we're|we are|i'm|i am|we run|i run|i own|we own|our (?:business|company|studio|shop)|we sell|we make|we offer|we've|my name|based in|located)\b/i.test(text) ? "background" : "unread";

    if (GOAL.test(object)) return "background";
    const asksMe = ASK_YOU.test(text);
    // "A blog?" is a question, not a request. "Can you add a blog?" is one.
    if (!asksMe && /(?:^|[^?])\?[\s)]*$/.test(text)) return this.open(rest, evidence, "?");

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
    const items = itemsFrom(asksMe ? object.replace(/\?+[\s)]*$/, "") : object);
    this.addStyle(items.style, evidence);
    for (const title of items.titles) {
      if (items.doubtful?.includes(title)) this.open(title, evidence, "?");
      else this.add({ title, home: "confirmed", reading: "confirmed", evidence, rank: 0 });
    }
    if (items.counted) this.counted.push({ ...items.counted, evidence });
    if (items.websiteOnly) return "background";
  }

  /** "We need a gallery without captions" asks for something even though it contains a negative. */
  private positiveRequest(text: string): boolean {
    const match = REQUEST.exec(text) ?? IMPERATIVE.exec(text);
    if (!match) return false;
    const end = match.index + match[0].length;
    return !isNegative(text.slice(0, end)) && !/^(?:no|not)\b|^(?:to )?(?:get rid|remove|drop|avoid|skip|exclude|leave out|scrap|ditch|stop|lose)\b/i.test(text.slice(end));
  }

  private requestObject(text: string, scope: string, clause: ReadClause): string | null {
    const object = this.rawObject(text, scope, clause);
    // "need it in 3 weeks" is about the site itself, not a piece of work.
    return object && (/^(?:it|this|that|them)\b(?! to\b)/i.test(object.trim()) || POINTS_BACK.test(object.trim())) ? null : object;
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
    const counted = /^(?!.*\b(?:not|no|if)\b)(?:[^:]{0,60} )?((?:[a-z]+|\d+) (?:\w+ )?pages\s*:\s*\S.*)$/i.exec(text);
    if (counted) return counted[1];
    const ability = CAN_DO.exec(text);
    if (ability && FEATURE.test(text) && !OFFLINE.test(text) && !/\bby email\b/i.test(text)) {
      const online = /\b(?:online|web ?site|site|app|page|form|account|slots?)\b/i.test(text);
      if (!TRADE_VERB.test(ability[1]) || online) return text;
    }
    const others = OTHERS_MUST.exec(text);
    if (others && !/^(?:(?:we|i|you|they|there)\b|(?:everything|it all|all|things)$)/i.test(others[1]) && !/\b(?:it|so|because|if|which|whether)\b/i.test(others[1]) && !/\b(?:was|were|had|did)\b/i.test(text)) {
      if (/^(?:needs?|requires?)$/i.test(others[2])) {
        const object = text.slice(others[0].length).trim();
        if (GOAL.test(object)) return null;
        if (/\b(?:site|website|app|web ?page)$/i.test(others[1])) return object;
        const wanted = FEATURE.test(object) || MATERIAL.test(object) || /\bpages?\b/i.test(object);
        // "Each product needs three photos" describes every product, and "Members need a login" says who it is for.
        if (/^(?:each|every|all)\b/i.test(others[1]) || AUDIENCE.test(others[1])) return wanted ? text : null;
        // "Our business needs customers" is not a request. "The school needs a calendar" and "The menu needs prices" are.
        if (!FEATURE.test(others[1]) || /\b(?:shop|store|team|business|company)$/i.test(others[1])) return wanted ? object : null;
      }
      if (/^(?:is|are)/i.test(others[2]) || /\bbe (?:there|ready|live|available|included|done|in|up)[\s.!]*$/i.test(text)) return others[1];
      return text.replace(/\b(?:must|should|needs? to|has to|have to) be able to\b/i, "can");
    }
    const there = /^(?:and |also )?there (?:should|must|needs? to|has to) be\s+(.+)$/i.exec(text);
    if (there) return there[1];

    if (PHONE_NUMBER.test(text)) return null;
    // "a phone number people can tap" is a thing with a description, not a statement.
    const thing = /^(?:(?:just|only|and|also|plus|with) )*(?:an?|some) /i.test(text)
      ? text.replace(/ (?:that |which |where )?(?:people|visitors|customers|users|guests|members|parents|patients|students|clients|they|we|i) (?:can|could|will) (?=\w)/gi, " ")
      : text;
    const verb = /\b(?:we|i|you|they|he|she|is|are|was|were|has|have|had|will|would|can|could|did|does|do)\b/i.test(thing) || NOT_A_LIST.test(thing);
    const continues = this.requested.has(clause.sentenceId);
    if (continues && /^\w+ (?:can|will)\b/i.test(text)) return text;
    if (verb || text.split(/\s+/).length > 14) return null;
    const asked = scope !== text && (REQUEST.test(`${scope} x`) || /\b(?:need|want|pages|features|must|require|include|scope|list|deliverables)\b/i.test(scope));
    const named = FEATURE.test(text) && !/^(?:(?:and|also|but) )*(?:my|your|his|her|their)\b|\bus\b/i.test(text);
    if (!asked && (OFFLINE.test(text) || HABIT.test(text))) return null;
    return asked || continues || named ? text.replace(/^yes to /i, "").replace(/^([^,]+?) (?:needed|required)[\s.!]*$/i, "$1").replace(/^(?:features?|deliverables?|scope|must[- ]haves?)\s*[:-]\s*/i, "") : null;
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
    const supplied = NOT_A_SUPPLIER.test(text) ? null : SUPPLY.exec(text);
    const passive = SUPPLIED_BY_US.exec(text);
    const own = OWN.exec(text);
    let object = supplied?.[2] ?? (passive && !NOT_CONTENT.test(passive[1]) ? passive[1] : undefined);
    if (!object && !NOT_A_SUPPLIER.test(text)) {
      const helped = HELPER_SUPPLIES.map((pattern) => pattern.exec(text)?.[1]).find(Boolean);
      if (helped && MATERIAL.test(helped)) object = helped;
    }
    if (supplied && /^(?:do|sort|choose|pick|give|share|collect|arrange|organi[sz]e)$/i.test(supplied[1]) && !MATERIAL.test(supplied[2])) object = undefined;
    if (!object && own && ASSET.test(own[1]) && !/\b(?:old|outdated|need|to)\b/i.test(own[1])) object = own[1];
    if (!object || isNegative(text) || UNNAMED.test(tidy(object))) return false;
    this.supplies(object, evidence, hedge, Boolean(passive && !supplied));
    return true;
  }

  private supplies(object: string, evidence: Span[], hedge: string | null, passive = false) {
    object = object.replace(/[\s,]*\b(?:myself|ourselves|for you|to you|by (?:next |this )?\w+|(?:next|this) \w+|tomorrow|tmrw|tmr|soon|later|already|on \w+day|every \w+|tonight|over|separately|via \w+|in (?:a|an|\d+) \w+|when .+|once .+)\b[\s.!]*$/i, "");
    for (const item of listItems(object)) {
      const name = tidy(item).replace(/^(?:all|both)(?: of)?(?: the| our| my)? /i, "").replace(/^(?:pay for|have|own|got) /i, "");
      if (!name || UNNAMED.test(name)) continue;
      const title = /^(?:\d|[A-Z])/.test(name) ? name : `The ${name}`;
      if (hedge && !/^later$/i.test(hedge)) {
        this.add({ title: `${upperFirst(name)}, who supplies them`, home: "ask", reading: "unclear", evidence, rank: RANK.content, topic: "content", hedge, question: `Will you supply the ${name}, or should I plan for that?` });
      } else {
        this.add({ title: passive ? `The ${lowerFirst(name)}` : title, home: "provides", reading: "confirmed", evidence, rank: 0, topic: "content" });
      }
    }
  }

  private budget(budget: NonNullable<ReturnType<typeof budgetIn>>, evidence: Span[], hedge: string | null) {
    if (budget.firm && !hedge) {
      this.add({ title: `Budget: ${budget.words}`, home: "confirmed", reading: "confirmed", evidence, rank: 0, topic: "budget", deliverable: false });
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
      this.add({ title: `Launch ${/^(?:by|before|within|no|until)/i.test(words) ? lowerFirst(words) : `by ${words}`}`, home: "confirmed", reading: "confirmed", evidence, rank: 0, topic: "deadline", deliverable: false });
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
    if ((draft.topic === "deadline" || draft.topic === "budget") && twin.reading !== draft.reading && twin.rank !== RANK.conflict) {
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
