import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { expect, test } from "vitest";
import { type Action, type Board, boardReducer, newBoard, viewBoard } from "../lib/board";
import { copyText } from "../lib/copy";
import type { Span } from "../lib/types";
import blind from "./blind.json";
import { BLIND_CORRECTED, BLIND_HINDI } from "./blindLabels";
import { MESSY, MESSY_PAIRS } from "./messy";
import { PAIRS } from "./pairs";
import { REQUESTS } from "./requests";
import type { Fact, Pair, Request } from "./types";

const share = (part: number, whole: number) => `${part} of ${whole}${whole ? ` (${Math.round((part / whole) * 100)}%)` : ""}`;
const labelled = (text: string) => text.split("\n").filter(Boolean).every((line) => /^\[[A-Z][^\]]*\] /.test(line));

function place(text: string, quote: string): Span {
  const start = text.indexOf(quote);
  if (start < 0) throw new Error(`Not in the message: ${quote}`);
  return { start, end: start + quote.length };
}

function scoreRequest(request: Request) {
  const board = viewBoard(newBoard(request.text, request.type));
  const cards = board.cards;
  const touches = (evidence: Span[], [, , quote]: Fact) => evidence.some((span) => span.start < place(request.text, quote).end && span.end > place(request.text, quote).start);
  const matches = (fact: Fact) => cards.filter((view) => touches(view.card.evidence, fact) && fact[1].test(view.title));
  const right = (fact: Fact) => matches(fact).some((view) => fact[0].split("|").includes(view.column));
  const allowed = [...request.facts, ...(request.fine ?? [])];

  const wrong = cards.filter((view) => view.column !== "ask" && !allowed.some((fact) => fact[0].split("|").includes(view.column) && touches(view.card.evidence, fact) && fact[1].test(view.title)));
  const missed = request.facts.filter((fact) => !right(fact)).map((fact) => {
    const elsewhere = matches(fact)[0];
    const waiting = board.sentences.some((entry) => entry.unused.some((item) => item.clause.start < place(request.text, fact[2]).end && item.clause.end > place(request.text, fact[2]).start));
    return { fact, now: elsewhere ? `put in "${elsewhere.column}" as “${elsewhere.title}”` : waiting ? "left as “not used yet”, visible to the user" : "its words are on another card" };
  });
  return {
    request,
    settled: { found: request.facts.filter((fact) => fact[0] !== "ask" && right(fact)).length, of: request.facts.filter((fact) => fact[0] !== "ask").length },
    open: { found: request.facts.filter((fact) => fact[0] === "ask" && right(fact)).length, of: request.facts.filter((fact) => fact[0] === "ask").length },
    placed: cards.filter((view) => view.column !== "ask").length,
    wrong: wrong.map((view) => `“${view.title}” in "${view.column}"${view.card.deliverable && view.column === "confirmed" ? ", on the checklist" : ""}`),
    missed,
    falseMissing: cards.filter((view) => view.card.reading === "missing" && request.stated?.includes(view.card.topic)).map((view) => view.title),
    labels: labelled(copyText("brief", board)) && labelled(copyText("checklist", board)),
  };
}

function scorePair(pair: Pair) {
  const start = newBoard(pair.message);
  const card = viewBoard(start).cards.find((view) => view.card.evidence.length && pair.card.test(view.title));
  if (!card) return { pair, harmless: "no card", changed: "no card", leaked: false };
  const after = (text: string) => {
    const action: Action = { type: "edit", id: card.card.id, text, question: card.question ?? "" };
    return viewBoard(boardReducer(start, action) as Board);
  };
  const verdict = (text: string) => after(text).cards.find((view) => view.card.id === card.card.id)?.finding?.level ?? "none";
  const board = after(pair.changed);
  const brief = copyText("brief", board);
  const line = brief.split("\n").find((entry) => entry.includes(pair.changed.replace(/\.$/, ""))) ?? "";
  return {
    pair,
    harmless: verdict(pair.harmless),
    changed: verdict(pair.changed),
    leaked: copyText("checklist", board).includes(pair.changed) || line.startsWith("[Confirmed") || !labelled(brief),
  };
}

