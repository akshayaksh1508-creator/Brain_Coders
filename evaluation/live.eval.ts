import { expect, test } from "vitest";
import { hasAi, scoreWithAi } from "./withAi";

/** Scores the live models on the blind chats. Uses the free allowance, so it only runs when asked: EVAL_AI=1. */
test.skipIf(!process.env.EVAL_AI || !hasAi)("live AI on the blind chats", async () => {
  const lines = await scoreWithAi();
  console.log(lines.join("\n"));
  expect(lines.length).toBeGreaterThan(0);
}, 280_000);
