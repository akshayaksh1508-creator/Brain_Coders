import type { Item } from "./agreement";
import type { VersionSnapshot } from "./board";
import { readable } from "./readable";

export interface Alert {
  kind: "Added"|"Unconfirmed"|"Reversed"|"Missing"|"Missing exclusion"|"Responsibility"|"Changed detail";
  issue: string; line: string; source: Item | undefined;
}
const normal=(s:string)=>s.toLowerCase()
  .replace(/’/g,"'").replace(/\bcheck[ -]out\b/g,"checkout").replace(/\b(?:sign|log)[ -]?in\b/g,"login")
  .replace(/\b(?:photographs?|pictures?|images?|photography)\b/g,"photos")
  .replace(/\b(?:bookings?|reservations?)\b/g,"booking").replace(/\be[- ]commerce\b/g,"shop")
  .replace(/\b(?:copywriting|copy|content)\b/g,"text").replace(/\bcash[- ]only\b|\bonly cash\b/g,"cash only")
  .replace(/(\d),(?=\d)/g,"$1");
const words=(s:string)=>normal(s).match(/[\p{L}\p{N}]+/gu)?.map(x=>x.length>4?x.replace(/s$/,""):x)??[];
const skip=/^(?:the|your|a|an|and|of|for|our|is|with|in|to|by|page|site|website|maybe|optional|later|new|need|we|will|design|create|build|provide|send|from|at|ready|launch|budget|price|cost|next|year|want|only|client|make|add|include|no|not|online)$/;
const keys=(s:string)=>words(s).filter(w=>!skip.test(w));
const topics=/\b(?:checkout|cash only|shopping cart|cart|online (?:ordering|payments?)|payment gateway|ordering|booking|delivery|login|accounts?|blog|hosting|seo|maintenance|support|analytics|newsletter|live chat|dashboard|whatsapp|maps?|gallery|contact form|logo|packaging|printing|flyers?|posters?|voiceover|narration|subtitles?|captions?|music|drone shots?|animation|revisions?|translations?|refunds?|discounts?|rush delivery|mobile app|domain|training|shipping|unlimited \w+|photos|videos?|text|footage|scripts?)\b/gi;
const soft=/\b(?:maybe|may|might|could|possibly|optional|later|if|pending|subject to|tbc|consider|perhaps|unsure|undecided|shayad)\b|\?/i;
const negative=/\b(?:no|without|excluding|excluded|exclude|not|won't|don't|out of scope|isn't|aren't|never|skip|nahi)\b/i;
const ours=/\b(?:we|i|our team|our studio|the agency)(?:'ll| will| shall| can| would| are going to)? (?:also )?(?:shoot|take|write|supply|provide|send|produce|create|record|film|source|handle|prepare|design|deliver)\b|\bby (?:us|me)\b/i;
const theirs=/\b(?:you|client|your team)(?:'ll| will| shall| can| to| must)? (?:shoot|take|write|supply|provide|send|produce|create|record|source|handle|prepare|design|deliver)\b|\bby (?:you|the client)\b/i;
function matches(c:Item,s:string) {
  const terms=keys(c.title);
  const w=words(s);
  return terms.length ? terms.every(t=>w.includes(t)) : normal(s).includes(normal(c.title));
}
export function checkOutgoing(v:VersionSnapshot, draft:string):Alert[] {
  if (!draft.trim()) return [];
  const lines=readable(draft).text.replace(/\b(?:with no|without)\b/gi,"; no").split(/[\n;!]+|(?<!\d)\.|\.(?!\d)|,(?!\d)|\s+(?:but|and (?=(?:we|i|you|no|without|the client)\b))\s+/i)
    .map(x=>x.trim()).filter(Boolean).map(line=>({line,s:normal(line)}));
  const out:Alert[]=[];
  const flag=(kind:Alert["kind"],issue:string,source?:Item,line="")=>{
    if(!out.some(x=>x.kind===kind&&x.issue===issue&&x.source?.id===source?.id))out.push({kind,issue,source,line});
  };
  for(const c of v.items) {
    const hits=lines.filter(l=>matches(c,l.s));
    const firm=hits.filter(l=>!soft.test(l.s));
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
    for(const {s,line} of firm) {
      if(negative.test(s)!==(c.column==="excluded" || negative.test(normal(c.title)))) {
        flag("Reversed","The draft reverses "+c.title+".",c,line);
      } else if((c.column==="provides"&&(ours.test(s)||(/\b(?:photography|photo shoot|copywriting)\b/i.test(line)&&/\b(?:include[ds]?|with|we|our)\b/i.test(line)&&!theirs.test(s))))||(c.task&&theirs.test(s))) {
        flag("Responsibility","Check who supplies "+c.title+".",c,line);
      }
    }
  }
  for(const {s,line} of lines) {
    if(soft.test(s)||negative.test(s)) continue;
    const terms=s.match(topics)??[];
    for(const term of terms) {
      const candidates=v.items.filter(c=>keys(term).every(k=>words(c.title).includes(k)));
      if(candidates.some(c=>c.column!=="ask" && matches(c,s) && (term!=="cash only"||normal(c.title).includes(term))))continue;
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
