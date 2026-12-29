import type { VersionSnapshot } from "./board";
import { CHOICE_GUIDES } from "./choices";
import { groups } from "./agreement";
import { mask } from "./mask";
const esc=(s:string)=>mask(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export function clientSnapshot(v:VersionSnapshot, project:string, website:boolean) {
  const sections=Object.entries(groups).map(([key,label])=>{
    const rows=v.items.filter(c=>c.column===key);
    if(!rows.length)return "";
    return "<section><h2>"+(key==="provides"?"You supply":label)+"</h2>"+rows.map(c=>
      '<article><strong>'+esc(c.title)+'</strong>'+
      (c.note?'<p>'+esc(c.note)+'</p>':'')+
      (key==="ask"&&c.question?'<label>'+esc(c.question)+'<textarea maxlength="800" data-question="'+esc(c.id)+'" placeholder="Leave blank to keep open"></textarea></label>':'')+'</article>').join("")+"</section>";
  }).join("");
  const guides=website?Object.entries(CHOICE_GUIDES).map(([key,g])=>
    '<details><summary>'+g.heading+'</summary><p>Choose one only if you want a change. Each choice is a request for review.</p>'+
    g.options.map(o=>'<label class="option"><input type="radio" name="'+key+'" value="'+o.id+'"><span><b>'+o.label+'</b> · '+o.effort+'<br>'+o.summary+'<br><small>You supply · '+o.clientProvides+'</small></span></label>').join("")+
    '<label><input type="radio" name="'+key+'" value="" checked> No selection</label></details>').join(""):"";
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; script-src &apos;unsafe-inline&apos;; form-action &apos;none&apos;; base-uri &apos;none&apos;">'+
    '<title>BriefReady · Review v'+v.version+'</title><style>'+
    '*{box-sizing:border-box}body{max-width:760px;margin:0 auto;background:#f8f7f4;color:#231c17;font:17px/1.55 system-ui;padding:24px 16px 80px;overflow-wrap:anywhere}header{border-top:6px solid #ff801e;padding-top:20px}h1,h2,p{margin:4px 0 12px}h1{font-size:clamp(26px,5vw,40px);line-height:1.2}h2{font-size:21px}section,details{background:white;border:1px solid #dedad4;border-radius:18px;padding:20px;margin:16px 0}article{border-top:1px solid #eee;padding:12px 0}summary,button{font-weight:700;cursor:pointer}label{display:block;margin:12px 0}.option{display:flex;gap:10px;padding:14px;border:1px solid #dedad4;border-radius:12px}.option:has(:checked){background:#fff1e4;border-color:#d2600b}input,textarea,button{font:inherit;accent-color:#9e4000}textarea,input[type=text]{display:block;width:100%;border:1px solid #aaa;border-radius:8px;padding:12px;margin:8px 0}button{background:#ff842a;color:#291500;border:none;border-radius:12px;padding:14px;font-weight:bold}small{color:#59462e}#status{font-weight:bold;color:#165b35}</style>'+
    '<header><b>BriefReady &nbsp; / &nbsp; Version '+v.version+'</b><h1>'+esc(project)+'</h1><p>Please check that this is what you asked for. Answer any open questions you can, then approve it or send your answers back. Nothing leaves this page until you send the file.</p></header>'+
    '<main>'+sections+guides+'<section><h2>Your decision</h2><label>Your name<input type="text" id="name" maxlength="80" autocomplete="off"></label>'+
    '<label><input type="checkbox" id="approve"> I approve the agreed items, responsibilities and exclusions in v'+v.version+'. Any new requests need another review.</label>'+
    '<p>This saves your answers as a small file. Send that file back to whoever sent you this page. You don’t need an account, and nothing is sent for you.</p><button id="download">Download response</button><p id="status" role="status"></p></section></main>'+
    '<script>const by=id=>document.getElementById(id);by("download").onclick=()=>{const answers={},picks={},name=by("name").value.trim(),approved=by("approve").checked;'+
    'document.querySelectorAll("textarea").forEach(t=>{if(t.value.trim())answers[t.dataset.question]=t.value.trim()});document.querySelectorAll("input[type=radio]:checked").forEach(t=>{if(t.value)picks[t.name]=t.value});'+
    'if(!name||(!approved&&!Object.keys(answers).length&&!Object.keys(picks).length)){by("status").textContent="Add your name and at least one answer, choice or approval.";return}'+
    'const data={kind:"BriefReady-1",key:'+JSON.stringify(v.key).replaceAll("<","\\u003c")+',version:'+v.version+',name,approved,answers,picks};'+
    'const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));a.download="BriefReady-response-v'+v.version+'.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);by("status").textContent="Saved. Now send the file "+a.download+" back to whoever sent you this page."}</script></html>';
}
