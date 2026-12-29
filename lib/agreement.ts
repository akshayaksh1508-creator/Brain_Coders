import type { Board, CardView, VersionSnapshot } from "./board";
import { CHOICE_GUIDES, type ChoiceTopic } from "./choices";

export const groups = { confirmed:"Agreed", provides:"Client supplies", excluded:"Excluded", ask:"Still open" };
export function capture(v: CardView) {
  const column = v.label === "confirmed" || v.label === "exclusion" ? v.column : "ask";
  return { id:v.card.id, column, title:v.title, label:v.label, topic:v.card.topic,
    question:v.question, quotes:v.quotes, note:v.note, task:v.onChecklist };
}
export type Item = ReturnType<typeof capture>;
export function changes(old: Item[], next: Item[]) {
  const before = new Map(old.map(c=>[c.id,c]));
  const after = new Map(next.map(c=>[c.id,c]));
  return [...new Set([...before.keys(),...after.keys()])].flatMap(id=>{
    const a=before.get(id), b=after.get(id);
    return JSON.stringify(a)===JSON.stringify(b) ? [] : [{id,a,b}];
  });
}

export type Decision = {
  kind:"BriefReady-1"; key:string; version:number; name:string; approved:boolean;
  answers: Record<string,string>; picks: Partial<Record<ChoiceTopic,string>>;
};
export function readDecision(raw:string, snapshot:VersionSnapshot):Decision {
  if(raw.length>150000) throw Error("This file is too large.");
  let data;
  try { data=JSON.parse(raw); } catch { throw Error("This isn’t a BriefReady response. Ask your client for the file called BriefReady-response."); }
  if(data?.kind!=="BriefReady-1" || data.key!==snapshot.key || data.version!==snapshot.version)
    throw Error("This response belongs to a different project or version.");
  const bad=()=>{throw Error("Invalid decision. Ask the client to export the original review again.");};
  if(snapshot.response) throw Error("Already imported. Lock a new version for another decision.");
  if(typeof data.name!=="string" || !data.name.trim() || data.name.length>80 || typeof data.approved!=="boolean") bad();
  for(const part of [data.answers,data.picks]) if(!part || typeof part!=="object" || Array.isArray(part)) bad();
  const answers:Record<string,string>={}, picks:Decision["picks"]={};
  for(const [id,value] of Object.entries(data.answers)) {
    if(!snapshot.items.some(c=>c.id===id && c.column==="ask" && c.question) ||
      typeof value!=="string" || !value.trim() || value.length>800) return bad();
    answers[id]=value.trim();
  }
  for(const [key,value] of Object.entries(data.picks)) {
    const topic=key as ChoiceTopic;
    if(!Object.hasOwn(CHOICE_GUIDES,key) || typeof value!=="string" ||
      !CHOICE_GUIDES[topic].options.some(o=>o.id===value)) return bad();
    picks[topic]=value;
  }
  if(!data.approved && !Object.keys(answers).length && !Object.keys(picks).length) bad();
  return {kind:"BriefReady-1", key:snapshot.key, version:snapshot.version,name:data.name.trim(),approved:data.approved,answers,picks};
}
export function selections(d:Decision) {
  return (Object.keys(d.picks) as ChoiceTopic[]).map(topic=>CHOICE_GUIDES[topic].options.find(o=>o.id===d.picks[topic])!);
}
export function saveProject(board:Board) {
  if(!board.projectId) return;
  localStorage.setItem("br.project."+board.projectId, JSON.stringify({...board,before:null,blocked:null,notice:null}));
}
export function projects() {
  const rows:Board[]=[];
  for(const key of Object.keys(localStorage)) if(key.startsWith("br.project.")) {
    try {
      const b=JSON.parse(localStorage.getItem(key)!) as Board;
      if(key==="br.project."+b.projectId && b.review?.message && Array.isArray(b.review.cards)) rows.push(b);
    } catch { /* Do not overwrite an unreadable saved project. */ }
  }
  return rows.sort((a,b)=>(b.signedOff?.at??"").localeCompare(a.signedOff?.at??""));
}
