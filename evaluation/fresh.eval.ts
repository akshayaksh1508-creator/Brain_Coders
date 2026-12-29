import { expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard } from "../lib/board";
import { checkOutgoing } from "../lib/outgoing";
import type { Column } from "../lib/types";
import { FRESH_MESSAGES, FRESH_QUOTES } from "./fresh";

it("reports quotes written before the rules were changed", () => {
  const score = { caught: 0, changed: 0, quiet: 0, clean: 0 };
  for (const { brief, type, clean, changed } of FRESH_QUOTES) {
    const version = boardReducer(newBoard(brief, type), { type: "lockVersion", key: "fresh" })!.signedOff!;
    for (const quote of clean) {
      const alerts = checkOutgoing(version, quote);
      score.clean++;
      if (alerts.length) console.log("false alarm", quote, alerts.map((alert) => alert.issue));
      else score.quiet++;
    }
    for (const [quote, about] of changed) {
      score.changed++;
      if (checkOutgoing(version, quote).some((alert) => about.test(alert.issue) || about.test(alert.source?.title ?? ""))) score.caught++;
      else console.log("not caught", about, quote);
    }
  }
  console.log("Fresh quotes", score);
  expect([score.caught, score.quiet]).toEqual([score.changed, score.clean]);
});

it("reports messages written before the rules were changed", () => {
  const score = { found: 0, facts: 0, wrong: 0 };
  for (const { text, type, never = [], ...expected } of FRESH_MESSAGES) {
    const board = viewBoard(newBoard(text, type));
    // An edited or doubted card is not settled, so only the client's plain words count here.
    const titles = (column: Column) => board.columns[column].filter((view) => column === "ask" || view.label !== "missing").map((view) => view.title);
    for (const column of ["confirmed", "provides", "ask", "excluded"] as const) for (const fact of expected[column] ?? []) {
      score.facts++;
      if (titles(column).some((title) => fact.test(title))) score.found++;
      else console.log("missed", column, fact, text);
    }
    for (const fact of never) if (titles("confirmed").some((title) => fact.test(title))) {
      score.wrong++;
      console.log("wrongly settled", fact, text);
    }
  }
  console.log("Fresh messages", score);
  expect(score.wrong).toBe(0);
});
