import { it, expect } from "vitest";
import { newBoard, viewBoard, boardReducer } from "../lib/board";
import { checkOutgoing } from "../lib/outgoing";
import type { ProjectType } from "../lib/templates";
import type { Column } from "../lib/types";
import {readable} from "../lib/readable";

// Synthetic transfer set. Expectations are single check points, not whole-board scores.
const messages:[ProjectType,string,Column,string][]=[
 ["branding","[9:01] Mira: visiting card chahiye\n[9:02] Mira: printing aap mat karna","excluded","print"],
 ["video","[11:23] Dev: promo reel chahiye\n[11:24] Dev: raw clips meri taraf se","provides","clips"],
 ["website","हमें बुकिंग फॉर्म चाहिए। पेमेंट अभी नहीं चाहिए।","excluded","payment"],
 ["website","Sir, gallery chahiye. photos meri taraf se.","provides","photo"],
 ["branding","लोगो चाहिए। प्रिंटिंग नहीं चाहिए।","excluded","print"],
 ["video","वीडियो चाहिए। स्क्रिप्ट हम भेजेंगे।","provides","script"],
 ["branding","Need a logo. Colour palette would be nice if time allows.","ask","palette"],
 ["video","15 sec reel chahiye. music mat lagana.","excluded","music"],
 ["website","[10:33] A: menu page chahiye\n[10:34] A: online orders abhi nahi","excluded","order"],
 ["video","We need a teaser. The voiceover will be supplied by us.","provides","voice"],
 ["website","FAQ page please. No online payments. People get confused about where to park.","ask","parking"],
 ["branding","Logo hum denge. brochure banana hai.","confirmed","brochure"],
];
const pairs=[
 ["We need a logo. No packaging.","Logo. No packaging.","Logo and packaging.","Reversed"],
 ["We need a teaser. I will supply footage.","Teaser. You supply footage.","Teaser. We will supply footage.","Responsibility"],
 ["We need a gallery. Maybe a blog later.","Gallery. Maybe blog later.","Gallery. Blog included.","Unconfirmed"],
 ["We need a contact form.","Contact form.","Contact form and checkout.","Added"],
 ["We need a poster and a flyer.","Poster and flyer.","Poster.","Missing"],
 ["We need a blog. No login.","Blog. No login.","Blog.","Missing exclusion"],
];
it("reports transfer coverage",()=>{
  let found=0, caught=0, safe=0;
  for(const [i,[project,s,col,term]] of messages.entries()){
    const b=viewBoard(newBoard(s,project));
    if(b.columns[col].some(c=>c.title.toLowerCase().includes(term)&&c.quotes.length))found++;
    else console.log("miss",i+1,readable(s).text,b.cards.filter(c=>c.quotes.length).map(c=>c.column+" "+c.title));
  }
  for(const [i,[source,original,edited,kind]] of pairs.entries()){
    const v=boardReducer(newBoard(source),{type:"lockVersion"})!.signedOff!;
    if(checkOutgoing(v,edited).some(x=>x.kind===kind))caught++;
    else console.log("missed edit",i+1,readable(edited).text,v.items.map(x=>[x.title,x.column,x.label]),checkOutgoing(v,edited).map(a=>a.issue));
    if(!checkOutgoing(v,original).length)safe++;
    else console.log("false alarm",i+1,checkOutgoing(v,original).map(a=>a.issue));
  }
  console.log({found,caught,safe});
  expect([found,caught,safe]).toEqual([messages.length,pairs.length,pairs.length]);
});
