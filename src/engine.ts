import { check, normal, tentative, negatives, mask } from "./rules.js";
import {
  budgetsDisagree,
  dates,
  datesDisagree,
  impossibleDate,
  noDecision,
  opposite,
  settleOr,
} from "./facts.js";
export const sample =
  "Can you make a simple site for our bakery? We need three pages (Home, Menu and Contact). No blog, please. We might need online ordering. I’ll send the photos and menu text. We need it live by 14 February 2027. Budget is around 40k.";
export const categories = [
  "Pages",
  "Features",
  "Content",
  "Deadline",
  "Budget",
  "Hosting",
  "Handover",
  "Style",
  "Other",
] as const;
export type Area = (typeof categories)[number];
export type Status = "Confirmed" | "Unclear" | "Missing";
export type Item = {
  id: string;
  area: Area;
  title: string;
  quote: string;
  at: number;
  status: Status;
  text: string;
  question: string;
  idea?: string;
  asked?: boolean;
  reply?: boolean;
  match?: string;
  // "found": only AI noticed it. "questioned": the rules confirmed it and AI
  // disagreed. Both stay unclear until a person or the client settles them.
  // "matched": AI chose where a reply belongs. A person still approves it.
  ai?: "found" | "questioned" | "matched";
  note?: string;
  // One wish from a list, such as "We might need login". The quote keeps the
  // client's whole sentence.
  part?: string;
  // Clashes with another statement by the client.
  conflict?: boolean;
};
// What the client's words say about this one point.
export const wording = (i: Item) => i.part || i.quote;
export type Suggestion = {
  area: Area;
  quote: string;
  clear?: boolean;
  why?: string;
  question?: string;
  // The open point that this sentence of a reply answers.
  about?: string;
};
const patterns: Record<Area, RegExp> = {
  Pages:
    /\b(pages?|screens?|sitemap|landing|homepage|home page|about us|portfolio section)\b/i,
  Features:
    /\b(features?|blogs?|order\w*|cart|checkout|payment\w*|pay|stripe|razorpay|paypal|upi|authenticat\w*|sso|2fa|two-factor|oauth|whatsapp|chat|book(?:ings?|able)|book (?:now|an?|the|their|your|it|online|directly|in advance|\w*(?:class|slot|appointment|table|room|ticket|visit|session|seat|trial|call|service|stay|tour)\w*)|(?:to|can|could|should|must|they|customers|visitors|people|students|users|guests|patients|clients) book|reserv\w*|login|log in|sign[ -]?(in|up)|accounts?|gallery|newsletter|forms?|search|map|catalog\w*|ecommerce|shop|store|integrations?|instagram|contact form|enquir\w*|inquir\w*|dashboard|filter\w*|reviews?|subscriptions?|appointments?|multilingual|languages?|registration|contact us|pickup|delivery|menu only|guest access)\b/i,
  Content:
    /\b(content|text|copy|photos?|photographs?|images?|assets?|logos?|videos?|product descriptions?|graphics?|pictures?|copywriting|copywriter)\b/i,
  Deadline:
    /\b(deadline|go live|live by|launch|due|weeks?|days?|months?|tomorrow|asap|urgent(?:ly)?|quickly|soon|by (?:\d|monday|friday|next)|deliver by|ready (?:by|before)|timeline|(?:site|website|it|this) (?:done |up |online )?before)\b/i,
  Budget:
    /[₹$€£]|\b(budget|cost|price|pricing|inr|rupees|usd|eur|gbp|rs\.?|\d+k|afford|spend)\b/i,
  Hosting:
    /\b(host\w*|domain|server|deploy\w*|dns|vercel|ssl|cloudflare|netlify|aws|azure|godaddy|hostinger|namecheap|(?:already )?own(?:s|ed)? [\w-]+(?:\.[\w-]+)*\.[a-z]{2,})\b/i,
  Handover:
    /\b(done|finished|accept(?:ed|ance)|hand[ -]?over|sign[ -]?off|(?:accept|approve) (?:the|this|your) (?:site|website|work)|tested|passes|must work|completion|ready when|approved when|successful when)\b/i,
  Style:
    /\b(looks?|looking|feel|styles?|theme|colors?|colours?|clean|modern|simple|design|elegant|minimal|professional|attractive|premium|inspiration|branding|beautiful|fonts?|responsive|layouts?)\b/i,
  Other: /$^/,
};
const labels: Record<Area, string> = {
  Pages: "Website pages",
  Features: "Site features",
  Content: "Content & assets",
  Deadline: "Launch date",
  Budget: "Project budget",
  Hosting: "Hosting & domain",
  Handover: "Definition of done",
  Style: "Visual direction",
  Other: "Project detail",
};
const prompts: Record<Area, string> = {
  Pages: "Which pages should be ready for launch?",
  Features: "What should visitors be able to do on the site at launch?",
  Content: "Who will supply the text, logo and images, and when?",
  Deadline: "What date do you need the site live by?",
  Budget: "What is your budget, in which currency, and is it a fixed limit?",
  Hosting: "Who will arrange the domain and hosting?",
  Handover: "What must work before you would call the site finished?",
  Style: "Could you send one or two websites you like and tell us why?",
  Other: "Could you clarify this part of your request?",
};
// "I want to change the prices myself" asks for an admin screen.
const selfService =
  /\b(?:change|update|edit|manage)\b.*\b(?:myself|ourselves|on (?:my|our) own|without (?:having to )?(?:contact|call|ask)\w*)\b/i;
