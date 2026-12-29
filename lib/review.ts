import { clientName } from "./client";
import { anyDateIn, budgetIn, deadlineIn, exactDateIn, hedgeIn, isNegative, lastFigure, MONEY, MONTHS, onlyDate, onlySum, PRICE_FOR_OTHERS, SOLD_BY_THEM, VAGUE } from "./signals";
import { stillHindi } from "./hinglish";
import { readable } from "./readable";
import { APOLOGY, contentTokens, CORRECTS, lowerFirst, plain, slice, splitMessage, tokens, upperFirst, withApostrophes, withoutSender, type ReadClause } from "./text";
import type { Card, Review, Span, UnusedReason } from "./types";

export const MESSAGE_LIMIT = 4000;
export const QUESTION_LIMIT = 7;

type Draft = Omit<Card, "id">;

const RANK = { conflict: 0, scope: 1, feature: 2, deadline: 3, budget: 4, followUp: 5, content: 6, hosting: 7, style: 8, signoff: 9 };

const FEATURE =
  /\b(?:pages?|gallery|galleries|menu|contact|about(?: us)?|home(?:page)?|blog|news|shop|store|cart|checkout|book(?:ing|ings)?|appointments?|reservations?|order(?:s|ing)?|payments?|deposits?|forms?|log ?in|sign[- ]?(?:in|up)|accounts?|maps?|calendar|timetable|schedule|faqs?|newsletter|search|reviews?|testimonials?|portfolio|chat|whatsapp|video|slideshow|services|pricing|price list|events?|team|dashboard|admin|languages?|seo|analytics|quiz|membership|subscriptions?|delivery|tracking|directions|opening hours|logo|banner|buttons?|filters?|gift cards?|vouchers?|downloads?|listing|directory|catalogue|catalog|brochure|phone number|email address|contact details|profiles?|music|captions?|subtitles?|voice[- ]?overs?|narration|script|animations?|teasers?|trailers?|thumbnails?|reels?|(?:final|source|vector|print|editable) files?|(?:business|visiting|menu) cards?|letterheads?|packaging|labels?|signboards?|signage|stationery|mascot|taglines?|palette|font pairing|posters?|flyers?|templates?|mock-?ups?|icons?|(?:instagram|insta|social)(?: media)?(?: feed| links?| kit)?|timings|opening times|rates|sections?)\b/i;
const PAGE_NOUN =
  /\b(?:timetable|gallery|menu|contact(?: us)?|about(?: us)?|home|services|pricing|prices|blog|faqs?|team|portfolio|testimonials|schedule|plans|events|reviews|news|locations?|careers|projects|classes|courses)$/i;
const ASSET =
  /\b(?:logo|photos?|pictures?|images?|videos?|text|copy|content|wording|domain|hosting|brand(?:ing)?(?: guidelines| assets)?|menu|prices|price list|colou?rs|fonts?|artwork|brochure|descriptions?|testimonials|reviews)\b/i;
const VAGUE_OBJECT = /\b(?:something|stuff|things|the usual|usual|the standard|standard|the normal|everything|anything|whatever|the basics|basics|all that)\b/i;
const WEBSITE = /\b(?:web ?site|site|web ?page|online presence|web presence)\b/i;