function report(name: string, requests: Request[], pairs: Pair[]) {
  const scored = requests.map(scoreRequest);
  const sum = (pick: (entry: (typeof scored)[number]) => number) => scored.reduce((total, entry) => total + pick(entry), 0);
  const edits = pairs.map(scorePair);
  const lines = [
    `## ${name}`,
    "",
    "| Measure | Result |",
    "| --- | --- |",
    `| Settled cards the message does not support | ${sum((entry) => entry.wrong.length)} of ${sum((entry) => entry.placed)} settled cards |`,
    `| Settled facts found | ${share(sum((entry) => entry.settled.found), sum((entry) => entry.settled.of))} |`,
    `| Open decisions found | ${share(sum((entry) => entry.open.found), sum((entry) => entry.open.of))} |`,
    `| Topics wrongly called missing | ${sum((entry) => entry.falseMissing.length)} |`,
    `| Changed promises caught | ${share(edits.filter((entry) => ["review", "check"].includes(entry.changed)).length, edits.length)}, ${edits.filter((entry) => entry.changed === "review").length} with the stronger warning |`,
    `| Harmless rewrites wrongly warned about | ${share(edits.filter((entry) => ["review", "check"].includes(entry.harmless)).length, edits.length)} |`,
    `| Pairs that could not be tried, because the sentence got no card (counted as not caught) | ${edits.filter((entry) => entry.changed === "no card").length} of ${edits.length} |`,
    `| Changed edits that reached the checklist or lost their label | ${edits.filter((entry) => entry.leaked).length} |`,
    `| Requests where every copied line kept its label | ${share(scored.filter((entry) => entry.labels).length, scored.length)} |`,
    "",
    "### What went wrong",
    "",
    ...scored.flatMap((entry) => [
      ...entry.wrong.map((text) => `- Request ${entry.request.id}, wrongly settled: ${text}`),
      ...entry.missed.map(({ fact, now }) => `- Request ${entry.request.id}, missed “${fact[2]}” (${fact[0]}): ${now}`),
      ...entry.falseMissing.map((title) => `- Request ${entry.request.id}, wrongly called missing: ${title}`),
    ]),
    ...edits.flatMap((entry) => [
      ...(entry.changed === "none" ? [`- Pair ${entry.pair.id}, changed promise not caught: “${entry.pair.message}” to “${entry.pair.changed}”`] : []),
      ...(entry.changed === "no card" ? [`- Pair ${entry.pair.id}, no card to edit: “${entry.pair.message}”`] : []),
      ...(["review", "check"].includes(entry.harmless) ? [`- Pair ${entry.pair.id}, needless warning: “${entry.pair.message}” to “${entry.pair.harmless}” (${entry.harmless})`] : []),
      ...(entry.leaked ? [`- Pair ${entry.pair.id}, leaked: “${entry.pair.changed}”`] : []),
    ]),
    "",
  ];
  return lines.join("\n");
}

test("evaluation", async () => {
  const parts = [report("Open set", REQUESTS, PAIRS), report("Messy chats, open set", MESSY, MESSY_PAIRS)];
  // Written and labelled by a model, and scored before anyone read it. Then its labels were corrected by hand.
  const blindRequests = blind.requests.map((entry) => ({ ...entry, facts: entry.facts.map(([where, title, quote]) => [where, new RegExp(title, "i"), quote]) })) as Request[];
  const blindPairs = blind.pairs.map((entry) => ({ ...entry, card: new RegExp(entry.card, "i") }));
  parts.push(report("Blind messy chats, the model's own labels", blindRequests, blindPairs), report("Blind messy chats, corrected labels", BLIND_CORRECTED, []), report("Second blind round, Hinglish and Hindi", BLIND_HINDI, []));
  const extra = process.env.EVAL_HELD_BACK;
  if (extra) {
    const held = (await import(/* @vite-ignore */ pathToFileURL(extra).href)) as { REQUESTS: Request[]; PAIRS: Pair[] };
    parts.push(report("Held-back set", held.REQUESTS, held.PAIRS), report("Both together", [...REQUESTS, ...held.REQUESTS], [...PAIRS, ...held.PAIRS]));
  }
  const text = parts.join("\n");
  if (process.env.EVAL_OUT) writeFileSync(process.env.EVAL_OUT, text);
  console.log(text);
  expect(parts.length).toBeGreaterThan(0);
});
