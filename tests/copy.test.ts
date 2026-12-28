import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { boardToMarkdown, copyBlocks, copyText } from "../lib/copy";
import { MESSAGES } from "./messages";

describe("copy TBC and markdown export", () => {
  it("includes a 'To be confirmed' section in everything while keeping brief and checklist pure", () => {
    const view = viewBoard(newBoard(MESSAGES.kiln));
    expect(copyText("everything", view)).toContain("To be confirmed\n");
    const lines = copyBlocks("everything", view).filter((block) => !block.heading?.startsWith("Questions")).flatMap((block) => block.lines);
    expect(lines.filter((line) => !/^\[[A-Z][a-z ]+] /.test(line))).toEqual([]);
    expect(copyText("checklist", view).split("\n").every((line) => line.startsWith("[Confirmed] "))).toBe(true);
  });

  it("exports clean markdown with checklist, provides, excluded, TBC, and questions", () => {
    const md = boardToMarkdown(viewBoard(newBoard(MESSAGES.kiln)));
    expect(md).toContain("# Kiln website");
    expect(md).toContain("## Confirmed checklist");
    expect(md).toContain("- [ ] [Confirmed] Class timetable page");
    expect(md).toContain("## Kiln provides");
    expect(md).toContain("## Not included");
    expect(md).toContain("## To be confirmed");
    expect(md).toContain("## Questions for Kiln");
  });

  it("names the project by its type", () => {
    for (const type of ["website", "branding", "video"] as const) {
      expect(boardToMarkdown(viewBoard(newBoard(MESSAGES.kiln, type))).split("\n")[0]).toBe(`# Kiln ${type}`);
    }
  });
});
