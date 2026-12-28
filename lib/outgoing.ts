import type { Item } from "./agreement";
import type { VersionSnapshot } from "./board";
import { readable } from "./readable";
import { MONTHS } from "./signals";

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
const normal=(s:string)=>dates(s.toLowerCase())
  .replace(/’/g,"'").replace(/\bcheck[ -]out\b/g,"checkout").replace(/\b(?:sign|log)[ -]?in\b/g,"login")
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
  .replace(/\bbook(?:s|ing)?(?= (?:[\p{L}]+ ){0,3}online\b)/gu,"booking");
const words=(s:string)=>normal(s).match(/[\p{L}\p{N}]+/gu)?.map(x=>x.length>4?x.replace(/s$/,""):x)??[];
const skip=/^(?:the|your|a|an|and|of|for|our|is|with|in|to|by|page|site|website|maybe|optional|later|new|need|we|will|design|create|build|provide|send|from|at|ready|launch|budget|price|cost|next|year|want|only|client|make|add|include|no|not|online|people|customer|visitor|user|guest|someone|someday|may|might|could|would|can|like|also|have|get|able|it|us|you|i|me|my|they|them|their)$/;
const keys=(s:string)=>words(s).filter(w=>!skip.test(w));
const topics=/\b(?:checkout|cash only|shopping cart|cart|online (?:ordering|payments?)|payment gateway|ordering|booking|delivery(?!:| (?:date|time|by|on|within|in \d))|login|accounts?|blog|hosting|seo|maintenance|support|analytics|newsletter|live chat|dashboard|whatsapp|maps?|gallery|contact form|logo|packaging|printing|flyers?|posters?|voiceover|narration|subtitles?|captions?|music|drone shots?|animation|revisions?|translations?|refunds?|discounts?|rush delivery|mobile app|domain|training|shipping|unlimited \w+|photos|videos?|text|footage|scripts?)\b/gi;
const soft=/\b(?:maybe|may|might|could|possibly|optional|later|if|pending|subject to|tbc|tbd|consider|perhaps|unsure|undecided|shayad|not (?:yet )?(?:decided|agreed|confirmed|settled)|still (?:open|to)|open (?:points?|items?|questions?)|on hold|can wait|under discussion|to (?:be )?(?:decided?|discuss(?:ed)?|confirm(?:ed)?|agreed?|settled?)|needs? (?:your |a )?(?:decision|answer|confirmation))\b|\?/i;
/** "By 12 May" is a date, not a maybe. */
const unsure=(s:string)=>soft.test(s.replace(/\d may\b|\b(?:by|in|before|until|from|early|late|mid|end of) may\b/g,""));
const negative=/\b(?:no|without|excluding|excluded|exclude|exclusions?|not|won't|don't|out of scope|isn't|aren't|never|skip|nahi)\b/i;
const ours=/\b(?:we|i|our team|our studio|the agency)(?:'ll| will| shall| can| would| are going to)? (?:also )?(?:shoot|take|write|supply|provide|send|produce|create|record|film|source|handle|prepare|design|deliver)\b|\bby (?:us|me)\b/i;
const theirs=/\b(?:you|client|your team)(?:'ll| will| shall| can| to| must)? (?:shoot|take|write|supply|provide|send|share|give|upload|produce|create|record|source|handle|prepare|design|deliver)\b|\bby (?:you|the client)\b/i;
function matches(c:Item,s:string) {
  const terms=keys(c.title);
  const w=words(s);
  return terms.length ? terms.every(t=>w.includes(t)) : normal(s).includes(normal(c.title));
}
/** The agreed date, with or without the year. A different year is a different date. */
const DATE=new RegExp(`(\\d{1,2} (?:${NAMES.join("|")}))(?: (20\\d{2}))?`);
function sameDate(c:Item,s:string) {
  const [,date,year]=DATE.exec(normal(c.title))??[];
  const said=date&&new RegExp(`(?<!\\d)${date}(?: (20\\d{2}))?`).exec(s);
  return Boolean(said&&(!said[1]||!year||said[1]===year));
}
/** A heading such as "Not included:" or "To decide:" speaks for everything listed under it. */
const speaks=(s:string)=>unsure(s)||negative.test(s)||theirs.test(s)||ours.test(s);
function read(draft:string) {
  let heading="", listed=false;
  return readable(draft).text.split("\n").flatMap(raw=>{
    const text=raw.trim();
    if(!text) { if(listed)heading=""; return []; }
    const [,lead,rest]=/^([^:.!?]{2,60}):(?!\d)\s*(.*)$/.exec(text)??[];
    if(lead!==undefined) {
      heading=speaks(normal(lead))?normal(lead):"";
      listed=Boolean(rest);
    } else listed=true;
    const under=heading;
    if(rest)heading="";
    if(lead!==undefined&&!rest)return [];
    return text.replace(/\b(rs)\. ?(?=\d)/gi,"$1 ").replace(new RegExp(`\\b((?:${MONTHS}) \\d{1,2}(?:st|nd|rd|th)?),(?= ?20\\d{2})`,"gi"),"$1").replace(/\b(?:with no|without)\b/gi,"; no")
      .split(/[;!]+|(?<!\d)\.|\.(?!\d)|,(?!\d)|\s+(?:but|and (?=(?:we|i|you|no|without|the client)\b))\s+/i)
      .map(x=>x.trim()).filter(Boolean).map(line=>({line,s:normal(line),under}));
  });
}
/** "Promo video with subtitles" may be quoted as two lines. */
const parts=(c:Item)=>{
  const split=c.title.split(/ (?:with|and) |, /i).filter(part=>keys(part).length);
  return split.length>1?split.map(title=>({...c,title})):[];
};
export function checkOutgoing(v:VersionSnapshot, draft:string):Alert[] {
  if (!draft.trim()) return [];
  const lines=read(draft).map(({line,s,under})=>({line,s,open:unsure(s)||unsure(under),no:negative.test(s)||negative.test(under),
    byUs:ours.test(s)||ours.test(under),byThem:theirs.test(s)||theirs.test(under)}));
  // "You send the menu text" is about the text. It does not promise the menu page.
  const about=(c:Item,l:(typeof lines)[number])=>{
    if(!matches(c,l.s))return false;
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
      if(firm.length && c.label!=="missing")flag("Unconfirmed",c.title+" is still open.",c,firm[0].line);
      continue;
    }
    if(!firm.length) {
      if(c.column==="excluded")flag("Missing exclusion","Restate the exclusion for "+c.title+".",c);
      else if(c.task||c.column==="provides"||["budget","deadline"].includes(c.topic))
        flag("Missing","Include the agreed "+c.title+".",c,hits[0]?.line);
      continue;
    }
    for(const {line,no,byUs,byThem} of firm) {
      if(no!==(c.column==="excluded" || negative.test(normal(c.title)))) {
        flag("Reversed","The draft reverses "+c.title+".",c,line);
      } else if((c.column==="provides"&&(byUs||(/\b(?:photography|photo shoot|copywriting)\b/i.test(line)&&/\b(?:include[ds]?|with|we|our)\b/i.test(line)&&!byThem)))||(c.task&&byThem)) {
        flag("Responsibility","Check who supplies "+c.title+".",c,line);
      }
    }
  }
  for(const {s,line,open,no} of lines) {
    if(open||no) continue;
    const terms=s.match(topics)??[];
    for(const term of terms) {
      const candidates=v.items.filter(c=>keys(term).every(k=>words(c.title).includes(k)));
      if(candidates.some(c=>c.column!=="ask" && (matches(c,s)||parts(c).some(part=>matches(part,s))) && (term!=="cash only"||normal(c.title).includes(term))))continue;
      const related=candidates.find(c=>c.column==="ask")??candidates[0];
      if(related && out.some(x=>x.source===related && x.line===line))continue;
      const anchor=(related?.quotes.length?related:undefined)??v.items.find(c=>c.quotes.length&&/cash|checkout|cart|payment|ordering/.test(term)&&/pay|order|menu|shop|cart|checkout/i.test(c.title))
        ??v.items.find(c=>c.task && matches(c,s))??v.items.find(c=>c.task)??v.items.find(c=>c.quotes.length);
      flag(related?"Unconfirmed":"Added","No firm agreement for “"+term+"”.",anchor,line);
    }
    if(!terms.length && /\b(?:we(?:'ll| will)|i(?:'ll| will)|includes?|promise|guarantee|additionally)\b/i.test(s)
      && !v.items.some(c=>matches(c,s)))flag("Added","Check this extra commitment.",v.items.find(c=>c.task),line);
    const amount=s.match(/(?:[$£₹€]|rs\.?|inr|usd)\s*\d+(?:\.\d+)?/i)?.[0];
    if(amount){
      const budget=v.items.find(c=>c.topic==="budget"&&c.column==="confirmed");
      const price=/([\u20b9$\u00a3\u20ac]|rs\.?|inr|usd)\s*(\d+(?:\.\d+)?)/i.exec(normal(budget?.title??""));
      const money=(text:string)=>text.replace(/\s/g,"").replace(/^(rs\.?|inr)/i,"\u20b9").replace(/^usd/i,"$");
      if(!price||money(price[0])!==money(amount))
        flag(budget?"Changed detail":"Added","Check the quoted amount "+amount+".",budget??v.items.find(c=>c.task)??v.items.find(c=>c.quotes.length),line);
    }
  }
  return out;
}
