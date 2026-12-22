import type { Labelled } from "./requests";
// Messages that simple rules are likely to miss: Hinglish, typos and needs
// implied by a problem. Fictional, prepared with Claude, and written before
// any live AI run. Only the points listed here are scored.
export const hard: Labelled[] = [
  {
    text: "Hamari dukaan ke liye website chahiye. Shayad online order bhi. Budget 20 hazaar tak.",
    expect: ["Features:Unclear", "Budget:Unclear"],
  },
  {
    text: "People keep calling to ask our timings and it wastes my whole morning.",
    expect: ["Features:Unclear"],
  },
  {
    text: "Half our customers can't find the shop when they come.",
    expect: ["Features:Unclear"],
  },
  {
    text: "Pictures main bhej dunga. Diwali se pehle ready hona chahiye.",
    expect: ["Content:Unclear", "Deadline:Unclear"],
  },
  {
    text: "Folks abroad want to give us money but have no way to do it.",
    expect: ["Features:Unclear"],
  },
  {
    text: "My cousin already has the web address and he will renew it.",
    expect: ["Hosting:Unclear"],
  },
  {
    text: "Pls mke 4 pgs. Evrything shud work on my old phone or I wont accept.",
    expect: ["Pages:Unclear", "Handover:Unclear"],
  },
  {
    text: "I don't want it to look like every other gym out there.",
    expect: ["Style:Unclear"],
  },
];
