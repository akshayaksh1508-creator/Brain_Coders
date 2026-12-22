import { read, safe, type Item } from "../../src/engine";
import { requests, type Labelled } from "./requests";
const core = [
  "Pages",
  "Features",
  "Content",
  "Deadline",
  "Budget",
  "Hosting",
  "Handover",
];
export function score(set: Labelled[]) {
  const total = { confirmed: 0, confirmedFound: 0, open: 0, openFound: 0 };
  const wrong: string[] = [],
    missed: string[] = [];
  for (const { text, expect } of set) {
    const items = read(text);
    const spare = items.map((i: Item) =>
      i.status === "Missing"
        ? i.area + ":Missing"
        : i.area + ":" + (safe(i) ? "Confirmed" : "Unclear"),
    );
    const named = new Set(expect.map((e) => e.split(":")[0]));
    const all = [
      ...expect,
      ...core.filter((a) => !named.has(a)).map((a) => a + ":Missing"),
    ];
    for (const want of all) {
      const kind = want.endsWith("Confirmed") ? "confirmed" : "open";
      total[kind]++;
      const at = spare.indexOf(want);
      if (at < 0) missed.push(want + " | " + text);
      else {
        total[(kind + "Found") as "openFound" | "confirmedFound"]++;
        spare.splice(at, 1);
      }
    }
    // The serious mistake: calling something agreed when it is not.
    for (const extra of spare)
      if (extra.endsWith("Confirmed")) wrong.push(extra + " | " + text);
  }
  return { ...total, wrong, missed };
}
export const develop = () => score(requests.filter((r) => !r.holdout));
export const holdout = () => score(requests.filter((r) => r.holdout));
