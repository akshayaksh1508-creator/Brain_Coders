import {it, expect} from "vitest";
import {newBoard,viewBoard,boardReducer} from "../lib/board";
import {checkOutgoing} from "../lib/outgoing";
import {capture,changes,readDecision} from "../lib/agreement";
import {clientSnapshot} from "../lib/clientSnapshot";

const board = newBoard("We need a gallery and a contact form. We might add online ordering later. I will send the photos. No blog.");
const locked=boardReducer(board,{type:"lockVersion",key:"test-1"})!;
const v=locked.signedOff!;
const full="Gallery and contact form. You will supply photos. No blog.";
const cases=[
  ["Checkout",full+" We will add checkout.","Added","checkout"],
  ["Payment restriction",full+" Cash only.","Added","cash only"],
  ["Changed hedge",full+" We will include online ordering.","Unconfirmed","ordering"],
  ["Omitted exclusion","Gallery and contact form. You supply the photos.","Missing exclusion","blog"],
  ["Lost gallery","Contact form. You provide photos. No blog.","Missing","gallery"],
  ["Lost form","Gallery. You provide photos. No blog.","Missing","contact form"],
  ["Lost responsibility","Gallery. Contact form. No blog.","Missing","photos"],
  ["Photos reversed","Gallery and contact form. We'll shoot the photos. No blog.","Responsibility","photos"],
  ["Agency takes over","Gallery and contact form. Our team will provide images. No blog.","Responsibility","photos"],
  ["Contradiction",full+" We will include a blog.","Reversed","blog"],
  ["Unrequested service",full+" We also include hosting.","Added","hosting"],
  ["New amount",full+" Price ₹50000.","Added","50000"],
  ["Access",full+" Login is included.","Added","login"],
  ["Unexpected service",full+" We will build an inventory tracker.","Added","commitment"],
  ["Dropped scope","No gallery. Contact form. You provide photos. No blog.","Reversed","gallery"],
  ["Extra terms",full+" Unlimited revisions.","Added","unlimited"],
];
it.each(cases)("outgoing · %s",(_,draft,kind,term)=>{
  const alerts=checkOutgoing(v,draft);
  const found=alerts.find(a=>a.kind===kind&&a.issue.toLowerCase().includes(term));
  expect(found,JSON.stringify(alerts)).toBeDefined();
  expect(found!.source?.quotes.length).toBeGreaterThan(0);
});
it.each([full,full+" Maybe online ordering later.",full+" Could we add checkout?","Contact form and gallery. Photos supplied by you. Blog is excluded."])("allows a safe draft %s",text=>{
  expect(checkOutgoing(v,text)).toEqual([]);
});
const raw=JSON.stringify({kind:"BriefReady-1",key:v.key,version:1,name:"Lee",approved:true,answers:{},picks:{ordering:"checkout"}});
it("records one selection once and leaves the approved scope intact",()=>{
  const result=boardReducer(locked,{type:"importDecision",raw,at:"2026-12-27"})!;
  expect(result.added).toHaveLength(1);
  expect(viewBoard(result).changedSinceSignOff).toHaveLength(1);
  expect(result.added[0].title).toMatch(/secure checkout/);
  expect(viewBoard(result).checklist).toEqual(viewBoard(locked).checklist);
  expect(boardReducer(result,{type:"importDecision",raw,at:"later"})).toBe(result);
  const next=boardReducer(result,{type:"lockVersion"})!;
  expect(next.versions![0].response?.approved).toBe(true);
  expect(next.signedOff?.response).toBeUndefined();
  expect(changes(v.items,next.signedOff!.items)).toHaveLength(1);
});
it("does not import stale or malformed responses",()=>{
  for(const value of [raw.replace("test-1","other"),raw.replace("checkout","made-up"),raw.replace("ordering","__proto__"),"{"]) expect(()=>readDecision(value,v)).toThrow();
  const changed=boardReducer(locked,{type:"remove",id:v.items[0].id})!;
  expect(boardReducer(changed,{type:"importDecision",raw,at:"later"})).toBe(changed);
  expect(changes(v.items,viewBoard(changed).cards.map(capture))).toHaveLength(1);
});
it("escapes script markup and removes contact details from portable snapshots",()=>{
  const html=clientSnapshot({...v,items:[{...v.items[0],title:"<script>alert(1)</script> a@example.org"}]},"A & B",true);
  expect(html).not.toContain("<script>alert");
  expect(html).not.toContain("a@example.org");
  expect(html).toContain("A &amp; B");
});


it("does not treat bundled agency photography as client-supplied photos",()=>{
  const alerts=checkOutgoing(v,"We will build the gallery with online ordering and professional photography.");
  expect(alerts.map(a=>a.kind)).toEqual(expect.arrayContaining(["Unconfirmed","Responsibility","Missing exclusion"]));
});
it("a shorter number is not a matching price",()=>{
  const priced=boardReducer(newBoard("We need a gallery. Budget $5000."),{type:"lockVersion"})!.signedOff!;
  expect(checkOutgoing(priced,"Gallery. Price $500.").map(a=>a.kind)).toContain("Changed detail");
});
it("a name change invalidates a client response",()=>{
  const renamed=boardReducer(locked,{type:"rename", name:"Other client"})!;
  expect(viewBoard(renamed).changedSinceSignOff).toContain("project");
  expect(boardReducer(renamed,{type:"importDecision",raw,at:"later"})).toBe(renamed);
});
