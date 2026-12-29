import type { Item } from "./agreement";
import type { VersionSnapshot } from "./board";
import { readable } from "./readable";
import { MONTHS } from "./signals";
import { lowerFirst } from "./text";

export interface Alert {
  kind: "Added"|"Unconfirmed"|"Reversed"|"Missing"|"Missing exclusion"|"Responsibility"|"Changed detail";
  issue: string; line: string; source: Item | undefined;
}
const NAMES=["january","february","march","april","may","june","july","august","september","october","november","december"];
/** Every way of writing one date becomes "20 march 2027". Numbers read day first unless that is impossible. */
const day=(d:string,m:string,y?:string)=>{
  const at=/^\d/.test(m)?+m-1:NAMES.findIndex(name=>name.startsWith(m.slice(0,3).toLowerCase()));
  return NAMES[at]&&+d>0&&+d<32?`${+d} ${NAMES[at]}${y?" "+(y.length===2?"20"+y:y):""}`:null;
};
const dates=(s:string)=>s
  .replace(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g,(all,y,m,d)=>day(d,m,y)??all)
  .replace(/\b(\d{1,2})([-/.])(\d{1,2})\2(20\d{2}|\d{2})\b/g,(all,a,_,b,y)=>(+b>12?day(b,a,y):day(a,b,y))??all)
  .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)?[ -](${MONTHS})\\b(?:[ ,-]+(20\\d{2}))?`,"gi"),(all,d,m,y)=>day(d,m,y)??all)
  .replace(new RegExp(`\\b(${MONTHS}) (\\d{1,2})(?:st|nd|rd|th)?\\b(?![:.]\\d| ?(?:am|pm)\\b)(?:[ ,]+(20\\d{2}))?`,"gi"),(all,m,d,y)=>day(d,m,y)??all);
const round=(n:string,by:number)=>String(Math.round(Number(n)*by));
/** Every line is compared with every card, so each text is worked out once. Without this a long quote freezes the page. */
function once<T>(work:(s:string)=>T) {
  const known=new Map<string,T>();
  return (s:string):T=>{
    if(!known.has(s)) { if(known.size>4000)known.clear(); known.set(s,work(s)); }
    return known.get(s)!;
  };
}
const normal=once(s=>dates(s.toLowerCase())
  .replace(/’/g,"'").replace(/\bcheck[ -]out\b/g,"checkout").replace(/\b(?:sign|log)[ -]?in\b/g,"login").replace(/\bsign[ -]?up\b/g,"signup")
  .replace(/\bvisiting (?=cards?\b)/g,"business ").replace(/\btime ?tables?\b/g,"schedule").replace(/\bvoice[ -]?overs?\b/g,"voiceover")
  .replace(/\b(?:photographs?|pictures?|images?|photography)\b/g,"photos")
  .replace(/\b(?:bookings?|reservations?)\b/g,"booking").replace(/\be[- ]commerce\b/g,"shop")
  .replace(/\b(?:copywriting|copy|content)\b/g,"text").replace(/\bcash[- ]only\b|\bonly cash\b/g,"cash only")
  // What a visitor can do is the same promise as the feature: "customers can order online".
  .replace(/\b(?:(?:place|take|accept|receive)(?: an?| their| your)? )?(?:online orders?|order(?:s|ing)? online)\b|\b(?:place|take|accept|receive)(?: an?| their| your)? orders?\b/g,"online ordering")
  .replace(/\b(?:(?:take|accept|receive|make) )?(?:online payments?|pay(?:s|ing|ments?)? online)\b|\b(?:take|accept|receive) payments?\b/g,"online payments")
  .replace(/\bbook(?:s|ing)? online\b/g,"online booking")
  .replace(/\b(?:e|i)nquiry form\b|\bcontact us form\b|\bget in touch form\b/g,"contact form")
  .replace(/(\d),(?=\d)/g,"$1")
  .replace(/\b(\d+(?:\.\d+)?) ?k\b/g,(_,n)=>round(n,1000)).replace(/\b(\d+(?:\.\d+)?) ?(?:lakhs?|lacs?)\b/g,(_,n)=>round(n,100000))
  .replace(/(?:\brs\.?|\binr|₹) ?(?=\d)/g,"₹")
  .replace(/(?<!₹)\b(\d+(?:\.\d+)?) ?(?:rupees?|rs|inr)\b/g,"₹$1").replace(/\busd ?(?=\d)/g,"$").replace(/(?<!\$)\b(\d+(?:\.\d+)?) ?(?:dollars?|usd)\b/g,"$$$1")
  .replace(/\bbook(?:s|ing)?(?= (?:[\p{L}]+ ){0,3}online\b)/gu,"booking"));
const words=once(s=>normal(s).match(/[\p{L}\p{N}]+/gu)?.map(x=>x.length>4?x.replace(/s$/,""):x)??[]);
const skip=/^(?:the|your|a|an|and|of|for|our|is|with|in|to|by|page|site|website|maybe|optional|later|new|need|we|will|design|create|build|provide|send|from|at|ready|launch|budget|price|cost|next|year|want|only|client|make|add|include|no|not|online|people|customer|visitor|user|guest|someone|someday|may|might|could|would|can|like|also|have|get|able|it|us|you|i|me|my|they|them|their|work|service|sell|buy|offer|show|display|use|take|accept)$/;
const keys=once(s=>words(s).filter(w=>!skip.test(w)));
const topics=/\b(?:checkout|cash only|shopping cart|cart|online (?:ordering|payments?)|payment gateway|ordering|booking|(?<!\b(?:on|upon|after|before|at|final) )delivery(?!:| (?:date|time|by|on|within|in \d))|login|accounts?|blog|hosting|seo|maintenance|support|analytics|newsletter|live chat|dashboard|whatsapp|maps?|gallery|contact form|logo|packaging|printing|flyers?|posters?|voiceover|narration|subtitles?|captions?|music|drone shots?|animation|revisions?|translations?|refunds?|discounts?|rush delivery|mobile app|domain|training|shipping|unlimited \w+|photos|videos?|text|footage|scripts?|(?:(?:android|ios|iphone|mobile|phone|native) )?apps?|chat ?bots?|social media|(?:(?:google|facebook|instagram) )?ads|advertising|email (?:marketing|campaigns?)|business cards?|brochures?|crm)\b/gi;
const soft=/\b(?:maybe|may|might|could|possibly|optional|later|if|pending|subject to|tbc|tbd|consider|perhaps|unsure|undecided|shayad|not (?:yet )?(?:decided|agreed|confirmed|settled)|separately|separate (?:quote|project|cost)|(?<!\bno )(?:extra|additional) (?:cost|charge|fee)|on request|add[- ]ons?|phase (?:2|two)|second phase|down the (?:line|road)|another time|some other time|at (?:a later (?:date|stage|point)|some point)|(?:in|for) (?:the )?future|some ?day|still (?:open|to)|open (?:points?|items?|questions?)|on hold|can wait|under discussion|to (?:be )?(?:decided?|discuss(?:ed)?|confirm(?:ed)?|agreed?|settled?)|needs? (?:your |a )?(?:decision|answer|confirmation))\b|\?/i;
/** "By 12 May" is a date, not a maybe. */
const unsure=(s:string)=>soft.test(s.replace(/\d may\b|\b(?:by|in|before|until|from|early|late|mid|end of) may\b/g,""));
const negative=/\b(?:no|without|excluding|excluded|exclude|exclusions?|not|won't|don't|out of scope|isn't|aren't|never|skip|nahi|left out|leav(?:e|ing) out|omit(?:ted)?)\b/i;
/** "SEO at no extra cost" promises SEO. */
const freeOf=/\b(?:at )?no (?:(?:extra|additional|added|further|hidden) )?(?:cost|charge|fee|price)s?\b|\bno (?:problem|worries|later than|more than|less than)\b|\bnot only\b/g;
const denies=(s:string)=>negative.test(s.replace(freeOf," "));
const ours=/\b(?:we|i|our team|our studio|the agency)(?:'ll| will| shall| can| would| are going to)? (?:also )?(?:shoot|take|write|supply|provide|send|produce|create|record|film|source|handle|prepare|design|deliver|arrange|organi[sz]e|capture|cover|look after|take care of|sort out)\b|\bby (?:us|me)\b|\b(?:our|my) (?:own |in-house )?(?:photographer|videographer|designer|writer|copywriter|illustrator|editor|crew)\b|\b(?:our|my) (?:[\w-]+ ){1,2}(?:will|can|is going to) (?:also )?(?:shoot|take|write|supply|provide|send|produce|create|record|film|source|handle|prepare|design|deliver|arrange|do)\b/i;
const theirs=/\b(?:you|client|your team)(?:'ll| will| shall| can| to| must)? (?:shoot|take|write|supply|provide|send|share|give|upload|produce|create|record|source|handle|prepare|design|deliver|build|develop)\b|\bby (?:you|the client)\b|^(?:please|kindly) (?:also )?(?:send|share|provide|supply|give|email|upload)\b|\b(?:need(?:ed)?|required|comes?) from (?:you|the client|your side)\b|^from (?:you|the client|your side)\b|\b(?:client|your)(?:'s)? (?:responsibilit(?:y|ies)|inputs?|to-?dos?)\b/i;
/** "Could you send the photos?" asks for them. It leaves nothing open. */
const requests=/^(?:(?:and|also|so) )?(?:could|can|would|will) you (?:(?:please|also|kindly) )*(?:send|share|provide|supply|give|email|upload|whatsapp|bring)\b/i;
/** In a Hinglish quote "aap" is the client: "Dish list aap bhejenge". */
const toClient=/(?<![\p{L}\p{M}])(?:aap|aapki|aapke|aapko|tum|tumhe|आप|आपकी|आपके|आपको)(?![\p{L}\p{M}])/iu;
/** What the freelancer says they are giving, as a heading or a line. */
const given=/^(?:what(?:'s| is) )?(?:included|includes|inclusions|deliverables)\b|\b(?:is|are) included\b/;
/** "A photo gallery" is a gallery. It says nothing about who takes the photos. */
const holder=/\b(?:photos?|videos?|text) (?=(?:gallery|galleries|page|section|albums?|slider|grid|wall|carousel|slideshow)\b)/g;
const describes=/^(?:weekly|simple|full|clean|nice|modern|basic|clear|easy|good|beautiful|responsive|dedicated|separate|working|proper|small|short)$/;
/** "Logo for our tea brand" is about the logo. The rest only describes it. */
const core=(title:string)=>title.replace(/(?<=\S)\s+(?:for|of|from|to|that|which|where|showing|so|by|in|on)\b.*$/i,"");
function matches(c:Item,s:string,all:Item[]=[]) {
  const w=words(c.column==="provides"?normal(s).replace(holder,""):s);
  const terms=keys(c.title);
  if(!terms.length)return normal(s).includes(normal(c.title));
  if(terms.every(t=>w.includes(t)))return true;
  if(!c.task||/ with /i.test(c.title))return false;
  const main=keys(core(c.title)), last=main[main.length-1];
  if(!last)return false;
  if(main.every(t=>w.includes(t)))return true;
  // "The timetable" is the class timetable, if the board has no other. "An order form" is not the contact form.
  if(/^\d/.test(last)||all.some(d=>d.id!==c.id&&d.label!=="missing"&&keys(d.title).includes(last)))return false;
  return w.some((word,i)=>word===last&&(!i||skip.test(w[i-1])||describes.test(w[i-1])||main.includes(w[i-1])));
}
/** The agreed date, with or without the year. A different year is a different date. */
const DATE=new RegExp(`(\\d{1,2} (?:${NAMES.join("|")}))(?: (20\\d{2}))?`);
function sameDate(c:Item,s:string) {
  const [,date,year]=DATE.exec(normal(c.title))??[];
  const said=date&&new RegExp(`(?<!\\d)${date}(?: (20\\d{2}))?`).exec(s);
  return Boolean(said&&(!said[1]||!year||said[1]===year));
}
/** Headings people write above a list without a colon. */
const heads=/^(?:(?:what(?:'s| is)|everything) )?(?:not )?included$|^(?:inclusions?|exclusions?|excluded|not (?:covered|part of (?:this|the) (?:quote|project))|out of scope|deliverables|scope(?: of work)?|optional(?: extras?)?|extras|open (?:points?|questions?|items?)|(?:still )?to (?:be )?(?:decided?|confirm(?:ed)?|discuss(?:ed)?)|(?:what )?(?:i|we)(?:'ll)? (?:will )?(?:need|do|build|provide|deliver)(?: from you)?|(?:needed )?from (?:you|the client)|(?:you|(?:the )?client)(?:'ll)? (?:will |to )?(?:provides?|suppl(?:y|ies)|sends?|shares?))$/;
const speaks=(s:string)=>unsure(s)||denies(s)||theirs.test(s)||ours.test(s)||given.test(s);
const bullet=/^(?:[-*\u2022\u00b7\u25aa\u25cf\u2013]|\(?\d{1,2}[.)](?=\s))\s*/;
/** "If you want ordering, we'll quote it" offers something. "Once you approve" and "when the site goes live" still promise it. */
const offers=/^(?:(?:if|in case|unless|subject to|depending on)\b|should you\b|(?:once|when(?:ever)?) you(?:'ve| have|'re| are|'d| would)? (?:decided?|choose|chosen|want|need|know|pick|settled?|like)\b)/;
const agrees=/^(?:if|once|when) (?:you(?:'re| are|'ve| have)? (?:happy|ok(?:ay)?|approved?|agreed?|accept(?:ed)?|confirm(?:ed)?|sign(?:ed)?|paid|pay|like (?:it|this|the)|(?:any )?questions?)|(?:this|that|it|everything|all)\b.*\b(?:good|fine|ok(?:ay)?|works?|suits?|right)\b)/;
function read(draft:string) {
  let heading="", listed=false, bullets=false;
  const rows=readable(draft).text.split("\n").map(raw=>raw.trim());
  const typed=draft.split(/\r?\n/).map(raw=>raw.trim());
  /** The rules read plain English. A warning quotes the line as it was typed. */
  const asTyped=(line:string,at:number)=>draft.includes(line)||typed.length!==rows.length?line:typed[at];
  return rows.flatMap((text,at)=>{
    if(!text) { if(listed)heading=""; return []; }
    const next=rows.slice(at+1).find(Boolean)??"";
    // "2. Exclusions" above bullets is a heading with a number, not an item.
    const numbered=/^\(?\d{1,2}[.)]\s+/.exec(text)?.[0]??"";
    if(numbered&&bullet.test(next)&&!/^\(?\d/.test(next))text=text.slice(numbered.length);
    const marked=bullet.test(text);
    const [,lead,rest]=/^([^:.!?]{2,60}):(?!\d)\s*(.*)$/.exec(text)??[];
    // "Not included" on its own line speaks for the list under it, the same as "Not included:".
    // "Gallery page" above its own bullets is still the gallery page.
    const bare=lead===undefined&&!marked&&!/[.!?,;]$/.test(text)&&text.length<60&&(heads.test(normal(text))||(bullet.test(next)&&text.split(/\s+/).length<8&&speaks(normal(text))&&!normal(text).match(topics)));
    if(bare) { heading=normal(text); listed=false; bullets=bullet.test(next); return []; }
    if(lead!==undefined) {
      heading=normal(lead);
      listed=Boolean(rest);
      bullets=!rest&&bullet.test(next);
    } else {
      // A sentence after the last bullet is no longer part of the list.
      if(bullets&&!marked)heading="";
      listed=true;
    }
    const under=heading;
    if(rest)heading="";
    if(lead!==undefined&&!rest)return speaks(under)||heads.test(under)?[]:[{line:asTyped(lead,at),s:under,under:"",offered:false}];
    return text.replace(/\b(rs)\. ?(?=\d)/gi,"$1 ").replace(new RegExp(`\\b((?:${MONTHS}) \\d{1,2}(?:st|nd|rd|th)?),(?= ?20\\d{2})`,"gi"),"$1").replace(/\b(?:with no|without)\b/gi,"; no")
      .split(/[;!]+|(?<!\d)\.|\.(?!\d)|(?<=\?)\s+/).flatMap(sentence=>{
        const parts=sentence.split(/,(?!\d)|\s+(?:but|and (?=(?:we|i|you|no|without|the client)\b))\s+/i).map(x=>x.trim()).filter(Boolean).map(line=>({line,s:normal(line)}));
        const offered=parts.some(({s})=>offers.test(s)&&!agrees.test(s));
        return parts.map(part=>({...part,line:asTyped(part.line,at),under,offered}));
      });
  });
}
/** "Promo video with subtitles" may be quoted as two lines. */
const parts=(c:Item)=>{
  const split=c.title.split(/ (?:with|and) |, /i).filter(part=>keys(part).length);
  return split.length>1?split.map(title=>({...c,title})):[];
};
/** "We'll start on Monday" and "I'll send a first draft" are how the work goes, not more of it. */
const routine=new RegExp([
  "\\b(?:start|begin|kick (?:things )?off|get (?:started|going|back)|be in touch|keep you|let you know|look forward|wait|reply|respond|discuss|talk|chat|meet|catch up|be (?:happy|glad|delighted|ready|done|finished|live|online))\\b",
  "\\b(?:send|share|show|email|mail)\\b.*\\b(?:versions?|previews?|links?|mock-?ups?|designs?|proofs?)\\b",
  "\\b(?:send|share|show|email|mail|deliver|provide|give|have|prepare|raise|issue|finali[sz]e|agree|confirm|review|quote|revise)\\b.*\\b(?:drafts?|invoices?|quotes?|quotation|estimates?|proposals?|contracts?|agreements?|updates?|progress|questions|timelines?|it|them|this|that|everything)\\b",
].join("|"),"i");
export function checkOutgoing(v:VersionSnapshot, draft:string):Alert[] {
  if (!draft.trim()) return [];
  const lines=read(draft).map(({line,s,under,offered})=>({line,s,offered,open:!requests.test(s)&&(unsure(s)||unsure(under)),no:denies(s)||denies(under),
    byUs:!toClient.test(s)&&(ours.test(s)||ours.test(under)),byThem:toClient.test(s)||requests.test(s)||theirs.test(s)||theirs.test(under),given:given.test(s)||given.test(under)}));
  // "You send the menu text" is about the text. It does not promise the menu page. Nor does "photos for the gallery" promise the gallery.
  const about=(c:Item,l:(typeof lines)[number])=>{
    if(!matches(c,l.s,v.items))return false;
    if(c.task&&l.byThem&&v.items.some(d=>d.column==="provides"&&matches(d,l.s)))return false;
    const own=keys(c.title), said=words(l.s);
    const wider=l.byThem?v.items.filter(d=>d.column==="provides"&&keys(d.title).length>own.length&&own.every(k=>keys(d.title).includes(k))&&matches(d,l.s)).length:0;
    return !wider||own.some(k=>said.filter(w=>w===k).length>wider);
  };
  const out:Alert[]=[];
  const flag=(kind:Alert["kind"],issue:string,source?:Item,line="")=>{
    if(!out.some(x=>x.kind===kind&&x.issue===issue&&x.source?.id===source?.id))out.push({kind,issue,source,line});
  };
  for(const c of v.items) {
    let hits=lines.filter(l=>c.topic==="deadline"&&DATE.test(normal(c.title))?sameDate(c,l.s):about(c,l));
    if(!hits.length&&c.column!=="ask") {
      const each=parts(c).map(part=>lines.filter(l=>matches(part,l.s)));
      if(each.length&&each.every(found=>found.length))hits=each.flat();
    }
    const firm=hits.filter(l=>!l.open);
    if(c.column==="ask") {
      // "Ordering isn't part of this quote" and "if you want ordering, we'll quote it" promise nothing.
      const promised=firm.find(l=>!l.offered&&l.no===denies(normal(c.title)));
      if(promised && c.label!=="missing")flag("Unconfirmed",c.title.replace(/, maybe(?: later)?$/,"")+" is still open.",c,promised.line);
      continue;
    }
    if(!firm.length) {
      if(c.column==="excluded")flag("Missing exclusion","Restate the exclusion for "+lowerFirst(c.title).replace(/^no /,"")+".",c);
      else if(c.task||c.column==="provides"||["budget","deadline"].includes(c.topic))
        flag("Missing","Include the agreed "+lowerFirst(c.title)+".",c,hits[0]?.line??(c.topic==="deadline"?lines.find(l=>DATE.test(l.s))?.line:undefined));
      continue;
    }
    for(const {line,s,no,byUs,byThem,given:ourList} of firm) {
      if(no!==(c.column==="excluded" || denies(normal(c.title)))) {
        flag("Reversed","The draft reverses what was agreed about "+lowerFirst(c.title).replace(/^no /,"")+".",c,line);
      } else if((c.column==="provides"&&(byUs||(ourList&&!byThem&&!/\b(?:your|you)\b/.test(s))||(/\b(?:photography|photo shoot|copywriting)\b/i.test(line)&&/\b(?:include[ds]?|with|we|our)\b/i.test(line)&&!byThem)))||(c.task&&byThem)) {
        flag("Responsibility","Check who supplies "+lowerFirst(c.title)+".",c,line);
      }
    }
  }
  const sums=lines.flatMap(l=>[...l.s.matchAll(/₹\s*(\d+(?:\.\d+)?)|[$£€]\s*(\d+(?:\.\d+)?)/g)].map(m=>Number(m[1]??m[2])));
  for(const {s,line,open,no,offered} of lines) {
    if(open||no||offered) continue;
    const terms=s.match(topics)??[];
    for(const term of terms) {
      const candidates=v.items.filter(c=>keys(term).every(k=>words(c.title).includes(k)));
      if(candidates.some(c=>c.column!=="ask" && (matches(c,s,v.items)||parts(c).some(part=>matches(part,s))) && (term!=="cash only"||normal(c.title).includes(term))))continue;
      const related=candidates.find(c=>c.column==="ask")??candidates[0];
      if(related && out.some(x=>x.source===related && x.line===line))continue;
      const anchor=(related?.quotes.length?related:undefined)??v.items.find(c=>c.quotes.length&&/cash|checkout|cart|payment|ordering/.test(term)&&/pay|order|menu|shop|cart|checkout/i.test(c.title))
        ??v.items.find(c=>c.task && matches(c,s))??v.items.find(c=>c.task)??v.items.find(c=>c.quotes.length);
      flag(related?"Unconfirmed":"Added","No firm agreement for “"+term+"”.",anchor,line);
    }
    if(!terms.length && /\b(?:we(?:'ll| will)|i(?:'ll| will)|includes?|promise|guarantee|additionally|comes? with|throw(?:ing|n)? in|for free|free of charge|complimentary|bonus|also get)\b/i.test(s)
      && !routine.test(s) && !v.items.some(c=>matches(c,s,v.items)))flag("Added","Check this extra commitment.",v.items.find(c=>c.task),line);
    const amount=s.match(/(?:[$£₹€]|rs\.?|inr|usd)\s*\d+(?:\.\d+)?/i)?.[0];
    if(amount){
      const budget=v.items.find(c=>c.topic==="budget"&&c.column==="confirmed");
      const price=/([\u20b9$\u00a3\u20ac]|rs\.?|inr|usd)\s*(\d+(?:\.\d+)?)/i.exec(normal(budget?.title??""));
      const money=(text:string)=>text.replace(/\s/g,"").replace(/^(rs\.?|inr)/i,"\u20b9").replace(/^usd/i,"$");
      // "₹27,500 now and ₹27,500 at launch" adds up to the agreed ₹55,000.
      const agreed=Number(price?.[2]), rest=sums.filter(n=>n!==agreed);
      if(price&&rest.length>1&&rest.reduce((a,b)=>a+b,0)===agreed)continue;
      // With no agreed price, one warning about the total is enough. An itemised quote would raise one for every line.
      if(!price&&Number(/\d+(?:\.\d+)?/.exec(amount)?.[0])<Math.max(...sums))continue;
      if(!price||money(price[0])!==money(amount))
        flag(budget?"Changed detail":"Added","Check the quoted amount "+amount+".",budget??v.items.find(c=>c.task)??v.items.find(c=>c.quotes.length),line);
    }
  }
  return out;
}
