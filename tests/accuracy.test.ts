import { test, expect } from "vitest";
import { requests } from "./accuracy/requests";
import { develop, holdout } from "./accuracy/run";
test("30 labelled requests, 10 of them held back", () => {
  expect(requests).toHaveLength(30);
  expect(requests.filter((r) => r.holdout)).toHaveLength(10);
});
test.each([
  ["development", develop],
  ["held-back", holdout],
])("%s requests: nothing unsupported is confirmed", (name, run) => {
  const r = run();
  console.log(
    `${name}: confirmed ${r.confirmedFound}/${r.confirmed}, open ${r.openFound}/${r.open}, wrongly confirmed ${r.wrong.length}`,
  );
  expect(r.wrong).toEqual([]);
  expect(r.confirmedFound / r.confirmed).toBeGreaterThanOrEqual(0.9);
  expect(r.openFound / r.open).toBeGreaterThanOrEqual(0.9);
});
