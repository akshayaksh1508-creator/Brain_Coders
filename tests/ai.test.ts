import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/ai/route";
import { hintsFor, readPoints, type AiPoint } from "../lib/ai";
import { forget, MODELS, reviewWithAi } from "../lib/aiServer";
import { boardReducer, newBoard, viewBoard, type Board } from "../lib/board";
import { mask } from "../lib/mask";

const MESSAGE = "We need 4 pages: Home, Sweets, About and Contact. People keep calling to ask our timings. We need it live by 10 March 2027.";
const CALLS = "People keep calling to ask our timings.";
const point = (more: Partial<AiPoint> = {}): AiPoint => ({ quote: CALLS, topic: "feature", clear: false, why: "This hints at opening hours.", question: "Should the site show your timings?", ...more });
const hints = (points: AiPoint[], board: Board = newBoard(MESSAGE)) => hintsFor(points, viewBoard(board));
const checklist = (board: Board | null) => viewBoard(board!).checklist.map((view) => view.title);

beforeEach(() => {
  forget();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("masking", () => {
  it("hides contact details and keeps dates, prices and names", () => {
    expect(mask("Asha, call +91 98765 43210 or 9876543210, mail a.b@shop.in, see https://x.in/a?b=2 or shop.com.")).toBe("Asha, call [phone] or [phone], mail [email], see [link] or [link].");
    for (const text of ["Live by 2027-03-10.", "Launch 10-03-2027", "Budget is ₹1,50,000.", "Budget 20000 to 30000", "3 pages by 14 February 2027"]) expect(mask(text)).toBe(text);
  });
});

describe("suggestions", () => {
  it("points at a sentence the rules left unused", () => {
    const [hint] = hints([point()]);
    expect(hint).toMatchObject({ kind: "missed", question: "Should the site show your timings?" });
  });
  it("finds the original sentence behind a masked quote", () => {
    const board = newBoard("Hmm, our old number 98765 43210 keeps ringing all day.");
    expect(hints([point({ quote: "Hmm, our old number [phone] keeps ringing all day." })], board)).toHaveLength(1);
  });
  it("changes nothing until the user accepts, and then only adds a question", () => {
    const board = newBoard(MESSAGE);
    const before = checklist(board);
    const [hint] = hints([point({ clear: true })], board);
    expect(checklist(board)).toEqual(before);
    const asked = boardReducer(board, { type: "askAbout", clauseId: hint.target, question: hint.question })!;
    expect(checklist(asked)).toEqual(before);
    const card = viewBoard(asked).columns.ask.find((view) => view.question === hint.question);
    expect(card?.label).not.toBe("confirmed");
    expect(hints([point({ clear: true })], asked)).toHaveLength(0);
  });
  it("can doubt one settled card, which leaves the checklist only if the user agrees", () => {
    const message = "We need a contact form. We need a photo gallery.";
    const board = newBoard(message);
    const view = viewBoard(board).columns.confirmed[0];
    const quote = view.quotes[0];
    const doubt = point({ quote, topic: view.card.topic, question: "Which details should the form collect?" });
    const [hint] = hints([doubt], board);
    expect(hint).toMatchObject({ kind: "doubt", target: view.card.id });
    const next = boardReducer(board, { type: "doubt", id: hint.target, question: hint.question })!;
    expect(viewBoard(next).columns.ask.find((entry) => entry.card.id === view.card.id)?.question).toBe(hint.question);
    expect(checklist(next)).toEqual(checklist(board).filter((title) => title !== view.title));
    expect(hints([doubt], next)).toHaveLength(0);
    expect(checklist(boardReducer(next, { type: "undoLast" }))).toEqual(checklist(board));
  });
  it("stays quiet when a doubt has no reason, no question or several possible cards", () => {
    const pages = "We need 4 pages: Home, Sweets, About and Contact.";
    expect(hints([point({ quote: pages, topic: "scope" }), point({ quote: pages, topic: "feature" })])).toHaveLength(0);
    const date = "We need it live by 10 March 2027.";
    expect(hints([point({ quote: date, topic: "deadline", why: "" })])).toHaveLength(0);
    expect(hints([point({ quote: date, topic: "deadline", clear: true })])).toHaveLength(0);
  });
  it("never offers a question with a link, a phone number or an instruction", () => {
    for (const question of ["Pay at https://bad.example.com now?", "Can you call 98765 43210?", "Send me your password."]) expect(hints([point({ question })])[0].question).toBe("");
  });
});

describe("reading an answer", () => {
  it("drops invented quotes and broken entries, and rejects a wrong shape", () => {
    expect(readPoints({ points: [point(), point({ quote: "Add a checkout." }), { quote: CALLS }, null] }, MESSAGE)).toHaveLength(1);
    expect(readPoints({ points: [{ text: "x" }] }, MESSAGE)).toBeNull();
    expect(readPoints({ points: [] }, MESSAGE)).toEqual([]);
    for (const answer of [null, "Sure!", {}, { points: "x" }]) expect(readPoints(answer, MESSAGE)).toBeNull();
  });
});

describe("the endpoint", () => {
  const [first, second] = MODELS.map((model) => model.id);
  const input = { consent: true, message: `${MESSAGE} Call 98765 43210.`, projectType: "website" };
  const good = () => Response.json({ choices: [{ message: { content: JSON.stringify({ points: [point()] }) } }] });
  const says = (content: string) => () => Response.json({ choices: [{ message: { content } }] });
  const using = (answers: Record<string, () => Response | Promise<Response>>) => {
    const asked: string[] = [];
    const bodies: string[] = [];
    return {
      asked, bodies,
      send: async (_: string, init: RequestInit) => {
        bodies.push(String(init.body));
        const { model } = JSON.parse(String(init.body));
        asked.push(model);
        return answers[model]();
      },
    };
  };

  it("asks one model when it works, and never sends contact details", async () => {
    const { asked, bodies, send } = using({ [first]: good, [second]: good });
    expect(await reviewWithAi(input, "a", "key", send)).toMatchObject({ status: 200, model: first });
    expect(asked).toEqual([first]);
    expect(bodies[0]).not.toContain("98765");
  });
  it.each([
    ["its limit is reached", () => new Response("", { status: 429 })],
    ["it is overloaded", () => new Response("", { status: 503 })],
    ["it rejects the request", () => new Response("", { status: 400 })],
    ["it does not answer in JSON", says("Sure!")],
    ["its answer has the wrong shape", says('{"points":[{"text":"x"}]}')],
    ["it takes too long", () => Promise.reject(new DOMException("late", "TimeoutError"))],
  ])("uses the backup when %s", async (_, fail) => {
    const { asked, send } = using({ [first]: fail, [second]: good });
    expect(await reviewWithAi(input, "b", "key", send)).toMatchObject({ status: 200, model: second });
    expect(asked).toEqual([first, second]);
  });
  it("leaves a full model alone until its limit resets", async () => {
    let now = 1_000_000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    const { asked, send } = using({ [first]: () => new Response("", { status: 429, headers: { "retry-after": "30" } }), [second]: good });
    await reviewWithAi(input, "c", "key", send);
    await reviewWithAi(input, "c", "key", send);
    now += 31_000;
    await reviewWithAi(input, "c", "key", send);
    expect(asked).toEqual([first, second, second, first, second]);
    clock.mockRestore();
  });
  it("fails quietly when both are down, without logging the message or key", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const down = () => new Response("", { status: 500 });
    expect(await reviewWithAi(input, "d", "secret-key", using({ [first]: down, [second]: down }).send)).toEqual({ status: 502, points: [] });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret-key|timings/);
  });
  it("needs consent, a key and a sensible message, and limits each visitor", async () => {
    const { asked, send } = using({ [first]: good, [second]: good });
    expect((await reviewWithAi({ ...input, consent: false }, "e", "key", send)).status).toBe(400);
    expect((await reviewWithAi({ ...input, message: "x".repeat(5001) }, "e", "key", send)).status).toBe(400);
    expect((await reviewWithAi(null, "e", "key", send)).status).toBe(400);
    expect((await reviewWithAi(input, "e", "", send)).status).toBe(503);
    expect(asked).toHaveLength(0);
    for (let turn = 0; turn < 5; turn++) expect((await reviewWithAi(input, "e", "key", send)).status).toBe(200);
    expect((await reviewWithAi(input, "e", "key", send)).status).toBe(429);
  });
  it("refuses other websites and broken requests", async () => {
    const call = (headers: Record<string, string>, body = "{}") => POST(new Request("http://localhost/api/ai", { method: "POST", headers, body }));
    expect((await call({ "content-type": "text/plain" })).status).toBe(415);
    expect((await call({ "content-type": "application/json", "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await call({ "content-type": "application/json" }, "{")).status).toBe(400);
  });
});

it("random suggestions, accepted or not, never add to the checklist", () => {
  const board = newBoard(MESSAGE);
  const allowed = new Set(checklist(board));
  let now: Board = board;
  for (let turn = 0; turn < 200; turn++) {
    const row = viewBoard(now).sentences[turn % 3];
    for (const topic of ["feature", "deadline", "scope"] as const)
      for (const hint of hints([point({ quote: row.text, topic, clear: turn % 2 === 0 })], now))
        now = boardReducer(now, hint.kind === "missed" ? { type: "askAbout", clauseId: hint.target, question: hint.question } : { type: "doubt", id: hint.target, question: hint.question })!;
    expect(checklist(now).every((title) => allowed.has(title))).toBe(true);
  }
});
