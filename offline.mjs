import {build} from "vite";
import fs from "node:fs";
const r=await build({configFile:false,resolve:{alias:{"@":process.cwd().replaceAll("\\","/")}},define:{"process.env.NODE_ENV":JSON.stringify("production")},build:{write:false,lib:{entry:"offline.jsx",formats:["iife"],name:"BriefReady"}}});
const out=[r].flat().flatMap(x=>x.output);
const css=out.find(x=>x.fileName.endsWith(".css")).source;
const js=out.find(x=>x.type==="chunk").code.replaceAll(/<\/script/gi,"<\\/script");
fs.mkdirSync("out",{recursive:true});
fs.writeFileSync("out/BriefReady-Demo.html",`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BriefReady</title><style>${css}</style><body><div id="root"></div><script>${js}</script></body></html>`);
