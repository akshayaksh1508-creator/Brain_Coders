import { describe, expect, it } from "vitest";
import { interpretReply } from "../lib/answers";
import { newBoard, viewBoard } from "../lib/board";
import { questionChipLabel, quickAnswerPreset } from "../lib/quickAnswer";

describe("quickAnswerPreset", () => {
  it("resolves deadline chips safely through interpretReply", () => {
    const board = viewBoard(newBoard("We need a portfolio site with a gallery."));
    const launch = board.columns.ask.find((view) => view.card.topic === "deadline")!;
    const preset = quickAnswerPreset(launch, "We need a portfolio site with a gallery.", new Date(2026, 11, 25));
    expect(preset.chips.map((chip) => chip.label)).toEqual(["In 2 wks", "31 Jan", "Flexible"]);
    expect(interpretReply(preset.chips[0].value, launch, board.voice).column).toBe("confirmed");
    expect(interpretReply(preset.chips[1].value, launch, board.voice)).toMatchObject({ column: "confirmed", title: "Live by 31 Jan 2027" });
    expect(interpretReply(preset.chips[2].value, launch, board.voice).column).toBe("ask");
  });

  it("uses message currency for budget chips and keeps Flexible open", () => {
    const board = viewBoard(newBoard("We need a website. Budget maybe £?"));
    const budget = board.columns.ask.find((view) => view.card.topic === "budget")!;
    const preset = quickAnswerPreset(budget, "We need a website. Budget £?", new Date(2026, 11, 25));
    expect(preset.chips.map((chip) => chip.label)).toEqual(["£1,500", "£3,000", "Flexible"]);
    expect(interpretReply("£1,500", budget, board.voice).column).toBe("confirmed");
    expect(interpretReply("Flexible", budget, board.voice).column).toBe("ask");
  });

  it("resolves content and feature chips cleanly", () => {
    const board = viewBoard(newBoard("We need a gallery and a blog maybe."));
    const content = board.columns.ask.find((view) => view.card.topic === "content")!;
    const preset = quickAnswerPreset(content, "We need a gallery.");
    expect(interpretReply(preset.chips[0].value, content, board.voice).column).toBe("provides");
    expect(interpretReply(preset.chips[1].value, content, board.voice).column).toBe("confirmed");
    expect(interpretReply(preset.chips[2].value, content, board.voice).column).toBe("ask");
  });

  it("produces concise labels for flying question chips", () => {
    const board = viewBoard(newBoard("I need a portfolio site with a gallery, an about page and a contact form. Staff must sign in to upload albums, but no login for visitors. My assistant will write the text. If budget allows, add a blog. Our budget is ₹1,20,000 max. Could you also handle hosting?"));
    const labels = board.questions.map(questionChipLabel);
    expect(labels).toEqual(["Blog at launch?", "Target launch date?", "Form inbox email?", "Who signs off?"]);
  });
});