const REQUEST =
  /(?<=^(?:(?:we|i)(?:'(?:re|m|ve))?|[a-z]{3,}ing) .+ )and (?:also )?(?:need|want|require|would (?:like|love))\s+|(?:^|[,;!.]\s*)(?:(?:and|also|just|so|really) )*(?:needs?|wants?|require|looking for|would (?:like|love)|after|must[- ]haves?)\s*:?\s+|\b(?:we|i|they|the client)(?:(?:'d| would) (?:also |really |just )*(?:like|love|want|prefer)|(?:'ll| will)? ?(?:(?:also|really|definitely|just|only|still|basically|mainly|obviously|actually|now|do) )*(?:need|want|require|are after|am after|are looking for|am looking for|must have|have to have|(?:must|should) be able to|expect (?:the (?:web ?)?site|it) to)|'(?:re|m) (?:after|looking for|looking to (?:have|get|build)))\s*:?\s+|^(?:(?:and|also|so|but) )*(?:our|the|my) (?:[\w'-]+ )?(?:school|college|society|clinic|hospital|company|business|firm|office|shop|store|club|academy|studio|ngo|trust|foundation|association|committee|church|temple|hotel|restaurant|cafe|bakery|gym|salon|startup|brand|team) (?:wants|would (?:like|love)|is looking for)\s*:?\s+/i;
const SITE_MUST =
  /^(?:(?:and|also|but|so|then) )*(?:it|this|(?:the |our |my )?(?:new )?(?:site|website|app|web ?page))(?:'ll| will)? (?:(?:also|really|just) )?(?:must|should|needs? to|need|needs|has to|have to|will need to|will need)\s+|^(?:must|should|needs to|has to)\s+(?:also )?/i;
const BUILD_VERB = "build|make|add|create|design|include|set up|put(?: in)?|write(?! back)|develop|show|integrate|connect|link|display|redo|redesign|replace|move|migrate|translate|install|provide|give us|use|keep|repair|rebuild|refresh|improve|fix(?! (?:up )?(?:(?:a|the|an|some) )?(?:time|date|day|call|meeting|appointment|price|budget)\\b)|update(?! (?:us|me|you|him|her|them|on|about)\\b)";
const IMPERATIVE = new RegExp(`^(?:(?:and|also|then|just|so) )*(?:please |kindly |pls |plz )*(?:also )?(?:${BUILD_VERB})\\s*:?\\s+`, "i");
const ASK_YOU = new RegExp(
  `\\b(?:(?:can|could|would|will) (?:you|u)|we(?:'d)? (?:need|want|like) you to|you(?:'ll| will)? (?:need to|should|must|have to)|you will|you'll)\\s+(?:please |also |just )*(?=(?:${BUILD_VERB}|take|shoot|sort|handle|do)\\b)`,
  "i",
);
const KEEPS_VERB = /^(?:write|design|redo|redesign|repair|rebuild|refresh|improve|fix|update|replace|move|migrate|translate|connect|link|integrate|show|display|use|keep|take|shoot|handle|install)\b/i;
const OTHERS_MUST = /^(.{2,60}?)\s+(must|should|needs? to|has to|have to|needs?|requires?|will need to|(?:is|are) (?:needed|required|essential|important|a must|necessary))\b/i;
const SUPPLY =
  /^(?:(?:and|also|but|then|so) )*(?:(?:i|we|he|she|they|my (?:\w+ ){1,2}?|our (?:\w+ ){1,2}?|(?:the (?:secretary|principal|chef|manager|owner|director|designer|photographer|printer|supplier) )|(?:(?:dr|mr|mrs|ms|prof)\.? )?[A-Z]\w+ ))\s?(?:'ll|will|shall|can|could|might|may|(?:'re|are|'m|am) (?:going to|happy to)|have to|has to)\s+(?:(?:also|then|be able to|probably|just) )*(?:be )?(send|sending|furnish|gather|compile|provide|providing|supply|supplying|give|share|write|handle|take care of|upload|bring|shoot|email|forward|whatsapp|arrange|organi[sz]e|buy|purchase|register|sort out|sort|do|pay for|prepare|collect|pass on|drop off|choose|pick|take|make|create|draw|record)\s+(?:you |over |across |on )*(.+)$/i;
const SUPPLIED_BY_US = /^(.+?) (?:will be|is being|are being|is|are) (?:provided|supplied|sent|shared|given|uploaded|emailed|written|handled|done|taken|made|designed|drawn|prepared) by (?:us|me|our \w+|my \w+)\b/i;
const MATERIAL =
  /\b(?:logo|photos?|photographs?|pictures?|pics?|images?|videos?|text|copy|content|wording|domain|hosting|brand(?:ing)?|menu|prices|price list|colou?rs|fonts?|artwork|brochures?|descriptions?|testimonials|reviews|bios?|profiles?|icons?|illustrations?|drawings?|captions?|lists?|reports?|pdfs?|files?|documents?|leaflets?|flyers?|itinerar(?:y|ies)|catalogues?|details|tips|articles?|recipes?|case stud(?:y|ies)|translations?|spreadsheets?|information|write-?ups?|docs?|slides?|music|audio|recordings?|scripts?|footage|clips?|storyboards?|voice[- ]?overs?|narration|subtitles?)\b/i;
const HELPER =
  "(?:(?:my|our|the) (?:\\w+ )?(?:daughter|son|wife|husband|partner|nephew|niece|brother|sister|cousin|friend|colleague|mother|father|mum|mom|dad|supplier|designer|photographer|writer|copywriter|illustrator|assistant|manager|secretary|director|principal|owner|printer|editor|volunteer|intern|agency|associate|employee|teacher|accountant|lawyer|coach|chef|trainer|team)|someone (?:from|on|in|at) (?:our|my|the) \\w+|one of (?:us|our \\w+))";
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
/** "Out of scope: blog" on one line says the same as a heading above a list. */
const LABELLED =
  /^((?:not (?:needed|required|included|in scope|wanted|now|for launch)|(?:out of|outside|in) scope|exclusions?|excluded|included|includes|(?:won't|should)[- ]haves?|(?:the )?client (?:provides|to provide|will provide)|we(?:'ll| will)? (?:provide|send|supply)|provided by (?:us|me|(?:the )?client)|from (?:us|me|(?:the )?client)|(?:features?|pages|functionality|sections) (?:needed|required|wanted|we (?:need|want))|phase (?:1|one)|time(?:line|frame))\s*(?::|-(?=\s)))\s*(\S.*)$/i;
const STYLE_LABEL = /^(?:(?:overall|visual|brand|site|website) )?(?:style|tone|mood|look(?: and feel)?|feel|vibe|design|aesthetic)\s*:\s+(.+)$/i;
/** "Email: priya@kiln.com" says how to reach them. */
const HOW_TO_REACH = /^(?:my |our )?(?:contact|e-?mail|phone|mobile|tel|whatsapp|website|site|url|link|address|instagram|insta|facebook|fb|linkedin|twitter)(?: (?:no|number|id|address|page|details))?\s*[:-]\s*(?:\S*@\S+|\S+\.\S{2,}|\+?[\d\s()-]{7,})[\s.]*$/i;
const TITLE_ONLY = /^(?:(?:project|website|site|client|creative|design) )*(?:overview|brief|summary|introduction|background|about (?:us|the (?:project|business|client)))\s*:?$/i;
const ABOUT_THEM = /^(?:target |main )?(?:client|business|company|brand|organi[sz]ation|project|audience|users|customers|industry|sector|name|location)(?: (?:name|type|title))?\s*:/i;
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
const LETS_TALK = /^let(?:'|’)?s (?:chat|talk|connect|discuss|catch up|speak|get on a call)\b[^,;]{0,30}$/i;
const GREETING_ONLY = /^(?:[Hh]i|HI|[Hh]ello|[Hh]ey|[Dd]ear|[Gg]ood (?:morning|afternoon|evening|day))(?:,? (?:there|all|everyone|both|folks|again|sir|madam|sir\/madam|(?:\w+ )?team|[A-Z][\w.'-]*)){0,4}[\s,!.:]*$/;
/** "Priya", "Priya Rao" or "Maya & Tom" under a thank you. */
const SIGNED = /^(?:[A-Z][\w.'-]*|and|&)(?:(?:\s+|(?=&)|(?<=&))(?:[A-Z][\w.'-]*|and|&)){0,4}\s*$/;
const PHONE_NUMBER = /\+?\d[\d\s()-]{6,}\d/;
const STYLE_WISH = /^(?:(?:and|also|but|just|so) )*(?:(?:please )?(?:keep|make) (?:it|this|that|things|everything|the (?:site|website|design|look|layout))(?: all)?|(?:(?:the|our) )?(?:overall )?(?:tone|style|look|design|feel|layout|mood)(?: and feel)? (?:should|must|needs? to|has to) (?:be|feel|stay)) (.+)$/i;
const LOOKS = /^(?:to )?(?:(?:also|really|just) )*(?:look|feel|seem)(?: and feel)?\s+(?!(?:at|for|into|after|up)\b)(.+)$/i;
const ANSWER = /^(?:(?:and|but|also) )*(.{2,40}?)(?:\s*[-:])?\s*\b(yes|no)(?: please| thanks)?[\s.!]*$/i;
/** "Modern, with a booking form" and "clean and have a gallery" describe the look, then ask for something. */
const LOOK_THEN = /^(?:(?:to )?(?:be|is|looks?|feels?|stays?)(?: and feels?)? )?(.{3,60}?),?\s+(?:with|(?:and|but)(?: also| to)? (?:have|has|include|includes|contain|contains|show|shows|offer|offers|feature|features|with))\s+(.+)$/i;
const COLOURS = /^(?:(?:our|the|brand) )*colou?rs?(?:\s*[:-]\s*| (?:are|should be|must be) (?!(?:on|in|with|at|from|by|up|not)\b))(?=\S)/i;
/** "Each project needs ten images and a short text" is one rule about every project. */
const EACH_ONE = new RegExp(`^(?:(?:each|every|all) .*\\b(?:needs?|must|should|requires?)|(?:(?:the|our|all) )?(?:\\w+ )?(?:${PEOPLE}|staff) needs?)\\b`, "i");
const EDITS = /^(?:change|edit|update|manage|upload|see|view|add|choose|pick|share|remove|send)\b/i;
/** Things a client says to the freelancer, which are about the conversation and not the site. */
const TALK =
  /^(?:to )?(?:(?:also|just|first|really) )*(?:(?:talk|speak|meet|discuss|understand|hire|agree|decide|think|hear)\b|be (?:careful|sure|clear|honest)\b|ask (?:you|my|our|the)\b|check (?:with|if|that|whether|my|our)\b|know (?:how|what|if|when|whether|your|more|the (?:price|cost))\b|see (?:your|some|if|examples)\b|(?:call|ring|email|message|show|send|tell|keep|let) (?:you|me|us)\b|start (?:soon|now|next|in|on|by|as|work)\b|sure\b|your\b|(?:(?:an?|some|any|the|your|more|rough) )*(?:someone|somebody|help|advice|quote(?! (?:form|request|page|button|calculator|tool)s?\b)|quotation|estimate|invoice|price for|cost for|examples? of|developer|designer|freelancer)\b)|\bto (?:the|this) (?:thread|email|chat|group|call|loop)[\s.!]*$/i;
const CORRECTION = new RegExp(`^(?:(?:and|but|so|also) )*(?:${CORRECTS}[\\s,:.!-]*)+`, "i");
/** After a full stop, "Actually" may only add something. "Sorry" and "no wait" always replace. */
const MAY_ADD = /^(?:(?:and|but|so|also|actually|i mean)\b[\s,:.!-]*)+$/i;
/** "A slideshow instead?" and "Actually, make it a slideshow" change what was asked for just before. */
const INSTEAD = /\binstead[\s.!?]*$/i;
const BETTER = /\b(?:is|are|would be|might be) (?:better|nicer|best)\b|^(?:please )?(?:make|change) (?:it|that|this)\b/i;
const INSTEAD_OF = /\binstead of (?:an? |the |our |my )?(.{3,40}?)(?=[,.!?]|$| (?:we|i|please|can|could)\b)|^(?:please )?(?:change|replace|swap|switch|turn) (?:the |our |my )?(.{3,40}?) (?:to|with|into|for)\b/i;
const LAST_APOLOGY = new RegExp(`[\\s,;-]+${APOLOGY}[\\s.!]*$`, "i");
/** What a correction puts in the place of something else: "six pages" or "a booking form", but not "we also need a map". */
const A_THING = new RegExp(`${FEATURE.source}|^(?:an?|the|some|just|only|\\d+|two|three|four|five|six|seven|eight|nine|ten|twelve)\\b`, "i");
const SAYS_MORE = /\?|\b(?:we|i|you|it|they|is|are|was|were|has|have|had|will|would|can|could|should|must|needs?|wants?|too|also|as well|yes|please|forgot|add|another|more)\b/i;
/** "Forget the blog" rules it out, the same as "no blog". */
const DROPS = new RegExp(`^(?:please )?(?:scratch|forget(?: about)?|cancel|never ?mind(?: about)?|lose|bin|ignore)\\s+(?=(?:the|that|my|our|those|a|an|any)\\s.*${FEATURE.source})|^(?:please )?(?:forget(?: about)?|never ?mind(?: about)?)\\s+(?=(?:[\\w'-]+ )?${FEATURE.source})|^(?:please )?(?:lose|bin|scratch|cancel)\\s+(?=(?:the|our|my|that|those) (?:[\\w'-]+ ){0,2}[\\w'-]+[\\s.!]*$)`, "i");
/** "We've dropped the blog", "we're not doing the blog" and "my partner vetoed the blog" rule it out too. */
const DROPPED =
  /^(?:(?:and|but|so|also|actually|sorry|well)[\s,]+)*(?:(?:we|i|they|(?:my|our) [\w'-]+)(?:'ve| have| has)?(?: (?:now|since|also|just|already|sadly))* (?:dropped|scrapped|cancell?ed|vetoed|ditched|binned|shelved|axed|decided against|gone off|given up on|ruled out|said no to)|(?:we|i)(?:'re| are|'m| am) (?:dropping|scrapping|cancell?ing|ditching)|(?:(?:we|i)(?:'re| are|'m| am) )?(?:not (?:doing|having|adding|building|including|going (?:ahead |forward )?with|bothering with)|no longer (?:doing|having|adding|building|including)))\s+(?=(?!(?:it|that|this|them|those)\b)\S)(?!.*\b(?:is|are|would|should|will|can|could)\b)/i;
/** "The blog is off the table" says the same the other way round. */
const OFF_THE_TABLE =
  /^(?:(?:and|but|so|also|actually|sorry)[\s,]+)*((?:the|our|my|that|any)\s.{2,40}?|[\w'-]+(?: [\w'-]+)?) (?:(?:is|are|has been|have been)(?: now| all)? (?:off the (?:table|list|cards)|cancell?ed|dropped|scrapped|shelved|binned|vetoed|no longer (?:needed|required|wanted|happening))|(?:can|could) be (?:left out|skipped|dropped)|(?:should|must) be (?:left out|skipped|dropped|removed))(?: (?:for now|now|after all))*[\s.!]*$/i;
/** "Hold off on the blog for now" leaves it open. */
const HOLD_OFF =
  /^(?:(?:please|but|and|also|so|actually|let's|we'll|we can)[\s,]+)*(?:hold off(?: on)?|postpone|put off|push back|(?:park|pause|shelve)(?= (?:the|that|this|our|my) ))(?: (?:building|making|adding|doing))? (?!(?:it|that|this|them|those)\b)(.+?)(?:,? (?:for now|for the moment|for the time being|a (?:bit|while|little)|please))*[\s.!]*$/i;
/** "We agreed on a home page and a gallery" asks for them, the same as "we need". */
const AGREED = new RegExp(`^(?:(?:and|so|ok|also)[\\s,]+)*(?:we|i)(?:'ve| have)? (?:agreed|settled|decided)(?: (?:on|upon|to (?:have|include|go with)))? (?=(?:an?|the|\\d+|two|three|four|five|six|seven|eight)\\s.*${FEATURE.source})(?!.*\\b(?:is|are|was|were|stays?|will|would|should|can|has|have|not|no)\\b)`, "i");
/** "Leave the prices page" ends there, so it is left out. "Leave the prices page as it is" keeps it. */
const LEAVES =
  /^(?:(?:actually|sorry|no|ok|okay|and|but|so|also|please|just|let's|we can|you can)[\s,]+)*leave (?=(?:the|that|those|our|my) (?:(?!(?:as|to|on|in|up|with|at|for|alone|there|here|open|visible|unchanged|same|like|how|where|is|it|until|till|space|room|blank)\b)[\w'-]+ ?){1,5}(?: (?:for now|then|please|thanks|instead))?[\s.!]*$)/i;
/** "Don't build the members area until we approve the design": wanted, but not agreed yet. */
const NOT_UNTIL =
  /^(?:(?:please|but|and|also|so|actually)[\s,]+)*(?:(?:don't|do not|never) (?:build|start|make|add|do|create|begin|design|develop|publish|launch|include|work on|start on|set up|put up)|hold off(?: on)?|hold|wait (?:on|with))(?: (?:building|making|adding|designing|work on|with))? (.+?),? (?:until|till|unless|before|without) (?=\S)/i;
/** "Scrap that, people can just call us" cancels what came before, whatever reason follows. */
const CANCELS =
  /^(?:(?:oh|hmm|and|but|so|or|well|sorry|actually|no|nahi|arre|wait|please|let's|we can|just)\b[\s,]*)*(?:(?:scrap|scratch|cancel|strike|forget(?: about)?|ignore|drop|skip|leave|remove) (?:that|it|this)(?: one| part| idea)?|never ?mind|rehne (?:do|dijiye|dein)|chh?odo|(?:cancel|hata) (?:kar )?do)(?=\s*(?:[,;:.!–—-]|$))/i;
/** "Our logo looks dated" is why they want the work, not the work. */
const COMPLAINT =
  /^(?:(?:and|but|because|also|right now|currently|honestly) )*(?:our|my|the|this)\b (?:[\w'-]+ ){1,4}(?:looks?|feels?|seems?|is|are|has become|have become)(?: (?:so|very|really|too|a bit|a little|pretty|quite|rather|getting|super|just|now|kind of))* (?:out ?dated|dated|old|old[- ]fashioned|boring|ugly|slow|broken|cluttered|messy|confusing|tired|bland|dull|amateur(?:ish)?|cheap|generic|bad|terrible|awful|childish|unprofessional)(?: (?:now|these days|already))?[\s.!]*$/i;
/** "No, wait" and "scrap that" take back whatever came just before. */
const TAKES_BACK =
  /^(?:(?:oh|hmm|and|but|so|or|well|sorry|actually)\b[\s,]*)*(?:(?:maybe|perhaps|probably|possibly) not(?=[\s.!]*$)|no,? wait|wait,? no|(?:scrap|scratch|cancel|strike) (?:that|it)|forget (?:that|it)|never ?mind|ignore that|leave that|on second thoughts?|(?:we|i)(?:'ve| have)? changed (?:my|our) minds?)\b/i;
/** "Actually, no" and "sorry, we don't" name nothing, so they are about whatever came just before. */
const NOT_SURE = /^(?:(?:we|i)(?:'m| am|'re| are)? )?(?:not (?:so |really |quite )?sure|unsure|undecided|don't know|do not know|maybe|perhaps|no idea|(?:haven't|have not|not) decided)(?: (?:yet|now|any ?more|really|about (?:it|that|this)))*[\s.!]*$/i;
const JUST_NO = /^(?:(?:we|i|you|they|it)(?:'ll|'d)? )?(?:don't|do not|doesn't|does not|won't|will not|can't|cannot|not|no|nope)(?: (?:really|actually|even|just|need|needs|want|do|have|think so|now|yet|any ?more|it|that|this|them|those|one|any|either))*[\s.!]*$/i;
/** What people write to put something off or leave it open. */
const DOUBT_WORDS = new Set(
  ("a an the and but or so also then though although well only just even it it's its it'd it'll that that's this they they're these those them both all one we i i'm we're you is are am be been was " +
    "would i'd we'd could can can't cannot may might will should not isn't aren't don't do does doesn't won't have has haven't need needed to at for in into on of about until till before after our my if as when " +
    "once unless there there's really very quite too yet now still right no probably possibly perhaps maybe ideally hopefully eventually potentially later soon sure unsure undecided decided deciding " +
    "decide know think thinking thought guess suppose wait come comes add added done do follow change optional urgent essential important least priority necessary required must deal breaker nice good " +
    "bonus extra launch launched first start phase stage version round two 2 second three 3 future day point some someday year next month summer winter spring time budget money cost costs price afford " +
    "allow allows allowing permit permits permitting possible depends depending subject enough left much expensive cheap worth low end down line idea suggestion last latter tbc tbd confirmed fixed final set stone " +
    "firm definite certain flexible negotiable let's see we'll straight away immediately fine moment baad mein badme shayad shyd abhi nahi pata dekhte hain soch rahe agar " +
    "add build include make want ready leave skip hold off park out without live please part agreed agree approved finalised discussed discussing discuss confirm check ask talk tho btw tbh lol haha").split(" "),
);
const onlyDoubt = (text: string, also?: Set<string>) => (plain(text).toLowerCase().match(/[a-z0-9']+/g) ?? []).every((word) => DOUBT_WORDS.has(word) || also?.has(word));
/** For a budget, "could go a bit higher" does the same. */
const BUDGET_DOUBT = new Set("go bit higher lower stretch little more less up roughly".split(" "));
const LEFT_OPEN =
  /\b(?:not (?:(?:that|very|so|really|too|yet) )*(?:important|necessary|needed|required|vital|a (?:must|deal ?breaker)|fixed|final|firm|definite|certain|set|(?:straight|right) away|immediately)|least important|flexible|negotiable|(?:let's|we'll) see|to be (?:decided|confirmed)|still (?:thinking|deciding)|(?:can't|cannot) (?:\w+ )?(?:afford|decide|say yet)|(?:just|only) an? (?:idea|thought|suggestion)|(?:stage|version|round) (?:2|two|3|three)|(?:time|money|budget) (?:permitting|allowing)|when\b.*\b(?:allows?|permits?|afford|possible)|next year|(?:let's|we'll|we can)\b.*\bnext (?:month|season|summer|winter|spring|time))\b/i;
/** "We don't need it at launch", "leave that for now" and "we can do without it". "We don't have one yet" and "we don't want to wait" are something else. */
const NOT_NOW = /\b(?:(?:don't|do not|doesn't|does not|won't|not|no) (?:\w+ )??(?:need|needed|want|add|include|build|do|make|have to|part of|agreed|approved|finalised|confirmed)\b(?!.*\b(?:wait|before)\b)|(?:leave|skip|park|hold) (?:it|that|this|them|those|off)\b|(?<!(?:can't|cannot|won't|not) (?:\w+ )?)(?:do|live|launch) without (?:it|that|one|them)\b)/i;
/** Somebody still has to agree: "Let me check with my partner", "to be discussed". */
const TO_AGREE = /\b(?:(?:let me|(?:i|we)(?:'ll| will)|will|need to|have to|must|should|to) (?:just |first |also )?(?:confirm|check|ask|discuss|decide|agree|think|talk)|to be (?:decided|confirmed|discussed|agreed)|still (?:thinking|deciding|discussing)|(?:isn't|is not|not|aren't) (?:so |really |quite |100% )?(?:sure|convinced|keen))\b/i;
const WHO_AGREES = new Set("let me him her them with who partner husband wife boss team manager director board owner family accountant committee colleague colleagues sister brother mother father friend convinced keen 100 about over".split(" "));
const POLITE = /^(?:(?:and|so) )?(?:that|it|this)(?:'d| would) be (?:good|great|lovely|cool)[\s.!]*$/i;
const OPINION = /\b(?:i|we) (?:think|guess|suppose)\b/i;
/** "Launch TBC" is about the launch, not about whatever came before. */
const ABOUT_ITSELF = /^(?:(?:the|our|my) )?(?:launch|budget|costs?|price|time|start|version|stage)\b(?! (?:permitting|allowing|2|two|3|three)\b)/i;

const REASON_AFTER = new RegExp(`\\s*(?:,|\\bas\\b|\\bbecause\\b|\\bsince\\b)\\s*(?:(?:the|our|all) )?(?:${PEOPLE}|we|i|they|it|it's|that|that's|this|nobody|no one|everyone)\\b.*$|\\s*,\\s*(?:our|my|the|his|her) (?:[\\w'-]+ ){1,2}(?:hates?|dislikes?|said|says?|don't|doesn't|prefers?|thinks?|never|always|finds?)\\b.*$`, "i");
const NOT_CONTENT = /\b(?:payments?|bookings?|orders?|delivery|deliveries|enquir(?:y|ies)|calls?)\b/i;
const UNNAMED = /^(?:them|it|those|these|that|this)\b|^(?:both|all|everything|more|some|one|you|us)$/i;
const BUSINESS_AIM = /^(?:our |the |main )*(?:aim|goal|purpose|objective|target|background)s?\s*(?::|\bis\b)/i;
const SIGNPOST = /^(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|finally|lastly|next|by the way|btw|(?:so )?basically|one more thing|oh and)\s*[,:]\s*(?=\S)|^(?:oh|ooh|ah|um+|hmm+)[\s,]+(?=(?:and|also|plus) )|^(?:ps|p\.s\.?|btw|by the way)[\s,:.-]+(?=\S)/i;
/** "Guests book through Airbnb" and "Guests always order the wrong size" are how things work now. */
const HABIT = new RegExp(`^(?:(?:the|our|most|all) )?(?:${PEOPLE}) (?:book|order|pay|buy|reserve|register|donate)\\b(?!.*\\b(?:online|site|website)\\b)|^(?:(?:the|our|most|all|many|some) )?(?:${PEOPLE}|staff|team) (?:(?:always|often|usually|sometimes|regularly|frequently|mostly|generally|typically|normally|constantly|never|keep) )+(?!(?:need|want|require|should|must|can|will)\\b)|^(?:(?:the|our) )?(?:${PEOPLE}|staff|team) (?!(?:need|want|require|should|must|can|will)\\b).*\\bevery (?:day|morning|evening|night|week|month)\\b|^(?:that|this|it|they|these|those)\\b`, "i");
/** "The website should answer that first" names nothing by itself. */
const POINTS_BACK = new RegExp(`^(?:to )?(?!be\\b)[a-z]+ (?:it|this|that)(?=[\\s.!]*$| (?:first|again|too|as well|instead|now|soon|please|with (?:you|someone))\\b)|^(?:for )?(?:${PEOPLE}|them) to feel\\b`, "i");
const NOTHING_TO_EXCLUDE = /^too \w+$|^(?:anything|much|a lot|loads|too much)(?: (?:too|very|that|super|overly|else|more|extra|special))*(?: (?:fancy|complicated|complex|crazy|flashy|big|major|elaborate|technical|heavy|special))?$|^(?:money|time|idea|clue|problem|worries|rush|hurry|sorry|thanks|thank you|please|need|way|one|doubt)\b|\b(?:it|this|that) again\b|^(?:it|this|that|later|more|less|longer|over|exceptions?)$/i;
const ADDRESSES_YOU = /^(?:please )?(?:(?:have a )?look at|go to|(?:see|check|visit|read|call|ring|email|open|click|find)(?: out| on)? (?:(?:us|me|our|my|the|your)\b|\S*\w\.[a-z]{2,}))/i;
const NOT_ON_SITE = /^not (?:(?:on|through|via) (?:the |our )?(?:web ?)?site|online)[\s.!]*$/i;
const UP_BEFORE_THAT = /\b(?:up|live|ready|online|done|finished|launched|completed?|running)\b.*?\b(before|by) (?:that|then)\b/i;
const NOT_A_LIST = /\b(?:sends?|made|makes?|takes?|took|gives?|gave|call|ring|works?|worked|runs?|sells?|sold|got|gets?|said|says|comes?|came|used|likes?|loves?|went|goes|happens?|costs?|closed|opened|opens|closes|started|built|broke|broken|agreed|discussed|decided|handles?|deals?|collects?|uses|manages?|prefers?|knows?|means|thinks?|keeps?|asks?|asking|approves?|stays? with)\b/i;
const SPEAKS = /\b(?:said|says|saying|wrote|writes|asked|asks|told|tells|suggested|suggests|commented|emailed|replied|messaged|mentioned|quoted|complained)\b[^."\n]*$/i;
const OWN = /^(?:(?:and|also|but|so) )*(?:we|i)(?:'ve| have)?(?: already| also| now)*(?: have| got| own)(?: already| got)*\s+(.+)$/i;
/** "We have £500 for a site with a menu" is about money, not material. */
const HOLDS_MONEY = new RegExp(`^(?:(?:only|just|about|around|roughly|up to) )*(?:${MONEY})|\\bbudget\\b`, "i");
const LACK = /\b(?:don't|do not|haven't|have not) (?:have|got|got any|have any)\s+(.+)$/i;

const COURTESY =
  /^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening|day)|thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm) (?:regards|wishes)|best|sincerely|looking forward|hope you|hope this|let me know|talk soon|speak soon|sent from|have a (?:good|great|nice)|ok|okay|bye|take care|subject|re|fwd)\b(?!\s+(?:can|could) (?:you|u)\b)/i;
const QUESTION_FOR_YOU =
  /\b(?:how much|how long|how soon can you|what (?:would|will) (?:it|this|that|you) (?:cost|charge)|what do you charge|your (?:rates?|price|fees?|availability)|are you (?:free|available)|do you (?:have time|think|offer|also)|(?:can|could) (?:we|you) (?:talk|meet|call|chat|send (?:me |us )?a (?:quote|price)|give (?:me |us )?a (?:quote|price)|quote)|when can you|when could you)\b/i;
const OTHER_VOICE = /\b(?:friend|nephew|niece|cousin|brother|sister|partner|(?:another|other|previous|last) (?:developer|designer|agency|freelancer|guy|company)|agency|someone)\b[^.]*\b(?:said|says|wants|suggest\w*|propos\w*|quoted|thinks?|recommend\w*|offered)\b/i;

const NEVER_SPLIT = /\b(front and centre|front and center|terms and conditions|before and after|click and collect|food and drink|black and white|q and a|pick and mix|privacy and cookies|name and address|date and time)\b/gi;
const LANGUAGE = "(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|urdu|arabic|french|spanish|german|italian|portuguese|dutch|polish|welsh|irish|chinese|mandarin|japanese|korean|russian|turkish|greek)";
const ONE_LANGUAGE = new RegExp(`^(?:(?:and|but|so|also|please|${CORRECTS})[\\s,:.!-]+)*(?:(?:make|keep|do) (?:it|this|the (?:site|website)) )?(?:(?:only|just) (?:in )?${LANGUAGE}|(?:in )?${LANGUAGE} (?:only|alone))(?: (?:please|for now|instead|is (?:fine|enough|ok(?:ay)?)))*[\\s.!]*$`, "i");
const LANGUAGES = new RegExp(`\\b${LANGUAGE}(?:(?:, (?:and )?| and | & )${LANGUAGE})+\\b`, "gi");
const JOINER = /\S\s+(?:with|for|showing|about|where|that|to|like|of|so|which|between|from|by|without|per|in|on)\b/i;
const OPENS_WITH_DOUBT = /^(?:(?:and|also|but|or) )*(?:(?:we|i)(?:'re| are|'m| am) (?:also )?(?:considering|thinking (?:of|about)|toying with)|maybe|perhaps|possibly|probably|potentially|could|can|should|might|would)\b/i;
/** Words that only led up to a date: ", live by", "- ready before", ", and by". */
const LED_TO_DATE = /(?:(?:^|[\s,;]+|\s[–—-]+\s*)(?:and|but|(?<=(?:,|\band)\s*)(?:must|should|needs? to|has to|have to|will)|everything|all(?: of (?:it|this|that))?|to (?:be|go)|be|going|live|ready|launch(?:ing|ed)?|done|finished|completed?|delivered|(?<!\b(?:sign|pop|follow|back|pick|top) )up(?: and running)?|(?<=,\s*)online))*[\s,;–—-]*$/i;
/** "That's all" and "nothing else" close a list. They aren't part of it. */
const LIST_ENDS = /[\s,;–—-]+(?:and )?(?:that(?:['’]?s| is) (?:all|it|everything|about it)|nothing (?:else|more)|no more than that)(?: (?:for now|really|thanks|thank you|please))*[\s.!]*$/i;
const LATER = /\b(?:later|future|eventually|some ?day|one day|phase|after (?:the )?launch|post[- ]launch|down the line|at some point)\b/i;

function tidy(text: string): string {
  return text
    .trim()
    .replace(/^(?:(?:and|also|plus|just|only|then|so|please|even|a|an|the|some|our|my|your|any|new|have|has|be) )+/i, "")
    // Each run of spaces and commas is read once, from its start, so a message full of them stays quick.
    .replace(/(?<![\s,;:])[\s,;:]*(?![\s,;:])(?:\b(?:please|pls|plz|too|as well|also|though|instead|thanks|thank you|thx|if possible|etc|and so on|yet|(?:on|for|to|in) (?:the|our|my) (?:new )?(?:web ?site|site))\b)?[\s.,;:!?()]*$/i, "")
    .replace(/(?<![\s.,;:!?])[\s.,;:!?]+$/, "")
    .replace(/^["'(\s]+/, "")
    .trim()
    .replace(/^([^()]*\([^()]+)$/, "$1)");
}

const BETWEEN_ITEMS = /\s*(?:(?<!\d),|,(?!\d)|;)\s*(?:and |nd |or |plus )?|\s+(?:and|nd|&|plus|\+|n|as well as)\s+/gi;

function listItems(object: string): string[] {
  const held = object.replace(NEVER_SPLIT, (phrase) => phrase.replace(/ /g, "\u0001")).replace(LANGUAGES, (phrase) => phrase.replace(/ /g, "\u0001").replace(/,/g, "\u0002"));
  const items: string[] = [];
  let from = 0;
  let between = "";
  for (const match of [...held.matchAll(BETWEEN_ITEMS), null]) {
    const part = held.slice(from, match?.index);
    if (part.trim()) {
      const last = items[items.length - 1];
      // "a menu with photos and prices" is one thing. "a menu with photos and a map" is two.
      if (last && JOINER.test(last) && !/^(?:an?|the|our|some|also|\d+)\s/i.test(part.trim())) items[items.length - 1] = `${last}${between}${part}`;
      else items.push(part);
    }
    if (match) {
      between = match[0];
      from = match.index + match[0].length;
    }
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
const STYLE_FILLER = /\b(?:look(?:s|ing)?|feel(?:s|ing)?|design|style|vibe|layout|theme|aesthetic|be|is|and|very|really|a|an|the|to|but|quite|kind of|super|website|site|something|it|have|has|with|on|in|mobile)\b/gi;

function styleOnly(text: string): boolean {
  if (!vagueWords(text).length) return false;
  return !/[a-z0-9]/i.test(text.replace(VAGUE, " ").replace(STYLE_FILLER, " "));
}

const PART = new RegExp(`^(?:[\\w'’-]+ ){0,2}${FEATURE.source}$`, "i");
const PART_ALONE = new RegExp(`^(?:[\\w'’-]+ ){0,2}pages?$|^${FEATURE.source}$`, "i");
/** Whether every item names part of a website, as in "home page, menu and online shop". "The Rose team" or "my shop" may just say whose site it is. */
function partsOnly(text: string, afterDash = false): boolean {
  const items = listItems(text);
  if (NOT_A_LIST.test(text) || !items.length) return false;
  // In "a site for our studio - classes, gallery, contact", "classes" is a page. After a comma it may only describe the studio.
  const page = (name: string) => afterDash && /^\S+$/.test(name) && PAGE_NOUN.test(name);
  return items.some((item) => PART.test(tidy(item))) && items.every((item) => {
    const name = tidy(item);
    return !/^my\b/i.test(item.trim()) && !/^(?!online |web )(?:\S+ )+(?:shop|store|team)$/i.test(name) && ((items.length > 1 ? PART : PART_ALONE).test(name) || page(name));
  });
}

/** Words that only tie a list to the budget or date beside it: "£500 max, so a blog" and "£500 for this: a blog". */
const TIES = /^[\s,;:()-]*(?:(?:budget|deadline|max(?:imum)?|tops|total|in total|altogether|all in|to spend|please|and|so|also|plus|that's|for (?:this|it|everything))\b[\s,;:()-]*)*/i;
const LED_TO_SUM = /(?<![\s,;:(-])[\s,;:(-]*(?:\b(?:and|all|with|within|on|under|for|in|at|of|to|up|is|our|my|the|an?|total|around|about|roughly|max(?:imum)?|budget|cost|price)\b[\s,;:(-]*)*$/i;
const LIST_LEAD = /^(?:(with)|(for|on|towards)|(?:(?:which|that|it) )?(?:(?:should|must|has to|needs to|will) )?(?:includ(?:es?|ing)|covers?|covering|have|has)|to (?:cover|include|get|build|have|make))\s+/i;
/** These may only describe the business, as in "£500 for the shop". */
const BUSINESS = /^(?:[\w'-]+ ){0,3}(?:events?|team|shop|store|orders?|delivery|contact|news|home|services|rates)$/i;
/** "We launch on 5 May with a new menu" may be about the kitchen. */
const LAUNCHED_WITH = /^(?:[\w'-]+ ){0,3}(?:menu|logo|banner|videos?)$/i;
const CUT = "\u0003";
/** "Budget 15k need by 10 jan" gives the launch date. "We can pay £500 by 5 May" doesn't. */
const NEEDED_BY = /^\s*(?:(?:we|i) )?(?:need|want|live|launch|ready|done|finish|deadline|due)/i;

const sidesOf = (cut: string) => cut.split(CUT).map((side, index, all) => (index < all.length - 1 ? side.replace(LED_TO_DATE, "").replace(LED_TO_SUM, "") : side));

/** What is asked for beside a budget or a date, as in "£500 for a site with a blog" and "live by 15 March with a map". */
function partsBeside(side: string): string | null {
  const said = side.replace(TIES, "").replace(/(?<![\s.!?)])[\s.!?)]+$/, "").replace(/(?<!\s)\s+(?:(?:is|are|all|both) )*included$/i, "");
  const must = SITE_MUST.exec(said);
  const lead = must ? null : LIST_LEAD.exec(said);
  const object = said.slice((must ?? lead)?.[0].length ?? 0);
  if (!/[a-z]{2}/i.test(object) || isNegative(object)) return null;
  if (/^(?:[\w'-]+ ){0,5}?(?:web ?site|site|web ?page)\b/i.test(object)) {
    const { titles, style, counted } = itemsFrom(object);
    return titles.length || style.length || counted ? object : null;
  }
  const items = listItems(object).map((item) => ({ item: item.trim(), name: tidy(item) }));
  if (NOT_A_LIST.test(object) || !items.length || !items.every(({ item, name }) => PART.test(name) && !/^(?:my|our|your|his|her|their)\b/i.test(item))) return null;
  const sure = items.some(({ name }) => !BUSINESS.test(name) && !(lead?.[1] && LAUNCHED_WITH.test(name)));
  if (lead?.[1]) return sure ? object : null;
  if (lead?.[2]) return sure && (items.length > 1 || /^an? /i.test(object)) ? object : null;
  return must || lead || items.length > 1 || (sure && PART_ALONE.test(items[0].name)) ? object : null;
}

interface Figures {
  sum?: string;
  date?: string;
  /** Said to be the budget or the date, not only written next to the list. */
  sure: boolean;
  rest: string;
}

/** Sums and dates written as part of a list: "£500, 15 March, blog and gallery" and "£500 for a site with a blog". */
function figuresInList(text: string): Figures | null {
  const said = plain(text);
  const priced = new RegExp(`^((?:(?:about|around|roughly|up to|under|max(?:imum)?|only|just) )*(?:${MONEY}))(?= (?:for|to (?:get|build|cover))\\b)(.+)$`, "i").exec(said);
  const list = priced && partsBeside(priced[2]);
  if (list && (WEBSITE.test(list) || listItems(list).length > 1)) return { sum: priced[1], sure: true, rest: list };
  const total = new RegExp(`^(.+?),? for ((?:(?:about|around|roughly|up to|under|max(?:imum)?) )*(?:${MONEY})(?: (?:max(?:imum)?|tops))?)(?: (?:in total|total|altogether|all in|please|pls))*[\\s.!]*$`, "i").exec(said);
  if (total && !SOLD_BY_THEM.test(said) && listItems(total[1]).length > 1 && partsOnly(total[1])) return { sum: total[2], sure: true, rest: total[1] };

  const items = listItems(said);
  const sums = items.filter((item) => onlySum(item) && new RegExp(MONEY, "i").test(item));
  const dates = items.filter((item) => !sums.includes(item) && onlyDate(item) && new RegExp(`\\d|\\b(?:${MONTHS})\\b`, "i").test(item));
  const rest = items.filter((item) => !sums.includes(item) && !dates.includes(item)).join(", ");
  if (sums.length + dates.length === 0 || sums.length > 1 || dates.length > 1 || (sums.length && (SOLD_BY_THEM.test(said) || PRICE_FOR_OTHERS.test(said)))) return null;
  if (!rest || !(partsOnly(rest) || [REQUEST, ASK_YOU, IMPERATIVE].some((pattern) => pattern.test(rest)))) return null;
  return { sum: sums[0], date: dates[0], sure: Boolean(sums[0] && (budgetIn(sums[0]) || /\b(?:total|limit)\b/i.test(sums[0]))), rest };
}

/** A part of the site or some material, unless it is somebody's own: "a blog", but not "our shop" or "the new menu". */
const NAMED_PART = new RegExp(`(?<!\\b(?:our|my|the|your|their|his|her|its|this|that|these|those|each|every|per)\\s(?:[\\w'-]+\\s){0,2})(?:${FEATURE.source}|${MATERIAL.source})`, "gi");

/** "5 May", "June 12th" and "in March". */
const DATE_SAID = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTHS})|(?:${MONTHS})\\.? \\d{1,2}(?:st|nd|rd|th)?|(?<=\\b(?:in|by|before|until|from|for the) )(?:${MONTHS}))\\b`, "i");

/** "Under £200" becomes "under £200" after "Budget: ". "Rs. 200" stays. */
const lowerStart = (words: string) => (/^[A-Z][a-z]+ \S/.test(words) && !/^Rs\b/.test(words) ? lowerFirst(words) : words);

const moodWords = (text: string) => tidy(text).split(/\s*(?:(?<!\d),|,(?!\d))\s*(?:and |but )?|\s+(?:and|but)\s+/i).filter(Boolean);

/** "Clean with lots of white space" is still only about the look. */
const ABOUT_LOOKS = /^(?:an?|the|our|some|lots of|plenty of|big|large|bold|soft|warm|dark|light|bright|\s)*(?:[\w-]+ )?(?:backgrounds?|white ?space|space|colou?rs?(?: scheme)?|tones?|palette|fonts?|typography|typeface|touch(?:es)?|accents?|theme|feel|vibe|look|style|lines|layout|shapes?|illustrations?|imagery|images?|photos?|pictures?|animations?|text)[\s.!]*$/i;
function lookThen(text: string): RegExpExecArray | null {
  const match = LOOK_THEN.exec(text);
  return match && styleOnly(match[1]) && !WEBSITE.test(match[1]) && !ABOUT_LOOKS.test(match[2]) ? match : null;
}

function itemsFrom(rawObject: string): Items {
  const who = /^((?:(?:all|our|the) )?(?:customers?|visitors?|people|users?|members?|guests?|staff|parents?|students?|patients?|clients?|them)) to (?:be able to )?(.+)$/i.exec(rawObject.trim());
  if (who) return { titles: [`${/^them$/i.test(who[1]) ? "They" : upperFirst(tidy(who[1]))} can ${tidy(who[2])}`], style: [] };
  let object = rawObject.trim().replace(/^[\s,;:-]+/, "").replace(LIST_ENDS, "").replace(/^(?:me|us) /i, "").replace(/^with (?=\S)/i, "").replace(/^to (?:have|get|see|add|include|build|create|make|be able to|put(?: in)?) /i, "").replace(/^to /i, "").replace(/^(?:it|this|the (?:site|website)) to /i, "").replace(/^you to (?:build|make|create|add) /i, "").replace(/^(?:includ(?:es?|ing)|contain(?:s|ing)?|featur(?:es?|ing))\s*:?\s+(?=\S)/i, "");
  if (/^(?:nothing|no) (?:else|more)\b/i.test(object)) return { titles: [], style: [] };
  if (EACH_ONE.test(object)) return { titles: [upperFirst(tidy(object))], style: [] };
  if (/^mobile[- ]friendly$/i.test(object)) return { titles: ["Mobile-friendly layout"], style: [] };
  if (styleOnly(object)) return { titles: [], style: vagueWords(object) };
  const then = lookThen(object);
  if (then) {
    const inner = itemsFrom(then[2]);
    return { ...inner, style: [...vagueWords(then[1]), ...inner.style] };
  }
  const styled = LOOK_THEN.exec(object);
  if (styled && styleOnly(styled[1]) && ABOUT_LOOKS.test(styled[2])) return { titles: [], style: vagueWords(styled[1]) };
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
    const titles = /\be[-‑ ]?commerce\b/i.test(kind) ? ["E-commerce website"] : sized ? [`${upperFirst(sized[1])}-page website`] : FEATURE.test(kind) ? [upperFirst(tidy(kind))] : [];
    const count = sized ? Number(tokens(sized[1])[0]) : NaN;
    const counted = sized && count > 1 ? { words: sized[1], count, named: 0 } : undefined;
    // "for our cafe" says whose site it is. "for my bakery and cafe" is still one business.
    const owner = /^\s*for\s+(?:(?!\b(?:with|and|including|that|which|where)\b)[^,:])+?(?=\s*(?:[,:]|\b(?:with|including|that|which|where|having|featuring|comprising|consisting|and an?)\b)|\s+[–—-]\s)/i.exec(site[2]);
    const tail = owner ? site[2].slice(owner[0].length) : site[2];
    const has = /^\s*[,:-]?\s*(?:with|including|that (?:has|includes|shows)|which (?:has|includes)|having|featuring|containing|comprising|consisting of|made up of|to include|and)\s+(.+)$/i.exec(tail);
    // "a site for my cafe, home page and menu page": the parts can also follow a comma or a dash.
    const loose = /^\s*[,–—-]\s*(?:(?:mainly|mostly|basically|just|only) )?(.+)$/i.exec(tail);
    if (loose && !has && styleOnly(loose[1])) return { titles, style: [...style, ...vagueWords(loose[1])], counted };
    const listed = /^\s*:\s*(.+)$/.exec(tail) ?? (loose && partsOnly(loose[1], !/^\s*,/.test(tail)) ? loose : null);
    const spoken = /^\s*in\s+(.+)$/i.exec(tail);
    if (spoken && /\b(?:bilingual|multilingual)\b/i.test(site[1]) && new RegExp(LANGUAGE, "i").test(spoken[1]))
      return { titles: ["Website in " + tidy(spoken[1])], style, counted };
    if (spoken && new RegExp(LANGUAGE, "i").test(spoken[1])) return { titles: [...titles, `In ${tidy(spoken[1])}`], style, counted };
    const does = /^\s*(?:where|so that|so|that lets?|to|that)\s+(.+)$/i.exec(tail);
    if (has || listed) {
      const inner = itemsFrom((has ?? listed)![1]);
      const named = listed && counted ? { ...counted, named: inner.titles.length } : counted;
      return { titles: [...titles, ...inner.titles], style: [...style, ...inner.style], doubtful: inner.doubtful, counted: inner.counted ?? named };
    }
    if (does && (lookThen(does[1]) || styleOnly(does[1]))) {
      const inner = itemsFrom(does[1]);
      return { ...inner, titles: [...titles, ...inner.titles], style: [...style, ...inner.style], counted: inner.counted ?? counted };
    }
    if (does) return { titles: [...titles, upperFirst(tidy(does[1]))], style, counted };
    return { titles, style, counted, websiteOnly: !titles.length };
  }

  // "3 pages (home, menu, contact)" names pages. "a menu page (with prices)" describes one.
  const inBrackets = /^(?:(?:(?:about |only |just )?([a-z]+|\d+) )?(?:\w+ )?pages|(?:(one|1) )?page)(?:\s*[:(-]+|,?(?= (?:including|such as|like|namely)\b))\s*(?:(?:for|including|incl\.?|such as|like|namely|i\.?e\.?|eg|e\.g\.?)[\s:,]+)?((?!(?:with|without|where|that|which|so|not|no|showing|to|on|in|by|from|please|maybe|if)\b)[^)]+)\)?.*$/i.exec(object);
  const called = inBrackets ? null : /^(?:([a-z]+|\d+) )?(?:\w+ )?pages (?:for|called|named) (.+)$/i.exec(object);
  const pages = inBrackets?.[3] ?? called?.[2];
  if (pages) {
    const titled = (name: string) => upperFirst(/\b(?:pages?|forms?|buttons?|maps?|chat|feed|links?|log ?in|calendar|newsletter)\b/i.test(name) ? tidy(name) : `${tidy(name)} page`);
    const names = listItems(pages).filter((name) => tidy(name));
    const words = inBrackets?.[1] ?? inBrackets?.[2] ?? called?.[1];
    const count = words ? Number(tokens(words)[0]) : NaN;
    return {
      titles: names.map(titled),
      style: [],
      doubtful: names.filter((name) => name.includes("?")).map(titled),
      counted: count > 0 ? { words: words!, count, named: names.length } : undefined,
    };
  }
  const bare = /^(?:only |just )?([a-z]+|\d+) (?:\w+ )?pages$/i.exec(tidy(object));
  if (bare && Number(tokens(bare[1])[0]) > 0) {
    return { titles: [upperFirst(tidy(object))], style: [], counted: { words: bare[1], count: Number(tokens(bare[1])[0]), named: 0 } };
  }

  const allPages = /,|\b(?:and|nd)\b/i.test(object) && /\bpages$/i.test(tidy(object));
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
    if (!title || !/[a-z]{2}/i.test(title) || /^(?:one|two|three|four|five|six|both|another|more|others?)$/i.test(title)) continue;
    if (parts.length > 1 && /^[a-z]+ pages$/i.test(title)) {
      titles.push(upperFirst(title.slice(0, -1)));
      if (part.includes("?")) doubtful.push(titles[titles.length - 1]);
      continue;
    }
    const pageLike = allPages || (PAGE_NOUN.test(title) && !JOINER.test(title) && !KEEPS_VERB.test(title) && !EDITS.test(title) && !/\bcan\b/i.test(title));
    titles.push(upperFirst(pageLike && !/\bpages?\b/i.test(title) ? `${title} page` : title));
    if (part.includes("?")) doubtful.push(titles[titles.length - 1]);
  }
  return { titles, style, doubtful };
}

const HEDGE_LEAD =
  /^(?:(?:and|but|also|so|then|we|i|you|u|they|it|there|that|this|might|may|maybe|perhaps|possibly|probably|potentially|eventually|ideally|hopefully|later|could|would|will|can|should|shall|do|does|be|is|are|am|was|were|'d|'ll|'re|'m|'s|'t|'ve|not|don't|sure|unsure|know|no|idea|undecided|if|whether|about|thinking|think|guess|of|considering|wondering|hoping|open|toying|with|need|needed|want|like|love|add|adding|have|having|take|taking|include|including|offer|offering|get|getting|use|using|accept|accepting|to|for|a|an|the|some|our|my|any|on|at|point|in|future|possible|nice|good|great|what|how|either|just|even|really|you|please|bonus|optional|optionally|phase|2|two|we'd|i'd|we'll|we're|i'm|it'd|it's|say|says|said|suggested|suggests|recommended|told|me|us|down|line|day|one|someday)\b[\s,:]*)+/i;
const HEDGE_TAIL =
  /[\s,]*\b(?:(?:not sure|unsure|undecided|don't know|do not know|still deciding|no idea)(?: yet| right now| for now)?|later on|later|in (?:the )?future|at some point|some ?day|one day|eventually|down the line|if possible|if you can|(?:maybe|perhaps|possibly)(?: (?:in|by|around|next|this) [\w ]+)?|(?:would be|also) (?:nice|good|great|lovely|cool)(?: to [\w ]+)?|(?:might|may|could) (?:come|be added|follow|be nice|happen|work)(?: in)?|can wait(?: (?:until|till|for|a) [\w ]+)?|after (?:the )?launch|in phase (?:2|two)|is optional|optional|too|as well|though|etc|if (?:it|that|this)(?:'s| is| isn't| is not) (?:not )?(?:too )?(?:easy|simple|quick|cheap|possible|doable|feasible|hard|difficult|expensive|much(?: (?:work|trouble))?)(?: (?:enough|to do|for you))?)\b[\s.,!?]*$|[\s,]*\b(?:but |and )(?:(?:it|that|this|they)(?:'s| is| are)?|not (?:(?:at|for|before) (?:launch|now|the start|the moment)|now|yet|right now|just yet|today|this time))[\s.,!?]*$/i;

/** What a tentative clause is about, with the doubt taken off. */
function subjectOf(text: string): string {
  let core = text.trim().replace(/^(?:(?:things|points|still) )?(?:to (?:be )?)?(?:confirm(?:ed)?|decided?|discuss(?:ed)?|open(?: questions?)?|ideas?|wish ?list|tb[cd])\s*:\s*/i, "").replace(/(?:\s+(?:tho|though|lol|haha|btw))*[\s.!?]+$|(?:\s+(?:tho|though|lol|haha|btw))+$/i, "").replace(/^.*\b(?:said|says|told(?: us| me| them)?|suggest\w*|propos\w*|thinks?|recommend\w*)\s+(?:that )?/i, "");
  core = core.replace(/^.*\bdecided\b(?: yet)?(?: (?:whether|if|on|about))*(?: (?:to|we (?:need|want|should)) )?/i, "").replace(/^(?:(?:maybe|perhaps|and|also|but) )*(?:could|can|should|might|would) (?:the |our |my )?(?:(?:web ?)?site|page|app) (?:also )?(?:be|have|work|include|support|show) /i, "");
  core = core.replace(/^(?:customers?|visitors?|people|users?|patients?|members?|guests?|staff) (?:should|must|could|might|can|to) (?:be able to )?/i, "");
  for (let i = 0; i < 3; i++) core = core.replace(HEDGE_TAIL, "").replace(/(?<![\s,])[\s,]+(?:(?:also|too|as well)[\s,]+)?(?:but|though|although)[\s,]*$/i, "");
  const lead = HEDGE_LEAD.exec(core);
  if (lead && lead[0].length < core.length) core = core.slice(lead[0].length);
  core = core.replace(/^((?:the |our |my )?(?:\w+ ){1,2})be (?=in\b|on\b|available\b)/i, "$1");
  // "if budget allows, add a blog": the thing is after the condition.
  const condition = /^[^,]*\b(?:allows?|permits?|possible|time|works? out)\b,?\s*(?:then |please )?(?:add |include |have |we'd like |we could (?:add|have) )?(.+)$/i.exec(core);
  if (condition) core = condition[1];
  // "an app but that's probably next year", "an Instagram feed would be cute but not essential"
  core = core.replace(/(?<=\S)[\s,]+(?:but (?:that|it)(?:'s| is| can| could| may| might)\b.*|(?:would|might|could) be (?:cute|nice|good|great|cool|lovely|fun|handy|useful|helpful)\b.*)$/i, "");
  // "The events page is less important, it can come later", "the sticker isn't urgent, do it after the others"
  core = core.replace(/(?<=\S)[\s,]+(?:is|are|isn't|aren't) (?:(?:not|less|so|that|very|as|really|terribly) )*(?:urgent|essential|important|a priority)\b.*$/i, "");
  // "a booking calendar but let's leave that for now", "merch shop maybe not now"
  core = core.replace(/(?<=\S)[\s,]+but (?:let's|we can|we'll|i'll|maybe|perhaps)\b.*\b(?:leave|wait|skip|park|hold|forget|drop|not)\b.*$|(?<=[^\s,-])[\s,-]+(?:maybe|perhaps|possibly|probably) not(?: (?:now|yet|right now|at first|for now|at launch|needed))?$/i, "");
  // "a sign-up form, if that is easy to do": the condition is not a second thing.
  core = core.replace(/(?<=\S),\s*(?:if|when|once|as long as|provided)\b[^,]*$/i, "");
  // A dash that led to the doubt goes with it: "a fresh logo - maybe not now".
  return tidy(core).replace(/\s+-+$/, "");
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
  return known?.[1] ?? `You mentioned “${subject}”. Should that be part of the launch, come later or be left out?`;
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
    /^(.+?) (?:is|are|will be|must be|should be|to be) (?:explicitly )?(?:excluded|out of scope)(?: from (?:this |the )?(?:project|scope|quote|contract))?[.!]*$/i.exec(text) ??
    /^(.+?) (?:should|must|can) ?(?:not|n't) be (?:on|in|part of|included|added|shown|possible|available|there)\b/i.exec(text) ??
    /^(.+?) (?:is not|isn't|are not|aren't|not) (?:needed|required|necessary|wanted|included|allowed|permitted)\b/i.exec(text) ??
    /\b(?:don't|do not) (?:need|want) (to .+)$/i.exec(text);
  // "We don't want it to be slow" stays whole.
  if (named && /^(?:it|this|that|them|people|customers|visitors) (?:to|being)\b/i.test(named[1])) return verbatim;
  if (named) {
    // "no cart, people pay on delivery" rules out the cart. The rest explains why.
    return named[1]
      .replace(REASON_AFTER, "")
      .split(/\s*(?:(?<!\d),|,(?!\d))\s*(?:and |or |nor )?|\s+(?:or|nor|and)\s+/i)
      .map((part) => upperFirst(tidy(part.replace(/\s+(?:just )?yet[\s.!]*$/i, " for now").replace(/^to (?:have |include |add )?/i, "")).replace(/\s*\b(?:is |are )?(?:needed|required|necessary)\b/i, "")))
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

  constructor(private message: string, private exact: (span: Span) => string) {
    const text = plain(message);
    for (const quote of text.matchAll(/"[^"\n]+"|(?<!\w)'[^\n]+?'(?!\w)/g)) {
      const line = text.slice(text.lastIndexOf("\n", quote.index) + 1, quote.index);
      if (SPEAKS.test(line)) this.reported.push({ start: quote.index, end: quote.index + quote[0].length });
    }
  }

  read(clause: ReadClause) {
    const said = withApostrophes(plain(slice(this.message, clause))).trim().replace(SIGNPOST, "").replace(/^please,\s+/i, "please ").replace(LAST_APOLOGY, "").replace(/\b(pages|features|sections) (?:please|pls)(?=\s*:)/i, "$1");
    const labelled = LABELLED.exec(said);
    const text = labelled?.[2] ?? said;
    const headingText = labelled?.[1] ?? (clause.heading ? withApostrophes(plain(slice(this.message, clause.heading))) : "");
    const evidence: Span[] = clause.heading ? [clause.heading, clause] : [clause];
    const count = this.drafts.length;
    const before = count + this.styles.evidence.length;
    const secondHand = this.reported.some((span) => clause.start < span.end && clause.end > span.start);
    const reason = secondHand ? "unread" : this.sort(text, headingText, evidence, clause);
    const used = this.drafts.some((draft) => draft.evidence.some((span) => span.start === clause.start && span.end === clause.end));
    if (!used && this.drafts.length + this.styles.evidence.length === before) this.unused[clause.id] = reason ?? "unread";
    else if (this.leavesOut(text, this.drafts.slice(count))) this.unused[clause.id] = "partly";
  }

  /** Whether a sentence has a sum, a date or, beside one of those, a part of the site that is on none of its cards. */
  private leavesOut(text: string, made: Draft[]): boolean {
    if (!made.length) return false;
    const shown = made.map((draft) => draft.title).join(" ");
    const has = (topic: Draft["topic"]) => made.some((draft) => draft.topic === topic);
    const missed = (pattern: RegExp) => {
      const said = pattern.exec(plain(text))?.[0].trim().toLowerCase();
      return said !== undefined && !shown.toLowerCase().includes(said);
    };
    if ((!has("budget") && missed(new RegExp(MONEY, "i"))) || (!has("deadline") && missed(DATE_SAID))) return true;
    if (!has("budget") && !has("deadline")) return false;
    const known = contentTokens(shown);
    return [...text.matchAll(NAMED_PART)].some((match) => {
      const words = contentTokens(match[0]);
      return words.length > 0 && !words.some((word) => known.includes(word));
    });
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

  private reopen(draft: Draft, evidence: Span[], hedge: string, said = hedge) {
    Object.assign(draft, {
      home: "ask", reading: "unclear", deliverable: false, rank: RANK.conflict, hedge, evidence: [...draft.evidence, ...evidence],
      question: `You asked for “${lowerFirst(draft.title)}”, then wrote “${said}”. Should it be part of the launch?`,
    } satisfies Partial<Draft>);
  }

  /** Whether nothing else was said between two places, apart from "[9:14 pm] Priya:". */
  private follows(from: Span, clause: Span): boolean {
    const between = this.message.slice(from.end, clause.start).split("\n").map(withoutSender).join("\n");
    return !/[\p{L}\p{N}]|\n\s*\n/u.test(between.replace(/\b(?:and|but|or|so|though)\b/gi, ""));
  }

  /** The words that leave something open, when a sentence has nothing else in it: "It can wait.", "If budget allows." */
  private doubtOnly(text: string, hedge: string | null): string | null {
    const agreeing = TO_AGREE.test(text);
    const doubt = hedge ?? (NOT_NOW.test(text) ? /\b(?:don't|do not|doesn't|does not|won't|not|no|leave|skip|park|hold|without)\b/i : agreeing ? TO_AGREE : LEFT_OPEN).exec(text)?.[0] ?? null;
    if (!doubt || POLITE.test(text) || ABOUT_ITSELF.test(text) || (deadlineIn(text) && !/\bnot\b/i.test(text))) return null;
    if (!onlyDoubt(text, agreeing ? WHO_AGREES : this.drafts[this.drafts.length - 1]?.topic === "budget" ? BUDGET_DOUBT : undefined)) return null;
    // "I think that's enough" isn't a doubt. "I think it can wait" is.
    const opinion = text.replace(OPINION, " ");
    if (opinion !== text && /[a-z]{3}/i.test(opinion) && !isNegative(opinion) && !hedgeIn(opinion) && !LEFT_OPEN.test(opinion)) return null;
    // "Depends on the budget" casts doubt. "No budget yet" is about the budget.
    if (budgetIn(text) && !/^(?:(?:it|that|this|but|and|only|all|really) )*(?:depend\w*|if|when|once|unless|subject|budget (?:permitting|allowing)|(?:we|i) (?:can't|cannot) (?:\w+ )?afford (?:it|that|this|them|one))\b/i.test(text)) return null;
    // "Is it possible?" asks us. "Hopefully next month" is a date to aim for.
    if (/^(?:is|are|would|will|can|could|do|does)\b.*\?/i.test(text) && !/\b(?:later|wait)\b/i.test(text)) return null;
    if (/\b(?:hopefully|ideally)\b/i.test(text) && anyDateIn(text)) return null;
    // "We could do that" is an offer. "We might not need it" is a doubt.
    if (/^(?:and |but |so )?(?:we|i|you) (?:could|may|might)\b/i.test(text) && !/\b(?:not|later|wait|future|after|until|till|if|only|phase|next)\b/i.test(text)) return null;
    return doubt;
  }

  /** Reopens what the sentence just before asked for. A no stays a no when "not yet" follows. */
  private putOff(text: string, doubt: string, evidence: Span[], clause: ReadClause): boolean {
    const from = this.drafts[this.drafts.length - 1]?.evidence.at(-1);
    if (!from || !this.follows(from, clause)) return false;
    const group = this.drafts.filter(({ home, evidence: spans }) => home !== "ask" && spans.at(-1) === from && !(home === "excluded" && isNegative(text)) && !(home === "provides" && /\b(?:later|soon)\b/i.test(text)));
    for (const draft of /\b(?:last|latter)\b/i.test(text) ? group.slice(-1) : group) {
      if (draft.home === "confirmed" && draft.topic === "feature") this.reopen(draft, evidence, doubt, this.exact(clause).replace(/[\s.,;:!?]+$/, ""));
      else this.doubt(draft, evidence, undefined, "Left open straight after");
    }
    return group.length > 0;
  }

  /** Reopens what the sentence before asked for or ruled out. */
  private takeBack(evidence: Span[], clause: ReadClause, plainly = false): boolean {
    const last = this.drafts[this.drafts.length - 1];
    if (!last || last.home === "ask") return false;
    // "On second thought, no blog" says itself what changed.
    const rest = /[.!?]\s*$/.test(slice(this.message, clause)) ? "" : (/^[^.!?\n]*/.exec(this.message.slice(clause.end))?.[0] ?? "");
    // "On second thought, people can just call us" names nothing new, so it is about what came before.
    if (!plainly && /[a-z]/i.test(rest) && (isNegative(rest) || FEATURE.test(rest) || REQUEST.test(rest))) return false;
    const from = last.evidence[last.evidence.length - 1];
    if (/\n\s*\n/.test(this.message.slice(from.end, clause.start))) return false;
    for (const draft of this.drafts) if (draft.home !== "ask" && draft.evidence.at(-1) === from) this.doubt(draft, evidence);
    this.counted = this.counted.filter((entry) => !entry.evidence.includes(from));
    return true;
  }

  /** Two statements that can't both hold. The client has to say which one counts. */
  private doubt(draft: Draft, evidence: Span[], instead?: string, note = "Taken back straight after") {
    const said = this.exact(evidence[evidence.length - 1]).replace(/[\s.,;:!?]+$/, "");
    const question = `You mentioned “${lowerFirst(draft.title)}”, then wrote “${said}”.`;
    Object.assign(draft, {
      home: "ask", reading: "unclear", deliverable: false, rank: RANK.conflict, note, evidence: [...draft.evidence, ...evidence],
      ...(instead ? { title: `${draft.title} or ${lowerFirst(tidy(instead))}`, question: `${question} Which one do you want?` } : { question: `${question} What should I go with?` }),
    } satisfies Partial<Draft>);
  }

  /** "Sorry, £3,000" and "no wait, a booking form" replace what was said just before. The client has to say which one counts. */
  private correct(said: string, text: string, evidence: Span[], clause: ReadClause): boolean {
    // An unqualified correction of one preceding runtime replaces just its number and unit.
    const revised = /^(?:make it|change (?:it|the duration) to|make that)\s+([1-9]\d*(?:\.\d+)?)\s*(seconds?|secs?|minutes?|mins?)(?: instead)?[.!]*$/i.exec(said.trim());
    const last = this.drafts.at(-1);
    const span = last?.evidence.at(-1);
    const runtime = /\b\d+(?:\.\d+)?[ -]*(?:seconds?|secs?|minutes?|mins?)\b/gi;
    if (revised && !/[?]/.test(this.exact(clause)) && last?.deliverable && last.home === "confirmed" && span && this.follows(span, clause)
        && /\b(?:film|video|reel|trailer|clip|teaser|animation)\b/i.test(last.title)
        && last.title.match(runtime)?.length === 1 && !/\b(?:or|to|between)\b|\d\s*[-–]\s*\d/i.test(last.title)
        && this.drafts.filter(d => d.evidence.includes(span)).length === 1) {
      const unit = /^s/i.test(revised[2]) ? "second" : "minute";
      last.title = last.title.replace(runtime, revised[1] + " " + unit);
      last.evidence = [...last.evidence, ...evidence];
      last.note = "Duration revised by the client";
      return true;
    }
    const before = this.message.slice(0, clause.start);
    const lastSaid = (kind: "sum" | "date", topic: Draft["topic"]) => {
      const at = lastFigure(before, kind);
      return at < 0 ? null : this.drafts.some((draft) => draft.topic === topic && draft.evidence.some((span) => span.start <= at && at < span.end));
    };
    if (onlySum(said)) {
      const budget = budgetIn(`budget ${said}`);
      if (!budget?.hasAmount || !lastSaid("sum", "budget")) return false;
      this.budget(budget, evidence, hedgeIn(said));
      return true;
    }
    if (onlyDate(said)) {
      const deadline = deadlineIn(`live ${said}`);
      if (!deadline || lastSaid("date", "deadline") === false) return false;
      this.deadline(deadline, evidence, hedgeIn(said), /\?\s*$/.test(text));
      return true;
    }
    if ((MAY_ADD.test(text.slice(0, text.length - said.length)) && !clause.previous) || hedgeIn(said) || isNegative(said) || SAYS_MORE.test(said) || !A_THING.test(said)) return false;
    const from = this.drafts[this.drafts.length - 1]?.evidence.at(-1);
    if (!from || !this.follows(from, clause)) return false;
    const group = this.drafts.filter((draft) => draft.home !== "ask" && draft.evidence.at(-1) === from);
    const words = contentTokens(said);
    const draft = group.find((entry) => contentTokens(entry.title).some((word) => words.includes(word))) ?? group[group.length - 1];
    if (!draft) return false;
    const wanted = draft.home === "confirmed" && draft.topic === "feature";
    const [instead, ...others] = wanted ? listItems(said) : [said];
    this.counted = this.counted.filter((entry) => !entry.evidence.includes(from));
    this.doubt(draft, evidence, wanted ? instead : undefined);
    if (others.length) itemsFrom(others.join(", ")).titles.forEach((title) => this.add({ title, home: "confirmed", reading: "confirmed", evidence, rank: 0 }));
    return true;
  }

  private sort(text: string, heading: string, evidence: Span[], clause: ReadClause): UnusedReason | void {
    if (!heading && /^(?:we need )?mobile[- ]friendly[.!]*$/i.test(text)) {
      this.add({ title: "Mobile-friendly layout", home: "confirmed", reading: "confirmed", evidence, rank: 0 });
      return;
    }
    // "Actually, make it only English" is about the languages asked for earlier, wherever they were.
    if (ONE_LANGUAGE.test(text)) {
      const languages = this.drafts.find((draft) => draft.home === "confirmed" && new RegExp(LANGUAGES.source, "i").test(draft.title));
      if (languages) return this.doubt(languages, evidence, undefined, "Changed later on");
    }
    const whole = text;
    const change = CORRECTION.exec(text)?.[0].length ?? 0;
    if (change && change < text.length) {
      const said = text.slice(change);
      if (this.correct(said, text, evidence, clause) || ((JUST_NO.test(said) || NOT_SURE.test(said)) && this.takeBack(evidence, clause, true))) return;
      text = said;
    }
    const last = this.drafts[this.drafts.length - 1];
    if (INSTEAD.test(text) && (onlySum(text) || onlyDate(text)) && this.correct(text, text, evidence, clause)) return;
    if ((INSTEAD.test(text) || (change && BETTER.test(text))) && last && !["budget", "deadline"].includes(last.topic) && last.home !== "excluded" && !isNegative(text) && this.takeBack(evidence, clause, true)) return;
    const other = INSTEAD_OF.exec(text);
    if (other) {
      const given = contentTokens(other[1] ?? other[2]);
      const dropped = this.drafts.find((draft) => draft.home === "confirmed" && draft.topic === "feature" && keyOf(draft).length > 0 && keyOf(draft).every((word) => given.includes(word)));
      if (dropped) this.doubt(dropped, evidence);
      if (dropped && other[2]) return;
    }
    text = text.replace(DROPS, "drop ").replace(LEAVES, "drop ").replace(DROPPED, "drop ").replace(OFF_THE_TABLE, "drop $1").replace(AGREED, "we need ");
    const paused = heading ? null : HOLD_OFF.exec(text);
    if (paused && !NOT_UNTIL.test(text)) return this.open(paused[1], evidence, "hold off");
    const held = NOT_UNTIL.exec(text);
    if (held && contentTokens(held[1]).length && !/^(?:it|that|this|them|anything|any|work)\b/i.test(held[1])) {
      const words = contentTokens(held[1]);
      const waiting = this.drafts.filter((draft) => draft.deliverable && keyOf(draft).length > 0 && keyOf(draft).every((word) => words.includes(word)));
      for (const draft of waiting) this.doubt(draft, evidence, undefined, "Waiting on a condition");
      if (!waiting.length) {
        const title = upperFirst(tidy(held[1]));
        this.add({ title, home: "ask", reading: "unclear", evidence, rank: RANK.conflict, note: "Waiting on a condition", question: `You wrote “${this.exact(clause).replace(/[\s.!]+$/, "")}”. What has to happen before I start on the ${lowerFirst(title.replace(/^(?:the|our|my) /i, ""))}?` });
      }
      return;
    }
    const scope = heading ? `${heading} ${text}` : text;
    const afterThanks = this.signingOff;
    this.signingOff = /^(?:thanks|thank you|many thanks|cheers|regards|(?:best|kind|warm)\b|sincerely)/i.test(text);
    if (afterThanks && SIGNED.test(text)) {
      this.signingOff = true;
      return "courtesy";
    }
    // Preserve the destination as local evidence, separate from the quoted work.
    if (!heading && /^(?:please )?(?:send|route|forward|direct) (?:all )?(?:the )?(?:(?:contact|booking|repair) )?(?:form )?(?:enquiries|inquiries|submissions|messages|leads|requests) to [^\s@]+@[^\s@]+\.[^\s@.]+[.!]*$/i.test(text)) {
      this.add({ title: "Enquiry destination", topic: "feature", home: "confirmed", reading: "confirmed", deliverable: false, rank: 0, evidence });
      return;
    }
    if (GREETING_ONLY.test(text) || LETS_TALK.test(text.replace(/[\s.!]+$/, ""))) return "courtesy";
    if ((BUSINESS_AIM.test(text) && !exactDateIn(text)) || HOW_TO_REACH.test(text) || TITLE_ONLY.test(text) || (ABOUT_THEM.test(text) && !FEATURE.test(text)) || COMPLAINT.test(text)) return "background";
    const manner = STYLE_LABEL.exec(text);
    if (manner && vagueWords(manner[1]).length && !FEATURE.test(manner[1])) return this.addStyle(vagueWords(manner[1]), evidence);
    if (COURTESY.test(text) && !FEATURE.test(text) && !REQUEST.test(text)) return "courtesy";
    if (/\?\s*$/.test(text) && QUESTION_FOR_YOU.test(text) && !budgetIn(text)) return "question";

    const hedge = hedgeIn(scope) ?? (OTHER_VOICE.test(scope) ? (OTHER_VOICE.exec(scope)?.[0].split(" ").pop() ?? null) : null);
    if (SUPPLY_HEADING.test(heading)) {
      if (!MATERIAL.test(text) || isNegative(text)) return "unread";
      this.supplies(text, evidence, hedge);
      return;
    }
    if (this.supply(text, evidence, hedge, clause)) return;

    if (CANCELS.test(whole)) {
      // "That" is what the same sentence just named, not the sentence before it.
      const about = clause.previous && this.unused[clause.previous.id] ? /\b(?:about|on|for|of) (?:the |an? |our |my )?(.{3,40}?)[\s.,!]*$/i.exec(plain(slice(this.message, clause.previous)))?.[1] : undefined;
      if (about) {
        this.add({ title: upperFirst(tidy(about)), home: "excluded", reading: "exclusion", evidence: this.withPrevious(clause), rank: 0 });
        return;
      }
      if (this.takeBack(evidence, clause, true)) return;
    }
    if (TAKES_BACK.test(whole) && contentTokens(whole.replace(TAKES_BACK, "")).length < 2 && this.takeBack(evidence, clause)) return;

    if (!heading) {
      // "Maybe £600." after a budget and "maybe 20 March" after a date give a second figure.
      const figure = hedge ? text.replace(hedge, " ").trim() : "";
      if ((onlySum(figure) || (onlyDate(figure) && this.drafts.some((draft) => draft.topic === "deadline"))) && this.correct(figure, text, evidence, clause)) return;
      // "10k." by itself is what they have to spend.
      if (!hedge && !change && !budgetIn(text) && !text.includes("?") && /^\W{0,2}\d/.test(text) && onlySum(text) && new RegExp(MONEY, "i").test(text) && !this.drafts.some((draft) => draft.topic === "budget")) {
        const sum = budgetIn(`budget ${text}`);
        if (sum?.hasAmount) return this.budget(sum, evidence, null);
      }
      const doubt = this.doubtOnly(text, hedge);
      if (doubt) return this.putOff(text, doubt, evidence, clause) ? undefined : "unread";
    }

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

    // "Budget:" and "Deadline" can also stand on the line above the figure.
    if (/\b(?:budget|spend|cost)\b/i.test(heading) && onlySum(text)) {
      const sum = budgetIn(`budget ${text}`);
      if (sum) return this.budget(sum, evidence, hedge);
    }
    if (/\b(?:deadline|timeline|launch|live|due|date|when)\b/i.test(heading) && onlyDate(text)) {
      const due = deadlineIn(`live ${text}`);
      if (due) return this.deadline(due, evidence, hedge, /\?\s*$/.test(text));
    }

    let rest = text;
    const asking = /\?\s*$/.test(text);
    const listed = figuresInList(rest);
    if (listed) {
      const sum = listed.sum && budgetIn(`budget ${listed.sum}`);
      if (sum) this.budget({ ...sum, firm: sum.firm && listed.sure }, evidence, hedge);
      const due = listed.date && (deadlineIn(listed.date) ?? deadlineIn(`live ${listed.date}`));
      if (due) this.deadline(due, evidence, hedge, asking || !deadlineIn(listed.date!));
      rest = listed.rest;
    }
    /** The sentence with its budget and date cut out, so what stands beside them can be read. */
    let cut = rest;
    const takeOut = ({ start, end }: Span) => (cut = `${cut.slice(0, start)}${CUT}${cut.slice(end)}`);
    const budget = listed?.sum ? null : budgetIn(rest);
    if (budget) {
      this.budget(budget, evidence, hedge ?? (/^[^,;]*\?[\s)]*$/.test(rest) && !ASK_YOU.test(rest) ? "?" : null));
      takeOut(budget);
      if ((!REQUEST.test(rest) && !IMPERATIVE.test(rest) && !ASK_YOU.test(rest)) || /\bkeep (?:(?:the|our|all|it|this) ?)*(?:total|costs?|bill|whole thing|project)?\b/i.test(rest)) {
        // "Budget is 20k, live by 12 March" also gives the date.
        const due = deadlineIn(cut);
        const saysWhen = (side: string) => Boolean(partsBeside(side.slice(0, deadlineIn(side)?.start))) || (NEEDED_BY.test(side) && onlyDate(side));
        if (due && (/(?<!\d),|,(?!\d)|[;–—]|\s-\s|\band\b/i.test(cut) || cut.split(CUT).some(saysWhen))) {
          this.deadline(due, evidence, hedge, asking);
          takeOut(due);
        }
        this.beside(cut, evidence, clause, hedge ?? (asking ? "?" : null));
        return;
      }
      rest = (rest.slice(0, budget.start).replace(/\bfor\s*$/i, "") + rest.slice(budget.end)).replace(/\b(?:(?:with|within|on|under|for|in) )?(?:(?:our|my|the|a|an?) )?(?:total )?budget(?: is| of)?\b|\b(?:for|under|within|on a)\s*$/gi, " ");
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
      this.deadline(deadline, evidence, hedge, asking);
      const due = deadlineIn(cut);
      if (due) takeOut(due);
      const [before, after] = [rest.slice(0, deadline.start), rest.slice(deadline.end)];
      rest = `${before} ${after}`.replace(/\s+/g, " ").trim();
      const named = contentTokens(rest).filter((word) => !/^(?:live|launch|ready|up|finish|done|complet|deliver|deadline|due|go|open|run|sure|when|might|could|may|mayb|hop|ideal|possibl|around|about|it|new|full|whole|everything|latest)/.test(word));
      if (!named.length) return;
      rest = `${before.replace(LED_TO_DATE, "")} ${after}`.replace(/\s+/g, " ").trim();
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
      // "It can't be later" names nothing to leave out.
      if (!heading && onlyDoubt(rest)) return "unread";
      const titles = excludedTitles(isNegative(rest) ? rest : `no ${rest}`);
      titles?.forEach((title) => this.add({ title, home: "excluded", reading: "exclusion", evidence, rank: 0 }));
      return;
    }

    const wish = STYLE_WISH.exec(rest);
    const wishThen = wish ? lookThen(wish[1]) : null;
    if (wish && !wishThen && (vagueWords(wish[1]).length || /^(?:please )?keep\b/i.test(rest))) {
      if (!vagueWords(wish[1]).length) return "unread";
      this.addStyle(vagueWords(wish[1]), evidence);
      return;
    }

    const object = wishThen ? wishThen[0] : this.requestObject(rest, scope, clause);
    // "We go live on 15 March with a blog" asks for the blog without a word such as "need".
    if (!wishThen && (object === null || (!asked && !hedge && sidesOf(cut).every((side) => !FEATURE.test(side) || partsBeside(side)))) && this.beside(cut, evidence, clause, hedge ?? (asking ? "?" : null))) return;
    if (hedge && !(object !== null && /^either$/i.test(hedge))) {
      if (object !== null || FEATURE.test(rest) || heading || /\b(?:add|sell|offer|have|include|take|let|allow|need|want|show|decided)\b/i.test(rest) || (OPENS_WITH_DOUBT.test(rest) && !/\b(?:we|i|you)(?:'ll|'re|'m| will| are| am)\b(?! (?:also )?(?:considering|thinking|toying))/i.test(rest)) || /^(?:can wait|later|not (?:urgent|essential|a priority))$/i.test(hedge)) return this.open(rest, evidence, hedge);
      if ((/\b(?:maybe|perhaps|possibly|optional)[\s.!?]*$/i.test(rest) || /^(?:an?|some) .{3,50}? (?:could|would|might|may) (?:also )?be (?:useful|nice|good|great|handy|helpful|cool|lovely|fun)\b/i.test(rest)) && rest.split(/\s+/).length < 12) return this.open(rest, evidence, hedge);
      // "Careers might move to phase two" casts doubt on the careers page asked for earlier.
      const words = contentTokens(rest);
      const doubted = this.drafts.find((draft) => draft.deliverable && keyOf(draft).length > 0 && keyOf(draft).every((word) => words.includes(word)));
      if (doubted) return this.reopen(doubted, evidence, hedge);
      return "unread";
    }
    if (object === null) return /\b(?:we're|we are|i'm|i am|we run|i run|i own|we own|our (?:business|company|studio|shop)|we sell|we make|we offer|we've|my name|based in|located)\b/i.test(text) ? "background" : "unread";

    if (GOAL.test(object)) return "background";
    // "Can you update the menu and add a gallery?" asks for both.
    const asksMe = ASK_YOU.test(text) || Boolean(IMPERATIVE.test(text) && clause.previous && ASK_YOU.test(plain(slice(this.message, clause.previous))));
    // "A blog?" is a question, not a request. "Can you add a blog?" is one.
    if (!asksMe && /(?:^|[^?])\?[\s)]*$/.test(text)) return this.open(rest, evidence, "?");

    this.requested.add(clause.sentenceId);
    return this.want(object, evidence, asksMe);
  }

  /** Reads the lists beside a budget or a date. */
  private beside(cut: string, evidence: Span[], clause: ReadClause, doubt: string | null): boolean {
    const lists = cut.includes(CUT) ? sidesOf(cut).flatMap((side) => partsBeside(side) ?? []) : [];
    if (lists.length) this.requested.add(clause.sentenceId);
    for (const list of lists) {
      if (doubt) (WEBSITE.test(list) ? itemsFrom(list).titles : listItems(list)).forEach((item) => this.open(item, evidence, doubt));
      else this.want(list, evidence);
    }
    return lists.length > 0;
  }

  /** One card for each thing asked for, or a question when the words leave a choice. */
  private want(object: string, evidence: Span[], asksMe = false): UnusedReason | void {
    if (/\bor\b/i.test(object) && !/\bor (?:so|more|less)\b/i.test(object)) {
      const subject = tidy(object).replace(/^either /i, "");
      this.add({ title: upperFirst(subject), home: "ask", reading: "unclear", evidence, rank: RANK.feature, hedge: "or", question: `You wrote “${subject}”. Which one do you want?` });
      return;
    }
    const vague = VAGUE_OBJECT.exec(object);
    if (vague && !styleOnly(object) && !lookThen(object)) {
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
    // "We want it simple, with a gallery" is about the look, and then the gallery.
    const it = object && /^(?:it|this|everything)\s*,?\s+(.+)$/i.exec(object.trim())?.[1];
    // "We need it rebuilt with a gallery" asks for the gallery.
    const rebuilt = it && /^(?:(?:re)?(?:built|done|made|designed|developed|created))\s+(with (?!(?:you|me|us|him|her|them|care|love)\b).+)$/i.exec(it)?.[1];
    if (rebuilt) return rebuilt;
    if (it && (lookThen(it) || styleOnly(it) || /^with(?! (?:you|me|us|him|her|them)\b)/i.test(it))) return it;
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
    return asked || continues || named ? text.replace(/^yes to /i, "").replace(/^([^,]+?) (?:needed|required)[\s.!]*$/i, "$1").replace(/^(?:features?|deliverables?|scope|must[- ]haves?|needed|wanted|required|requirements?|to include|project)\s*[:-]\s*/i, "") : null;
  }

  private open(text: string, evidence: Span[], hedge: string) {
    const subject = subjectOf(text);
    if (!subject || !contentTokens(subject).length || onlyDoubt(subject)) return "unread" as const;
    const later = LATER.test(text) || LATER.test(hedge);
    for (const item of listItems(subject.replace(/\s+\bor\b\s+/gi, ", "))) {
      const name = tidy(item.replace(/^\s*(?:and )?(?:needs?|wants?)\s+(?=\S)/i, ""));
      if (!name) continue;
      this.add({ title: `${upperFirst(name)}, maybe${later ? " later" : ""}`, home: "ask", reading: "unclear", evidence, rank: RANK.feature, hedge, question: openQuestion(name) });
    }
  }

  private supply(text: string, evidence: Span[], hedge: string | null, clause: ReadClause): boolean {
    const supplied = NOT_A_SUPPLIER.test(text) ? null : SUPPLY.exec(text);
    const passive = SUPPLIED_BY_US.exec(text);
    const own = OWN.exec(text);
    let object = supplied?.[2] ?? (passive && !NOT_CONTENT.test(passive[1]) ? passive[1] : undefined);
    if (!object && !NOT_A_SUPPLIER.test(text)) {
      const helped = HELPER_SUPPLIES.map((pattern) => pattern.exec(text)?.[1]).find(Boolean);
      if (helped && MATERIAL.test(helped)) object = helped;
    }
    if (supplied && /^(?:do|sort|choose|pick|give|share|collect|arrange|organi[sz]e)$/i.test(supplied[1]) && !MATERIAL.test(supplied[2])) object = undefined;
    // "We'll take the photos" is material. "We'll take orders from the menu" isn't.
    if (supplied && /^(?:take|make|create|draw|record)$/i.test(supplied[1]) && !new RegExp(`^(?:(?:the|our|all|some|any|new|good|more) )*(?:[\\w'-]+ )?${MATERIAL.source}`, "i").test(supplied[2])) object = undefined;
    if (!object && own && ASSET.test(own[1]) && !/\b(?:old|outdated|need|to)\b/i.test(own[1]) && !HOLDS_MONEY.test(plain(own[1]))) object = own[1];
    // "The text is ready, I'll email it tonight" names it just before.
    if (object && supplied && clause.previous && !isNegative(text) && /^(?:it|them|those|these|that|this)\b/i.test(tidy(object))) {
      const ready = /^(?:(?:and|also|but|so) )*(?:(?:the|our|my|all) )*(.{2,40}?) (?:is|are) (?:(?:all|already|almost|nearly) )*(?:ready|done|finished|prepared|sorted|here|with (?:us|me))\b/i.exec(plain(slice(this.message, clause.previous)));
      if (ready && MATERIAL.test(ready[1])) {
        this.supplies(lowerFirst(ready[1]), this.withPrevious(clause), hedge);
        return true;
      }
    }
    if (!object || isNegative(text) || UNNAMED.test(tidy(object))) return false;
    this.supplies(object, evidence, hedge, Boolean(passive && !supplied));
    return true;
  }

  private supplies(object: string, evidence: Span[], hedge: string | null, passive = false) {
    object = object.replace(/\s+and (?:then )?(?:send|share|email|upload|give|bring|whatsapp) (?:it|them|those|these)\b.*$/i, "").replace(/[\s,]*\b(?:myself|ourselves|for you|to you|by (?:next |this )?\w+|(?:next|this) \w+|tomorrow|tmrw|tmr|soon|later|already|on \w+day|every \w+|tonight|over|separately|via \w+|in (?:a|an|\d+) \w+|when .+|once .+)\b[\s.!]*$/i, "");
    for (const item of listItems(object)) {
      const name = tidy(item).replace(/^(?:all|both)(?: of)?(?: the| our| my)? /i, "").replace(/^(?:pay for|have|own|got) /i, "").replace(/ already$/i, "");
      // "My husband took them" says where the photos came from.
      if (!name || UNNAMED.test(name) || /\b(?:took|made|wrote|did|shot|drew|designed|prepared|sent|gave|send|share|email|upload) (?:them|it|those|these)\b/i.test(name)) continue;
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
      this.add({ title: `Budget: ${lowerStart(budget.words)}`, home: "confirmed", reading: "confirmed", evidence, rank: 0, topic: "budget", deliverable: false });
      return;
    }
    const question = !budget.hasAmount
      ? "What budget do you have in mind?"
      : budget.hasCurrency
        ? `You mentioned “${budget.words}”. Is that a firm limit, or is there some room?`
        : `You mentioned “${budget.words}”. Which currency is that in, and is it a firm limit?`;
    this.add({ title: budget.hasAmount ? `Budget: ${lowerStart(budget.words)}` : "Budget", home: "ask", reading: "unclear", evidence, rank: RANK.budget, topic: "budget", hedge: hedge ?? /\b(?:around|about|roughly|approx\w*|between|over|at least)\b/i.exec(budget.words)?.[0], question });
  }

  private deadline(deadline: NonNullable<ReturnType<typeof deadlineIn>>, evidence: Span[], hedge: string | null, asking: boolean) {
    const approximate = /\b(?:around|about|early|mid|late)\b/i.exec(deadline.words)?.[0];
    if (deadline.exact && !hedge && !asking && !approximate) {
      const words = deadline.words.replace(/^(?:for|on|due|in|from)\s+/i, "by ");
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
  contentTokens(card.title.replace(/, maybe(?: later)?$/, "").replace(/ (?:this|next) (?:year|month|week|time|round)$/i, "").replace(AUDIENCE, " ")).filter((word) => !/^(?:launch|now|later|first|start|simple|basic)$/.test(word)).sort();

/** What a title says about the thing it names: "with 20 products", "for 3 flavours". */
const DETAILS = /(?<=\S)\s+(?:with|for|of|to|that|which|where|showing|so|from|by|in|on)\b.*$/i;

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
    // "The sticker can wait" is about "Sticker for takeaway boxes". What follows "for" only describes it.
    const named = keyOf({ title: firm.title.replace(DETAILS, "") });
    if (doubt.every((word) => named.includes(word)) && named.length - doubt.length < 2) return true;
    if (/\b(?:might|may|could)\b/i.test(tentative.title) && sure.every((word) => doubt.includes(word)) && sure.includes(contentTokens(tentative.title)[0])) return true;
  }
  const loose = (a.reading === "exclusion") !== (b.reading === "exclusion");
  if (loose) {
    // "Scrap the store" is about "Online store with 20 products". What follows "with" only describes it.
    const [no, yes] = a.reading === "exclusion" ? [a, b] : [b, a];
    const [ruledOut, asked] = [keyOf(no), keyOf({ title: yes.title.replace(DETAILS, "") })];
    // "No photos on the menu card" rules out the photos, not the card.
    const left = keyOf({ title: no.title.replace(DETAILS, "") });
    if (left.length && !left.some((word) => keyOf(yes).includes(word))) return false;
    if (asked.length && ruledOut.every((word) => asked.includes(word)) && asked.length - ruledOut.length < 2) return true;
  }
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
    const figures = draft.topic === "budget" ? [twin, draft].filter((entry) => /\d/.test(entry.title)).length : 0;
    if (agree && (sameFact || (twin.home === "ask" && figures < 2))) {
      // "Money is tight. Around 50k." is about the figure.
      if (figures === 1 && /\d/.test(draft.title)) Object.assign(twin, draft);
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

/** A supplied logo is evidence of ownership, not a request to design one. */
function resolveLogoConflict(drafts: Draft[]) {
  const logo = drafts.filter(d => d.home !== "provides" && /\blogos?\b/i.test(d.title));
  const retain = logo.filter(d => /\b(?:keep|retain|unchanged|as[- ]is|leave|(?:do not|don't|never) (?:change|redesign|replace|modify)|use (?:our |the )?(?:current|existing))\b/i.test(d.title));
  const design = logo.filter(d => d.home !== "excluded" && !retain.includes(d) && /^(?:(?:design|redesign|create|make|update|refresh|change|a|the|our|new|brand|company) )*logos?(?: (?:design|redesign|refresh))?$/i.test(d.title));
  if (!retain.length || !design.length) return;
  const involved = [...retain, ...design];
  const first = drafts.find(d => involved.includes(d))!;
  const evidence = mergeSpans(involved.flatMap(d => d.evidence));
  for (const d of involved) if (d !== first) drafts.splice(drafts.indexOf(d), 1);
  Object.assign(first, {
    title: "Logo direction", topic: "feature", home: "ask", reading: "unclear", rank: RANK.conflict,
    deliverable: false, evidence, question: "Should I design a new logo or keep your existing logo unchanged?",
  } satisfies Partial<Draft>);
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
  if (named(/\bmenu\b/i) && !drafts.some(d => d.home === "excluded" && /\b(?:store|shop|cart|checkout|ordering)\b/i.test(d.title)) && !mentions(/\border|\bdeliver|\btakeaway|\bbook|\breserv/i))
    found.push(missing("Online ordering", "Is the menu just for reading, or should people order from it?", RANK.followUp, "feature"));
  if (named(/\bform\b/i) && !named(/^Enquiry destination$/i) && !mentions(/\binbox\b|\b(?:form|submissions|enquiries|inquiries|messages) (?:go|sent|delivered) to \S+@/i))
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
  const { text, back } = readable(message);
  const { sentences, clauses } = splitMessage(text);
  const headings = new Set(clauses.flatMap((clause) => (clause.heading ? [clause.heading.id] : [])));
  const reader = new Reader(text, (span) => slice(message, back(span)));
  for (const clause of clauses) if (!headings.has(clause.id)) {
    const before = reader.drafts.length;
    reader.read(clause);
    // The rules read English. Whatever Hindi they were left with can raise a question, never settle one.
    if (!stillHindi(slice(text, clause))) continue;
    const open = reader.drafts.splice(before).filter((draft) => draft.home === "ask");
    reader.drafts.push(...open);
    if (!open.length) reader.unused[clause.id] ??= "unread";
  }

  if (reader.styles.words.length) {
    const words = [...new Set(reader.styles.words.map((word) => word.toLowerCase()))];
    const joined = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0];
    reader.drafts.push({
      topic: "style", title: `${upperFirst(joined)} feel`, home: "ask", reading: "unclear", evidence: mergeSpans(reader.styles.evidence), hedge: words[0], rank: RANK.style, deliverable: false,
      question: `You said “${words[0]}”. Which websites have the feel you’re after?`,
    });
  }
  /** The doubt as the client typed it, so "Shayad" is never quoted back as "Maybe". */
  const asTyped = (hedge: string, evidence: Span[]) => {
    for (const span of evidence) {
      const at = text.slice(span.start, span.end).indexOf(hedge);
      if (at < 0) continue;
      const original = slice(message, back({ start: span.start + at, end: span.start + at + hedge.length }));
      return stillHindi(original) || /shaya?d|shyd|baad|pata|soch|dekh|agar/i.test(original) ? original : hedge;
    }
    return hedge;
  };
  resolveLogoConflict(reader.drafts);
  const settled = reconcile(reader.drafts);
  const cards = [...settled, ...gaps(settled, reader, text)]
    .map((draft, order) => ({ draft, order }))
    .sort((a, b) => (a.draft.home === "ask" && b.draft.home === "ask" ? a.draft.rank - b.draft.rank : 0) || a.order - b.order)
    .map(({ draft }, index) => ({ ...draft, id: `card${index + 1}`, evidence: draft.evidence.map(back), hedge: draft.hedge && asTyped(draft.hedge, draft.evidence) }));
  const inOriginal = sentences.map((sentence) => ({ ...sentence, ...back(sentence), clauses: sentence.clauses.map((clause) => ({ ...clause, ...back(clause) })) }));
  return { message, ...clientName(text), sentences: inOriginal, cards, unused: reader.unused };
}
