"use client";
import {useState, type Dispatch} from "react";
import {capture, changes, groups, readDecision, selections, type Item} from "@/lib/agreement";
import {canLock, type Action, type Board, type BoardView, type VersionSnapshot} from "@/lib/board";
import {clientSnapshot} from "@/lib/clientSnapshot";
import {checkOutgoing} from "@/lib/outgoing";
import {Sheet} from "./Sheet";

export const tabs=["Check draft","Client review","History"] as const;
export type Tab=typeof tabs[number];
const FIRST_LOCK:Record<Tab,string>={
  "Check draft":"Then paste your quote here to check it against the brief. The project is saved in this browser.",
  "Client review":"Then download a page your client can approve. The project is saved in this browser.",
  "History":"Then every later change is compared with it. The project is saved in this browser.",
};
function download(v:VersionSnapshot,project:string,website:boolean) {
  const file=new Blob([clientSnapshot(v,project,website)],{type:"text/html;charset=utf-8"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(file);
  a.download="BriefReady-review-v"+v.version+".html";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function ItemText({item}:{item?:Item}) {
  return item?<><small>{groups[item.column]} · {item.label}</small><strong>{item.title}</strong>
    {item.question && <p>{item.question}</p>}{item.note&&<p>{item.note}</p>}
    {item.quotes.map((q,i)=><blockquote key={i}>{q}</blockquote>)}</>:<>—</>;
}
function History({state,board}:{state:Board;board:BoardView}) {
  const list=state.versions!;
  const [from,setFrom]=useState(Math.max(0,list.length-(board.changedSinceSignOff.length?1:2)));
  const [to,setTo]=useState(list.length===1||board.changedSinceSignOff.length?list.length:list.length-1);
  const after=list[to];
  const name=after?.project??board.voice.project;
  const context=after?.background??state.context;
  const contextText=(ids:string[])=>state.review.sentences.flatMap(s=>s.clauses.filter(c=>ids.includes(c.id)).map(c=>state.review.message.slice(c.start,c.end))).join(" ");
  const diff=changes(list[from].items,list[to]?.items??board.cards.map(capture));
  return <>
    <div className="br-compare">{[from,to].map((value,i)=><label key={i}>{i?"After":"Before"}
      <select value={value} onChange={e=>(i?setTo:setFrom)(Number(e.target.value))}>
        {list.map((v,n)=><option key={n} value={n}>Version {v.version}</option>)}
        {i===1&&<option value={list.length}>Current board</option>}
      </select></label>)}</div>
    {list[from].project!==name&&<div className="br-compare"><div className="br-before">{list[from].project}</div><div className="br-after">{name}</div></div>}
    {JSON.stringify(list[from].background)!==JSON.stringify(context)&&<div className="br-compare"><div className="br-before">{contextText(list[from].background)||"No background"}</div><div className="br-after">{contextText(context)||"No background"}</div></div>}
    <p role="status">{diff.length ? diff.length+(diff.length===1?" changed card":" changed cards"):"No card changes."}</p>
    {diff.map(({a,b,id})=><div className="br-compare" key={id}>
      <div className="br-before"><ItemText item={a}/></div><div className="br-after"><ItemText item={b}/></div>
    </div>)}
    <h3>Version history</h3>
    {[...list].reverse().map(v=><details key={v.key}><summary>v{v.version} · {v.response?.approved?"Approved by "+v.response.name:v.response?"Feedback from "+v.response.name:"Locked locally"} · {new Date(v.at).toLocaleString()}</summary>
      {v.response&&<><p>Received {new Date(v.receivedAt!).toLocaleString()}</p>
        {selections(v.response).map(o=><p key={o.id}>Selected · {o.label}</p>)}
        {Object.entries(v.response.answers).map(([id,answer])=><p key={id}>{v.items.find(x=>x.id===id)?.question} <b>{answer}</b></p>)}</>}
      {v.items.map(item=><article key={item.id}><ItemText item={item}/></article>)}
    </details>)}
  </>;
}
type Props={state:Board; board:BoardView; dispatch:Dispatch<Action>; tab:Tab; change:(tab:Tab)=>void; close:()=>void; error:boolean; draft:string; write:(s:string)=>void};
export function Agreement({state,board,dispatch,tab,change,close,error,draft,write}:Props) {
  const v=state.signedOff;
  const [raw,setRaw]=useState("");
  const [problem,setProblem]=useState("");
  const [checked,setChecked]=useState(false);
  const [selected,setSelected]=useState<number>();
  const target=state.versions?.find(x=>x.version===selected)??v;
  const stale=board.changedSinceSignOff.length>0;
  const alerts=checked&&target?checkOutgoing(target,draft):[];
  let decision;
  try { if(raw&&v) decision=readDecision(raw,v); } catch { /* a different version was locked */ }
  const lock=()=>{dispatch({type:"lockVersion",key:crypto.randomUUID(),at:new Date().toISOString()});setSelected(undefined);setChecked(false);setRaw("");setProblem("");};
  return <Sheet title="Agreement" onClose={close} action={<button className="button ghost small" onClick={close}>Done</button>}>
    <div className="br-review">
      <div className="br-tabs">{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>change(t)}>{t}</button>)}</div>
      {error&&<p role="alert">Browser storage is unavailable or full. This session is unsaved.</p>}
      <div className="br-bound">
        <div><strong>{v?"Version "+v.version+(v.response?.approved?" · Approved by "+v.response.name:v.response?" · Feedback received":" · Locked locally"):"Lock your first version"}</strong>
          <p>{stale?"Changes need a fresh decision. Lock the revised board before sharing.":v?"Locking records a baseline. Only a returned approval records client sign-off.":FIRST_LOCK[tab]}</p></div>
        {canLock(state,board)&&<button className="button primary small" onClick={lock}>Lock v{(v?.version??0)+1}</button>}
      </div>
      {v&&target&&tab==="Check draft"&&<>
        <label>Compare against<select value={target.version} onChange={e=>{setSelected(Number(e.target.value));setChecked(false);}}>
          {state.versions?.map(x=><option key={x.version} value={x.version}>v{x.version} · {x.response?.approved?"Client approved":"Locked"}</option>)}
        </select></label>
        <label>Outgoing message<textarea rows={6} maxLength={12000} value={draft} placeholder="Paste your quote, email or WhatsApp draft…" onChange={e=>{write(e.target.value);setChecked(false);}}/></label>
        <button className="button primary" disabled={!draft.trim()} onClick={()=>setChecked(true)}>Check against v{target.version}</button>
        <p>Local wording check. Review amounts, dates and paraphrases yourself. Nothing is sent.</p>
        {checked&&<><h3 role="status">{alerts.length?alerts.length+" to review":"No matching warnings found"}</h3>
          {alerts.map((a,i)=><article className="br-issue" key={i}><small>{a.kind}</small><strong>{a.issue}</strong>
            {a.line&&<p>Draft · {a.line}</p>}
            {a.source&&<details><summary>{a.kind==="Added"?"Closest context":"Source"} · {a.source.title} · v{target.version}</summary>
              <ItemText item={a.source}/>{!a.source.quotes.length&&<p>No client quotation for this card.</p>}
              {board.cards.some(x=>x.card.id===a.source!.id)&&<button className="button soft small" onClick={()=>{
                close();requestAnimationFrame(()=>{const node=document.getElementById("tile-"+a.source!.id);if(node){node.scrollIntoView({block:"center"});node.tabIndex=-1;node.focus({preventScroll:true});node.animate([{boxShadow:"0 0 0 4px #fb7c1c"},{boxShadow:"none"}],1800);}});
              }}>Show current card</button>}</details>}</article>)}</>}
      </>}
      {v&&tab==="History"&&<History state={state} board={board}/>}
      {v&&tab==="Client review"&&!stale&&!v.response&&<>
        <h3>1. Share the locked brief</h3>
        <p>Check the HTML file before sharing. It includes card titles, notes and open questions. Contact details are masked. Names may remain.</p>
        <button className="button primary" onClick={()=>download(v,board.voice.project,state.projectType==="website")}>Download client review</button>
        <p>Send the file to your client. They can open it in a browser, select options and return their response file. No account required.</p>
        <h3>2. Review their response</h3>
        <p>Verify who sent the file. A typed name records a decision without proving identity. New selections stay open for review.</p>
        <label>Import response<input type="file" accept=".json,application/json" onChange={async e=>{
          const file=e.target.files?.[0];setRaw("");setProblem("");if(!file)return;
          try {if(file.size>150000)throw Error("File too large.");const text=await file.text();readDecision(text,v);setRaw(text);}
          catch(err){setProblem(err instanceof Error?err.message:"Could not read response.");}
        }}/></label>
        {problem&&<p role="alert">{problem}</p>}
        {decision&&<article><strong>{decision.name} · {decision.approved?"Approves v"+v.version:"Feedback only"}</strong>
          {selections(decision).map(o=><p key={o.id}>Selected · {o.label}</p>)}
          {Object.entries(decision.answers).map(([id,x])=><p key={id}>{v.items.find(c=>c.id===id)?.question} <b>{x}</b></p>)}
          <button className="button primary" onClick={()=>{dispatch({type:"importDecision",raw,at:new Date().toISOString()});setRaw("");change("History");}}>Apply response</button></article>}
      </>}
      {v&&tab==="Client review"&&v.response&&<p>Response recorded. See History for the original decision.</p>}
    </div>
  </Sheet>;
}
