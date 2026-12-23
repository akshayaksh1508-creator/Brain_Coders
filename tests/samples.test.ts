import { describe, expect, test } from "vitest";
import { sampleLine, SAMPLES } from "../lib/samples";
import { hedgeIn } from "../lib/signals";

describe("the opening examples", () => {
  test.each(SAMPLES)("$name shows a real line and its real tentative word", (sample) => {
    const line = sampleLine(sample);
    const word = hedgeIn(line);
    expect(sample.text).toContain(line);
    expect(word).not.toBeNull();
    expect(sample.line.open.join(" ")).toContain(word);
  });
});