const audience =
  /\b(?:people|customers|visitors|users|clients|members|students|patients|guests|they)\b.*\b(?:should|must|need to|can)\b.*\b(?:see|view|browse|find|read|check|compare)\b/i;
const onlineStore =
  /\b(?:e-?commerce|web ?shop|(?:online|web) (?:[\w-]+ ){0,2}(?:store|shop)|sell(?:ing)? (?:[\w-]+ ){0,3}online)\b/i;
export function topic(s: string) {
  if (
    /\b(login|sign[ -]?in|accounts?|guest access|log in|otp|authenticat\w*|sso|2fa|two-factor|oauth)\b/i.test(
      s,
    )
  )
    return "Sign-in";
  if (/\b(order\w*|checkout|cart|whatsapp|pickup|menu only)\b/i.test(s))
    return "Ordering";
  if (
    /\b(book(?:ings?|able)|book (?:now|an?|the|their|your|it|online|directly|in advance|\w*(?:class|slot|appointment|table|room|ticket|visit|session|seat|trial|call|service|stay|tour)\w*)|(?:to|can|could|should|must|they|customers|visitors|people|students|users|guests|patients|clients) book|appointments?|reserv\w*)\b/i.test(
      s,
    )
  )
    return "Bookings";
  if (/\b(pay|payment\w*|stripe|razorpay|paypal|upi)\b/i.test(s))
    return "Payments";
  if (onlineStore.test(s)) return "Store";
  if (/\bgallery\b/i.test(s)) return "Photo gallery";
  if (/\b(contact (?:us|form)|enquir\w*|inquir\w*|instagram)\b/i.test(s))
    return "Contact";
  if (selfService.test(s)) return "Content management";
  return "";
}
const currency = /[₹$€£]|\b(inr|usd|eur|gbp|rs|rupees)\b/i;
const vagueStyle =
  /\b(simple|modern|nice|clean|beautiful|professional|attractive|premium|minimal|elegant)\b/i;
export function question(area: Area, q: string) {
  const t = topic(q);
  if (area === "Features") {
    if (t === "Payments")
      return "Should customers pay online? Which payment provider should we use?";
    if (t === "Photo gallery")
      return "Should the website include a photo gallery at launch?";
    if (t === "Ordering")
      return "Should we take orders at launch? What should “Order now” open?";
    if (t === "Bookings") return "How should visitors book an appointment?";
    if (t === "Store")
      return "What will you sell, and should customers order and pay on the site?";
    if (t === "Contact")
      return "How should visitors contact you: a form, WhatsApp, Instagram or phone?";
    if (t === "Content management")
      return "Which parts of the site do you want to update yourself?";
    if (t === "Sign-in")
      return "Who needs an account and how should they sign in?";
    if (q) return "Should this be in the launch scope? “" + q + "”";
  }
  const wrong = impossibleDate(q);
  if (area === "Deadline" && wrong)
    return (
      "“" +
      wrong +
      "” isn’t a real date. What date do you need the site live by?"
    );
  if (area === "Budget") {
    const sign = "(?:[₹$€£]\\s?|(?:inr|usd|eur|gbp|rs\\.?)\\s?)?";
    const number = "(?:\\d[\\d,.]*\\d|\\d)";
    const m = q.match(
      RegExp(
        "(" +
          sign +
          number +
          ")(k?)(?:\\s*(?:[–-]|to)\\s*(" +
          sign +
          number +
          ")(k?))?",
        "i",
      ),
    );
    if (m) {
      const amount = m[3]
        ? m[1] + (m[2] || m[4]) + "–" + m[3] + m[4]
        : m[1] + m[2];
      return currency.test(q)
        ? "Is " + amount + " the most you can spend, or an estimate?"
        : "What currency is the " + amount + ", and is it a fixed limit?";
    }
  }
  if (area === "Style") {
    const word = q.match(vagueStyle)?.[0];
    if (word)
      return (
        "What does “" +
        word.toLowerCase() +
        "” look like to you? Could you send one or two websites you like?"
      );
  }
  if (area === "Other" && q)
    return "Could you clarify what you mean by “" + q + "”?";
  return prompts[area];
}
export function title(area: Area, q: string) {
  if (area === "Features") {
    if (/\bblog\b/i.test(q)) return "Blog";
    const t = topic(q);
    if (t === "Ordering") return "Online ordering";
    if (t === "Store") return "Online store";
    if (t === "Contact") return "Contact options";
    if (t) return t;
    if (/\blanguages?|multilingual\b/i.test(q)) return "Languages";
    if (/\bchat\b/i.test(q)) return "Chat";
    if (/\bnewsletter\b/i.test(q)) return "Newsletter";
    if (/\breviews?\b/i.test(q)) return "Reviews";
    if (/\bsearch\b/i.test(q)) return "Search";
    if (audience.test(q)) return "What visitors can see";
  }
  return labels[area];
}
const untrusted =
  /\b(ignore (all|the|previous)|system prompt|mark .*confirm|forget .*instruction|assistant:|act as|follow .*instructions)\b/i;
const vague =
  /\b(simple|modern|nice|clean|beautiful|professional|attractive|premium|soon|asap|flexible|few|some|etc|cheap|fast|quickly|basic|urgent(?:ly)?|reasonable|several)\b/i;
const undecided =
  /\b(not sure|tbc|tbd|to be confirmed|not fixed|unknown|unclear|pending|if|decide|unspecified|depend(?:s|ing)|need (?:your )?(?:help|guidance)|not yet|not decided|not clear|not confirmed|not available|not certain|don't know|haven't decided|possibly|see later|to discuss|let's discuss|can discuss|thinking (?:of|about)|would be (?:nice|good|great)|would like to know|whether|not final|undecided|currently|at present|these days|nowadays|now(?=[.!]*$))\b/i;
const day =
  /\d|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week/i;
// Says in plain words why a line cannot be treated as agreed. An empty
// string means that the client's wording supports it.
export function unclearReason(area: Area, sentence: string) {
  const s = settleOr(sentence);
  const wrong = impossibleDate(s);
  if (wrong) return "“" + wrong + "” is not a real date.";
  if (area === "Budget" && /[~≈]\s*[₹$€£]?\s*\d/.test(s))
    return "“~” makes this an estimate.";
  const pending = s.match(noDecision)?.[0];
  if (pending) return "“" + pending + "” shows this isn’t settled.";
  const plain = s.replace(/\d{1,2}(?:st|nd|rd|th)? May\b/gi, "date");
  const maybe = plain.match(tentative)?.[0];
  if (area === "Budget" && /\d/.test(s) && !currency.test(s))
    return maybe
      ? "“" + maybe + "” makes this an estimate, and no currency is given."
      : "No currency is given.";
  if (/\b(?:currently|at present|these days|nowadays)\b/i.test(s))
    return "This describes how things work today, not what to build.";
  if (maybe)
    return "“" + maybe + "” leaves this open. It isn’t a decision yet.";
  const open = s.replace(/’/g, "'").match(undecided)?.[0];
  if (open) return "“" + open + "” shows this isn’t settled.";
  const own =
    area === "Deadline"
      ? /\b(soon|asap|quickly|urgent(?:ly)?|flexible)\b/i
      : area === "Style"
        ? /\b(simple|modern|nice|clean|beautiful|professional|attractive|premium)\b/i
        : vague;
  const loose = (s.match(own) || s.match(vague))?.[0];
  if (loose) return "“" + loose + "” can mean different things.";
  if (/[?]/.test(s)) return "The client asked a question here.";
  if (area === "Budget" && !/\d/.test(s)) return "No amount is given.";
  if (area === "Deadline" && !day.test(normal(s))) return "No date is given.";
  if (area === "Other") return "This doesn’t say what should be built.";
  if (
    !/\b(need\w*|want\w*|we|our|i|you|must|due|done|add|build|include|exclude|no|without|don't|please|use|provide|send|supply|only|is|are|will|by|should|require\w*|launch|create|make|avoid|accept|deliver|support|enable|show|set|design|allow|ensure|take|pay|run|host|guest|whatsapp|menu|payment|bookings?)\b|[:\d]/i.test(
      s,
    )
  )
    return "The request doesn’t say whether this is needed.";
  return "";
}
// A full stop inside an address, link, amount or "Rs." does not end a sentence.
const sentence =
  /(?:https?:\/\/[^\s<>"']*[^\s<>"'.,;!?]|\b(?:Rs|approx)\.(?=\s*\d)|\.(?=[a-z\d_-])|[^.!?;\n])+[.!?]?/gi;
export function segments(source: string) {
  const out: { quote: string; at: number }[] = [];
  for (const m of source.matchAll(sentence)) {
    const clause = m[0];
    for (const k of clause.matchAll(
      /.+?(?=(?:(?<!\b(?:ideally|so|currently|yes|also|then)),\s*|\s+(?:and|but)\s+)(?=(?:we |i['’ ]|you |no |maybe |budget |launch |deadline |hosting |they ))|$)/gi,
    )) {
      const quote = k[0]
        .replace(/^(?:,\s*|\s+(?:and|but)\s+|[\s•*-])+/i, "")
        .replace(/[,\s]+$/, "");
      if (quote)
        out.push({ quote, at: m.index! + k.index! + k[0].indexOf(quote) });
    }
  }
  return out;
}
// Keep background in the original message without turning it into open work.
export function background(quote: string) {
  if (
    /^(?:please )?(?:call|mail|email|text|message|whatsapp|ping)(?: (?:at|on))? \[(?:phone|email|link)\]/i.test(
      mask(quote),
    )
  )
    return true;
  if (
    /^(?:please )?(?:mail|email|e-mail|call|text|message|whatsapp|reach|contact|ping|write to) (?:me|us)\b/i.test(
      quote,
    ) &&
    mask(quote) !== quote
  )
    return true;
  return /^(?:(?:hi|hello|hey)[, ]+)?(?:(?:i|we) (?:run|own|manage) (?!.*\b(?:and|need|want|must|should|require|would like|with|until|before|domain|hosting|cloudflare|\S+\.[a-z]{2,})\b)(?:an? |our |my )?[^.?!]{1,120}|(?:(?:i|we) )?(?:want|need|would like) (?:a |an )?(?:professional )?(?:website|site) for (?:my|our) [\w'’-]+(?: [\w'’-]+){0,2}|(?:can|could) you (?:please )?(?:tell|let) (?:me|us) (?:know )?what else you need(?: from (?:my side|our side|me|us))?|(?:(?:hi|hello|hey)[, ]+)?(?:i['’]?m|i am|this is|my name is) (?-i:[A-Z])[\w.]+(?: (?-i:[A-Z])[\w.]+)?|(?:and )?one more thing|(?:i|we) (?:can|will|could) (?:share|send) (?:those|them|these)(?: (?:with|to) you)?|(?:i was |we were )just (?:explaining|saying|describing)[^.?!]*)[.!?]*$/i.test(
    quote,
  );
}
// "We need a clinic website" names the job. It leaves nothing to clarify.
const justAWebsite =
  /^(?:(?:hi|hello|hey)[, ]+)?(?:(?:i|we)(?:['’]re| are|['’]m| am)? (?:need|want|would like|looking for|planning|require) )(?:an? |the |our |my )?(?:new )?(?:[\w'’-]+ ){0,3}(?:website|site|web ?site)[.!]*$/i;
// Words that ask for something. Without one, a sentence that fits no part of
// the brief is context. The review lists it, so nothing disappears silently.
const asks =
  /\b(need\w*|want\w*|must|should|would like|require\w*|please|add|include|exclude|make sure|ensure|able to|can you|could you|no|not|don['’]t|only|without|avoid)\b|\?/i;
const hesitation =
  /^(?:(?:we|i) (?:haven['’]t|have not) (?:really |fully )?decided|(?:we['’]re|i['’]m|we are|i am) (?:still )?not (?:completely |entirely |really |fully |100% )?(?:sure|certain)|(?:we|i) can discuss)\b[^.!?]*[.!]*$/i;
const asksPrice =
  /\bhow much\b.*\b(?:cost|charge|be)\b|\bwhat (?:would|will|do|is) .*\b(?:cost|charge|price|quote)\b/i;
const wish =
  "(?:(?:an?|the|any|no|some|online|customer|user|member|student|patient|photo|image|appointment|table|class|contact|product|live|upi|card|razorpay|stripe)\\s+)*(?:bookings?|appointments?|reservations?|payments?|orders?|ordering|checkout|cart|gallery|login(?: system)?|sign[ -]?in|registration|accounts?|newsletter|blog|contact form|reviews?|search|chat)\\b";
// "Bookings, login and a gallery" is three wishes. Each keeps the opening
// words, so "might" and "do not" still apply to every one.
function featureParts(quote: string) {
  const pieces = quote.split(
    RegExp(
      "(?:\\s*,\\s*(?:(?:and|or)\\s+)?|\\s+(?:and|or)\\s+)(?=" + wish + ")",
      "gi",
    ),
  );
  if (pieces.length < 2) return;
  const name = (p: string) => title("Features", p);
  let at = 0;
  let lead = "";
  const start = pieces[0].search(RegExp("\\b" + wish, "i"));
  if (start >= 0) lead = pieces[0].slice(0, start);
  else {
    // "We need 5 pages, a blog and login" opens with something else.
    const opening = pieces[0].match(
      /^.*?\b(?:need|want|would like|require|add|include)\s+/i,
    )?.[0];
    if (!opening || !patterns.Pages.test(pieces[0])) return;
    lead = opening;
    at = pieces.shift()!.length;
  }
  if (pieces.some((p) => name(p) === labels.Features)) return;
  const out: { part: string; offset: number }[] = [];
  for (const p of pieces) {
    const offset = quote.indexOf(p, at);
    at = offset + p.length;
    const last = out.at(-1);
    // "Cart and checkout" is one decision.
    if (last && name(last.part) === name(p)) {
      last.part += " and " + p;
      continue;
    }
    const own = (!out.length && start >= 0) || /^(?:no|not|without)\b/i.test(p);
    out.push({ part: (own ? p : lead + p).replace(/[,.\s]+$/, ""), offset });
  }
  return out.length > 1 || start < 0 ? out : undefined;
}
function classify(quote: string) {
  let areas = categories.filter((a) => patterns[a].test(quote));
  const has = (a: Area) => areas.includes(a);
  if (!areas.length && (selfService.test(quote) || audience.test(quote)))
    return ["Features"] as Area[];
  const drop = (a: Area) => {
    areas = areas.filter((x) => x !== a);
  };
  const supplying =
    /\b(provide[ds]?|providing|supply|supplied|send|sending|sent|given|shared?|deliver|prepare|write)\b/i.test(
      quote,
    );
  if (has("Content") && supplying) {
    if (!/\b(?:cost|budget|spend|inr|usd|eur|rupees|gbp)\b|[₹$€£]/i.test(quote))
      drop("Budget");
    if (!/\b(?:launch|go live|live by|website deadline)\b/i.test(quote))
      drop("Deadline");
  }
  if (
    has("Style") &&
    !supplying &&
    !/\b(?:text|copy|logo|assets?|content)\b/i.test(quote)
  )
    drop("Content");
  if (
    has("Features") &&
    /\bphoto gallery\b/i.test(quote) &&
    !patterns.Content.test(quote.replace(/photo gallery/gi, ""))
  )
    drop("Content");
  // "Seven pages: Home, Shop, Contact us" lists pages, not separate features.
  if (has("Pages") && /\bpages?\s*(?:\(|[:–—-])/i.test(quote)) drop("Features");
  if (selfService.test(quote)) {
    drop("Budget");
    drop("Content");
  }
  // "$49/mo" is what the client's customers pay, not the project budget.
  if (
    has("Budget") &&
    !/\b(?:budget|spend|afford|invest|quote)\b/i.test(quote) &&
    /\d\s*(?:\/|per\b|a\b|each\b)\s*(?:mo\b|month|yr\b|year|week|day|user|seat|person|student|member|class|session|item|head|plate)?|\b(?:plan|subscription|ticket|membership)\b/i.test(
      quote,
    )
  ) {
    drop("Budget");
    if (!areas.length) areas = ["Features"];
  }
  // "Search by price" is a feature. No amount is mentioned.
  if (
    has("Budget") &&
    areas.length > 1 &&
    !/\d/.test(quote) &&
    !/\b(?:budget|cost|spend|afford|quote|charge|expensive|cheap)\b/i.test(
      quote,
    )
  )
    drop("Budget");
  // "The site should load quickly" is about speed, not the launch date.
  if (
    has("Deadline") &&
    /\b(?:load|open|respond|run|work)s? (?:\w+ ){0,2}(?:quickly|fast)\b/i.test(
      quote,
    )
  ) {
    drop("Deadline");
    if (!areas.length) areas = ["Features"];
  }
  // "Launch with a WhatsApp button" gives no date, so it is about the button.
  if (
    has("Deadline") &&
    areas.length > 1 &&
    !day.test(normal(quote)) &&
    !/\b(?:deadline|go live|live by|due|by|before|asap|urgent(?:ly)?|quickly|soon|timeline)\b/i.test(
      quote,
    )
  )
    drop("Deadline");
  if (has("Features") && /\bat launch\b/i.test(quote) && !/\d/.test(quote))
    drop("Deadline");
  if (
    has("Content") &&
    /\bmenu text\b/i.test(quote) &&
    has("Features") &&
    !topic(quote)
  )
    drop("Features");
  if (
    has("Handover") &&
    /\b(?:(?:done|finished|complete|accepted|ready)|(?:accept|approve) (?:the|this|your) (?:site|website|work))\s+(?:when|once|if)\b/i.test(
      quote,
    )
  )
    return ["Handover"] as Area[];
  return areas;
}
const tidyNote = (s = "") => s.replace(/\s+/g, " ").trim().slice(0, 200);
// A suggested question may be sent to a client, so it must be one plain
// question without links or contact details.
function usable(q = "") {
  const text = tidyNote(q);
  return text.length > 8 && text.endsWith("?") && mask(text) === text
    ? text
    : "";
}
// AI can add an open point or doubt a confirmed one. It can never confirm.
function addSuggestions(
  source: string,
  items: Item[],
  suggestions: Suggestion[],
  reply: boolean,
) {
  const parts = segments(source);
  for (const s of suggestions) {
    const part = parts.find(({ quote }) => {
      const seen = mask(quote);
      return (
        seen === s.quote ||
        (s.quote.length > 7 && seen.includes(s.quote)) ||
        (seen.length > 7 && s.quote.includes(seen))
      );
    });
    if (!part || untrusted.test(part.quote) || s.area === "Other") continue;
    const end = part.at + part.quote.length;
    const here = items.filter((i) => i.at >= part.at && i.at < end);
    const same = here.filter((i) => i.area === s.area);
    const why = tidyNote(s.why);
    if (same.length) {
      // Doubt needs a reason that a person can judge.
      if (s.clear === false && why)
        for (const i of same)
          if (i.status === "Confirmed") {
            i.status = "Unclear";
            i.ai = "questioned";
            i.note = why;
            i.question = usable(s.question) || i.question;
          }
      continue;
    }
    // The rules already placed this sentence, so a second area is only noise.
    if (here.some((i) => i.area !== "Other")) continue;
    for (const i of here) items.splice(items.indexOf(i), 1);
    items.push({
      ...part,
      area: s.area,
      id: s.area + "-" + part.at,
      title: title(s.area, part.quote),
      text: part.quote,
      status: "Unclear",
      question: usable(s.question) || question(s.area, part.quote),
      ai: "found",
      note: why || "Our rules did not recognise this. Check it yourself.",
      reply,
    });
  }
  items.sort((a, b) => a.at - b.at);
}
// "I will buy hosting, and you will deploy it" is one agreement.
function joinClauses(source: string, items: Item[]) {
  for (let n = items.length - 1; n > 0; n--) {
    const a = items[n - 1],
      b = items[n];
    if (
      a.area === b.area &&
      ["Hosting", "Content", "Style"].includes(a.area) &&
      a.status === "Confirmed" &&
      b.status === "Confirmed" &&
      /^\s*,?\s*(?:and|but)?\s*$/i.test(
        source.slice(a.at + a.quote.length, b.at),
      ) &&
      !/[.!?\n]/.test(source.slice(a.at + a.quote.length - 1, b.at))
    ) {
      const quote = source.slice(a.at, b.at + b.quote.length);
      items.splice(n - 1, 2, { ...a, quote, text: quote });
    }
  }
}
const pageCount = (s: string) =>
  normal(s).match(/\b(\d+) (?:web ?)?(?:pages?|screens?)\b/)?.[1];
function namedPages(s: string) {
  const list =
    s.match(/\(([^)]+)\)/)?.[1] || s.match(/pages?\s*[:–—-]\s*([^.!?]+)/i)?.[1];
  if (!list || /\b(?:etc|and more|like|such as)\b/i.test(list)) return;
  const commas = list.split(/,\s*(?:and )?/i).filter(Boolean).length,
    all = list.split(/,\s*(?:and )?|\s+and\s+/i).filter(Boolean).length;
  // "Terms and Conditions" may be one page or two, so accept either count.
  return all > 1 ? [commas, all] : undefined;
}
// Two statements that cannot both be true become one question.
export function flagConflicts(items: Item[]): Item[] {
  const clash = new Map<Item, { note: string; question: string }>();
  const mark = (list: Item[], note: string, question: string) =>
    list.forEach((i) => clash.set(i, { note, question }));
  const agreed = (area: Area) =>
    items.filter((i) => i.area === area && safe(i) && i.quote);
  const both = (list: string[]) =>
    [...new Set(list)].join(" and ").replace(/[.]+$/, "");
  const budget = agreed("Budget");
  if (budget.length > 1 && budgetsDisagree(budget.map(wording))) {
    const said = both(
      budget.map(
        (i) =>
          wording(i).match(
            /(?:[₹$€£]\s?|\b(?:inr|usd|eur|gbp|rs\.?)\s?)?\d[\d,]*(?:\.\d+)?k?/i,
          )?.[0] || wording(i),
      ),
    );
    mark(
      budget,
      "The client gave different amounts: " + said + ".",
      "You mentioned " + said + ". Which one is the final budget?",
    );
  }
  const launch = agreed("Deadline");
  if (launch.length > 1 && datesDisagree(launch.map(wording))) {
    const said = both(
      launch.flatMap((i) => dates(wording(i))).map((d) => d.text),
    );
    mark(
      launch,
      "The client gave different dates: " + said + ".",
      "You mentioned " + said + ". Which one is the launch date?",
    );
  }
  const pages = agreed("Pages").filter((i) => pageCount(wording(i)));
  const counts = both(pages.map((i) => pageCount(wording(i))!));
  if (counts.includes(" and "))
    mark(
      pages,
      "The client gave different page counts: " + counts + ".",
      "You mentioned " +
        counts +
        " pages. How many do you need, and which ones?",
    );
  for (const i of pages) {
    const count = pageCount(wording(i))!,
      named = namedPages(wording(i));
    if (!clash.has(i) && named && !named.includes(+count))
      mark(
        [i],
        "The client asked for " +
          count +
          " pages but named " +
          named.at(-1) +
          ".",
        "You asked for " +
          count +
          " pages and named " +
          named.at(-1) +
          ". Which pages do you need?",
      );
  }
  const features = agreed("Features");
  for (const a of features)
    for (const b of features)
      if (
        a !== b &&
        a.title === b.title &&
        !clash.has(a) &&
        opposite(wording(a), wording(b))
      )
        mark(
          [a, b],
          "The client asked for this and also ruled it out.",
          "Do you want this or not: " + a.title.toLowerCase() + "?",
        );
  if (!clash.size) return items;
  return items.map((i) => {
    const found = clash.get(i);
    return found
      ? { ...i, status: "Unclear" as const, conflict: true, ...found }
      : i;
  });
}
// The person disagrees with AI, so the rules' own reading comes back.
export function dismissAi(items: Item[], item: Item, source: string) {
  if (item.ai === "questioned")
    return items.map((i) =>
      i === item
        ? {
            ...i,
            status: "Confirmed" as const,
            ai: undefined,
            note: undefined,
            question: question(i.area, wording(i)),
          }
        : i,
    );
  const rest = items.filter((i) => i !== item);
  const missing = rest.some((i) => i.area === item.area)
    ? undefined
    : read(source).find((i) => i.area === item.area && i.status === "Missing");
  return missing ? [...rest, missing] : rest;
}
export function read(
  source: string,
  suggestions: Suggestion[] = [],
  reply = false,
) {
  const items: Item[] = [];
  for (const { quote, at } of segments(source)) {
    if (
      untrusted.test(quote) ||
      (!/[a-z]{2}/i.test(quote) &&
        !(reply && /^[₹$€£]\s*\d[\d,.]*[.!]?$/.test(quote))) ||
      /^(?:hi|hello|thanks|thank you|ok|yes|looks good|sounds good|agreed|fine|great)[!. ]*$/i.test(
        quote,
      )
    )
      continue;
    if (background(quote)) continue;
    if (
      hesitation.test(quote) &&
      items.length &&
      /(?:,\s*|\bbut\s+)$/i.test(source.slice(0, at))
    ) {
      const start = source.slice(0, at).search(/[^.!?\n]*$/);
      for (let j = items.length - 1; j >= 0 && items[j].at >= start; j--)
        items[j].status = "Unclear";
      continue;
    }
    const areas = classify(quote);
    if (!areas.length && !reply && justAWebsite.test(quote)) continue;
    if (!areas.length && !reply && !asks.test(quote)) continue;
    const dateAnswer =
      reply &&
      /^\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}[.!]?$/i.test(
        quote,
      );
    if (dateAnswer && !areas.includes("Deadline")) areas.push("Deadline");
    if (!areas.length) areas.push("Other");

    if (
      areas[0] === "Other" &&
      /^(?:\[(?:phone|link|email)\][. ]*)+$/.test(mask(quote))
    )
      continue;
    for (const area of areas) {
      const status: Status =
        !!unclearReason(area, quote) ||
        (!patterns[area].test(quote) &&
          !(area === "Deadline" && dateAnswer) &&
          !(
            area === "Features" &&
            (selfService.test(quote) || audience.test(quote))
          ))
          ? "Unclear"
          : "Confirmed";
      const reason = unclearReason(area, quote);
      const parts = area === "Features" ? featureParts(quote) : undefined;
      for (const { part, offset } of parts || [{ part: "", offset: 0 }]) {
        const said = part || quote;
        items.push({
          area,
          quote,
          at,
          title: title(area, said),
          status,
          id: area + "-" + (at + offset),
          text: said,
          question: question(area, said),
          reply,
          ...(part ? { part, ...(reason ? { note: reason } : {}) } : {}),
        });
      }
    }
  }
  joinClauses(source, items);
  // "How much would it cost?" adds nothing once the client has named a budget.
  const priced = items.some(
    (i) => i.area === "Budget" && !asksPrice.test(i.quote),
  );
  const kept = items.filter(
    (i) => !(priced && i.area === "Budget" && asksPrice.test(i.quote)),
  );
  items.length = 0;
  items.push(...kept);
  addSuggestions(source, items, suggestions, reply);
  if (!reply) items.splice(0, items.length, ...flagConflicts(items));
  if (!reply)
    for (const area of categories.slice(0, 7))
      if (!items.some((i) => i.area === area))
        items.push({
          area,
          id: area,
          at: -1,
          status: "Missing",
          title: title(area, ""),
          text: "",
          quote: "",
          question: question(area, ""),
        });
  return items;
}
export function warning(i: Item) {
  return i.quote ? check(wording(i), i.text) : null;
}
// Sentences that the review left out, so that a person can check them.
export function leftover(source: string, items: Item[]) {
  return segments(source).filter(
    ({ quote, at }) =>
      /[a-z]{2}/i.test(quote) &&
      !/^(?:hi|hello|hey|dear|thanks|thank you|regards)\b[^.!?]{0,30}[,!. ]*$/i.test(
        quote,
      ) &&
      !items.some(
        (i) =>
          !i.reply &&
          i.at >= 0 &&
          i.at < at + quote.length &&
          i.at + i.quote.length > at,
      ),
  );
}
// "No" means nothing without its question, so the two travel together.
export function statement(i: Item) {
  const length = i.text.trim().split(/\s+/).length;
  return i.reply &&
    i.question &&
    !/\d/.test(i.text) &&
    (length === 1 || (length < 4 && !patterns[i.area].test(i.text)))
    ? i.question + " — " + i.text
    : i.text;
}
export function safe(i: Item) {
  return i.status === "Confirmed" && !warning(i) && !i.asked;
}
export function questions(items: Item[]) {
  const rank: Area[] = [
    "Features",
    "Budget",
    "Handover",
    "Pages",
    "Deadline",
    "Content",
    "Hosting",
    "Style",
    "Other",
  ];
  const open = items
    .filter((i) => !safe(i))
    .sort(
      (a, b) =>
        Number(!!b.asked) - Number(!!a.asked) ||
        rank.indexOf(a.area) - rank.indexOf(b.area),
    )
    .filter((i, j, l) => l.findIndex((x) => x.question === i.question) === j);
  // Seven at most. The client's own vague words are worth more than asking
  // about content or hosting that they never mentioned.
  while (open.length > 7) {
    const spare = open.findLastIndex(
      (i) =>
        !i.quote && !i.asked && (i.area === "Content" || i.area === "Hosting"),
    );
    open.splice(spare < 0 ? 7 : spare, 1);
  }
  return open;
}
export function tasks(items: Item[]) {
  return items
    .filter(safe)
    .flatMap((i) => {
      const pages =
        i.area === "Pages"
          ? i.text.match(/\(([^)]+)\)/)?.[1] ||
            i.text.match(/pages?\s*[:–—-]\s*([^.!?]+)/i)?.[1]
          : undefined;
      const names = pages
        ?.split(/,\s*(?:and )?|\s+and\s+/i)
        .map((t) => t.trim())
        .filter(Boolean);
      const list =
        names &&
        names.length > 1 &&
        !negatives.test(i.text) &&
        names.length === Number(normal(i.text).match(/\b(\d+) pages/)?.[1])
          ? names.map((t) => t + " page")
          : [statement(i)];
      return list.map((text) => ({
        id: i.id + ":" + text,
        text,
        area: i.area,
        source: i,
      }));
    })
    .filter((t, j, l) => l.findIndex((x) => x.text === t.text) === j);
}
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Bug reports and changes to a finished product do not fit this checklist.
export const existingProduct = (source: string) =>
  /\b(?:bug|crash(?:es|ed|ing)?|error|broken|(?:not|n['’]t|stopped) work(?:ing)?|fails?|failing|steps to reproduce|regression|feature request|existing (?:app|site|website|product))\b/i.test(
    source,
  ) &&
  !/\b(?:new|need|want|build|create|make) (?:\w+ ){0,4}(?:website|site)\b/i.test(
    source,
  );
export function exportBrief(name: string, items: Item[]) {
  return [
    name,
    ...items.flatMap((i) => [
      safe(i)
        ? "Confirmed · " + i.title + " — " + capital(statement(i))
        : "To be confirmed · " +
          i.title +
          (i.quote ? " — " + capital(wording(i)) : ""),
      i.idea ? "Proposed by us · " + i.idea : "",
    ]),
    ...questions(items).map((i) => "Ask the client · " + i.question),
  ]
    .filter(Boolean)
    .join("\n");
}
export function audit(items: Item[], draft: string) {
  const expected = [...new Set(items.filter(safe).map(statement))].map(
    (text) => ({ text, parts: segments(text).map((s) => s.quote) }),
  );
  // Whole lines first: a question and its short answer stay one statement.
  const found = new Set<string>();
  let rest = draft;
  for (const { text } of expected)
    if (text && text.includes(" — ") && rest.includes(text)) {
      found.add(text);
      rest = rest.replace(text, "\n");
    }
  const actual = segments(rest).map((s) => s.quote);
  return {
    missing: expected
      .filter(
        ({ text, parts }) =>
          !found.has(text) &&
          !parts.every((p) => actual.some((s) => !check(p, s))),
      )
      .map(({ text }) => text),
    extra: actual.filter(
      (s) => !expected.some(({ parts }) => parts.some((p) => !check(p, s))),
    ),
  };
}
