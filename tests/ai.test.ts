import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/ai/route";
import { doubtsAbout, missedBy, readPoints, type AiPoint } from "../lib/ai";
import { copyText } from "../lib/copy";
import { forget, MODELS, reviewWithAi } from "../lib/aiServer";
import { boardReducer, newBoard, viewBoard, type Board } from "../lib/board";
import { mask } from "../lib/mask";

const MESSAGE = "We need 4 pages: Home, Sweets, About and Contact. People keep calling to ask our timings. We need it live by 10 March 2027.";
const CALLS = "People keep calling to ask our timings.";
const point = (more: Partial<AiPoint> = {}): AiPoint => ({ quote: CALLS, topic: "feature", clear: false, why: "This hints at opening hours.", question: "Should the site show your timings?", ...more });
const missed = (points: AiPoint[], board: Board = newBoard(MESSAGE)) => missedBy(points, viewBoard(board));
const doubts = (points: AiPoint[], board: Board = newBoard(MESSAGE)) => doubtsAbout(points, viewBoard(board));
/** The user accepts every suggestion, one after another. */
const notice = (points: AiPoint[], board: Board = newBoard(MESSAGE)) =>
  missed(points, board).reduce((next, { clause }) => boardReducer(next, { type: "acceptAi", points, clauseId: clause.id })!, board);
const aiCards = (board: Board) => viewBoard(board).cards.filter((view) => view.card.origin === "ai");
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
  it("hides a link whatever it ends in", () => {
    for (const link of ["brand.xyz", "brand.co.uk", "my-shop.studio", "shop.brand.online/menu?id=4", "brand.photography", "Brand.XYZ", "brand.xyz:8080/a", "brand.xyz?ref=1", "https://brand.xyz/a", "www.brand.xyz", "xn--c1yn36f.xn--p1ai", "मिठाई.भारत", "rang.in", "360.agency", "brand.website", "brand.menu", "brand.photos", "brand.photo", "brand.how", "brand.as", "brand.like", "brand.zip"])
      expect(mask(`Like ${link}, but simpler. See ${link}.`), link).toBe("Like [link], but simpler. See [link].");
    expect(mask("Mail asha@brand.xyz or asha@brand.co.uk")).toBe("Mail [email] or [email]");
    expect(mask("Old site:brand.xyz (brand.studio)")).toBe("Old site:[link] ([link])");
  });
  it("leaves file names, times, prices and missing spaces alone", () => {
    for (const text of ["We need a gallery.Please add a map.", "need a menu page.also a form.we have photos", "Menu chahiye.aur gallery bhi", "I'll send logo.png and menu.pdf", "Open 9.30am to 5 p.m.", "e.g. a blog, i.e. news", "Budget Rs.20000 or 1.5 lakh", "Node.js is fine", "गैलरी चाहिए.हमें ब्लॉग नहीं चाहिए."]) expect(mask(text), text).toBe(text);
  });
  it("changes nothing the second time", () => {
    const once = mask("See brand.xyz, mail a@brand.xyz, call 98765 43210");
    expect(mask(once)).toBe(once);
  });
});

describe("what AI noticed", () => {
  it("waits for the user, one suggestion at a time", () => {
    const board = newBoard("Hmm, the gate squeaks badly at night. Hmm, the old lamp flickers.");
    const points = [point({ quote: "Hmm, the gate squeaks badly at night." }), point({ quote: "Hmm, the old lamp flickers.", question: "Should the lamp be shown?" })];
    const [first, second] = missed(points, board);
    expect(aiCards(board)).toHaveLength(0);
    const accepted = boardReducer(board, { type: "acceptAi", points, clauseId: second.clause.id })!;
    expect(aiCards(accepted).map((view) => view.question)).toEqual(["Should the lamp be shown?"]);
    expect(missed(points, accepted).map((item) => item.clause.id)).toEqual([first.clause.id]);
    const dismissed = boardReducer(accepted, { type: "dismissAi", id: first.clause.id })!;
    expect(dismissed.dismissed).toEqual([first.clause.id]);
    expect(viewBoard(dismissed).cards.map((view) => view.card.id)).toEqual(viewBoard(accepted).cards.map((view) => view.card.id));
    expect(boardReducer(accepted, { type: "acceptAi", points, clauseId: "made-up" })).toBe(accepted);
  });
  it("goes on the board as an open question with the client's exact words", () => {
    const board = notice([point()]);
    const [card] = aiCards(board);
    expect(card).toMatchObject({ column: "ask", label: "unclear", question: "Should the site show your timings?", quotes: [CALLS], onChecklist: false });
    expect(MESSAGE).toContain(card.quotes[0]);
    expect(card.note).toContain("AI noticed this.");
    expect(viewBoard(board).sentences.flatMap((row) => row.unused.map((entry) => entry.text))).not.toContain(CALLS);
    expect(copyText("brief", viewBoard(board)).split("\n").find((line) => line.includes("keep calling"))).not.toMatch(/^\[Confirmed/);
  });
  it("is never confirmed, even when AI says the client was clear", () => {
    const board = notice([point({ clear: true })]);
    expect(checklist(board)).toEqual(checklist(newBoard(MESSAGE)));
    const [card] = aiCards(board);
    const moved = boardReducer(board, { type: "move", id: card.card.id, to: "confirmed" })!;
    expect(moved.blocked?.cardId).toBe(card.card.id);
    expect(aiCards(moved)[0].column).toBe("ask");
  });
  it("is settled only by the client's reply", () => {
    const board = notice([point()]);
    const [card] = aiCards(board);
    const next = boardReducer(board, { type: "applyReplies", updates: [{ cardId: card.card.id, quote: "Yes, show our timings on the home page", column: "confirmed" }] })!;
    expect(viewBoard(next).cards.find((view) => view.card.id === card.card.id)?.column).toBe("confirmed");
  });
  it("leaves alone what the rules already sorted, greetings and points without a usable question", () => {
    expect(missed([point({ quote: "We need it live by 10 March 2027.", topic: "deadline" })])).toHaveLength(0);
    expect(missed([point({ quote: "Hi there!" })], newBoard("Hi there! We need a blog."))).toHaveLength(0);
    for (const question of ["", "Pay at https://bad.example.com now?", "Can you call 98765 43210?", "Send me your password."]) expect(missed([point({ question })])).toHaveLength(0);
  });
  it("finds the original sentence behind a masked quote", () => {
    const board = newBoard("Hmm, our old number 98765 43210 keeps ringing all day.");
    expect(missed([point({ quote: "Hmm, our old number [phone] keeps ringing all day." })], board)).toHaveLength(1);
  });
  it("adds each sentence once, stops at five and can be undone", () => {
    const twice = notice([point(), point()], notice([point()]));
    expect(aiCards(twice)).toHaveLength(1);
    const many = Array.from({ length: 8 }, (_, n) => `Gate number ${n + 1} squeaks badly at night.`);
    expect(aiCards(notice(many.map((quote) => point({ quote })), newBoard(many.join(" "))))).toHaveLength(1);
    const distinct = many.map((quote, i) => point({ quote, question: "Should gate " + (i + 1) + " be repaired?" }));
    expect(aiCards(notice(distinct, newBoard(many.join(" "))))).toHaveLength(5);
    expect(aiCards(boardReducer(notice([point()]), { type: "undoLast" })!)).toHaveLength(0);
  });
  it("does not push the rules' own questions out of the list", () => {
    const before = viewBoard(newBoard(MESSAGE)).questions.map((view) => view.card.id);
    const after = viewBoard(notice([point()])).questions.map((view) => view.card.id);
    expect(after.filter((id) => before.includes(id)).length).toBeGreaterThanOrEqual(Math.min(before.length, 6));
  });
  it("can doubt one settled card, which moves only if the user agrees", () => {
    const board = newBoard("We need a contact form. We need a photo gallery.");
    const view = viewBoard(board).columns.confirmed[0];
    const doubt = point({ quote: view.quotes[0], topic: view.card.topic, question: "Which details should the form collect?" });
    const [found] = doubts([doubt], board);
    expect(found.target).toBe(view.card.id);
    expect(checklist(notice([doubt], board))).toEqual(checklist(board));
    const next = boardReducer(board, { type: "doubt", id: found.target, question: found.question })!;
    expect(checklist(next)).toEqual(checklist(board).filter((title) => title !== view.title));
    expect(doubts([doubt], next)).toHaveLength(0);
    expect(checklist(boardReducer(next, { type: "undoLast" }))).toEqual(checklist(board));
  });
  it("keeps a doubt to itself when it has no reason or several possible cards", () => {
    const pages = "We need 4 pages: Home, Sweets, About and Contact.";
    expect(doubts([point({ quote: pages, topic: "scope" }), point({ quote: pages, topic: "feature" })])).toHaveLength(0);
    const date = "We need it live by 10 March 2027.";
    expect(doubts([point({ quote: date, topic: "deadline", why: "" }), point({ quote: date, topic: "deadline", clear: true })])).toHaveLength(0);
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
    ["it truncates valid-looking output", () => Response.json({ choices: [{ finish_reason: "length", message: { content: JSON.stringify({points: []}) } }] })],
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
  it("moves to the next key when one is full or refused, and never logs a key", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const calls: string[] = [];
    const answer = (byKey: Record<string, () => Response>) => async (_: string, init: RequestInit) => {
      const key = new Headers(init.headers).get("authorization")!.replace("Bearer ", "");
      calls.push(`${key} ${JSON.parse(String(init.body)).model === first ? 1 : 2}`);
      return byKey[key]();
    };
    const full = () => new Response("", { status: 429, headers: { "retry-after": "60" } });
    const refused = () => new Response("", { status: 401 });
    // Full: the same model answers with the second key, and the full one is left alone next time.
    const one = answer({ "key-a": full, "key-b": good });
    expect(await reviewWithAi(input, "k", "key-a, key-b", one)).toMatchObject({ status: 200, model: first });
    expect(await reviewWithAi(input, "k", "key-a, key-b", one)).toMatchObject({ status: 200, model: first });
    expect(calls).toEqual(["key-a 1", "key-b 1", "key-b 1"]);
    // Refused: it is not tried again with the other model either.
    forget();
    calls.length = 0;
    expect(await reviewWithAi(input, "k", "key-a,key-b", answer({ "key-a": refused, "key-b": () => new Response("", { status: 500 }) }))).toMatchObject({ status: 502 });
    expect(calls).toEqual(["key-a 1", "key-b 1", "key-b 2"]);
    // All refused is a fault, not a limit to wait for.
    forget();
    expect(await reviewWithAi(input, "k", "key-a,key-b", answer({ "key-a": refused, "key-b": refused }))).toEqual({ status: 502, points: [] });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/key-[ab]/);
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
    for (let turn = 0; turn < 10; turn++) expect((await reviewWithAi(input, "e", "key", send)).status).toBe(200);
    expect((await reviewWithAi(input, "e", "key", send)).status).toBe(429);
  });
  it("refuses other websites and broken requests", async () => {
    const call = (headers: Record<string, string>, body = "{}") => POST(new Request("http://localhost/api/ai", { method: "POST", headers, body }));
    expect((await call({ "content-type": "text/plain" })).status).toBe(415);
    expect((await call({ "content-type": "application/json", "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await call({ "content-type": "application/json" }, "{")).status).toBe(400);
  });
});

it("whatever AI says, in any order, nothing new reaches the checklist", () => {
  const board = newBoard(MESSAGE);
  const allowed = new Set(checklist(board));
  let seed = 7;
  const pick = (count: number) => (seed = (seed * 48271) % 2147483647) % count;
  let now: Board = board;
  for (let turn = 0; turn < 300; turn++) {
    const row = viewBoard(now).sentences[pick(3)];
    const said = point({ quote: row.text, topic: (["feature", "deadline", "scope", "budget"] as const)[pick(4)], clear: pick(2) === 0 });
    now = notice([said], now);
    for (const doubt of doubts([said], now)) now = boardReducer(now, { type: "doubt", id: doubt.target, question: doubt.question })!;
    const [card] = aiCards(now);
    if (card) now = boardReducer(now, ([{ type: "move", id: card.card.id, to: "confirmed" }, { type: "edit", id: card.card.id, text: "Show timings" }, { type: "keepIdea", id: card.card.id }, { type: "ask", id: card.card.id }] as const)[pick(4)])!;
    expect(checklist(now).every((title) => allowed.has(title))).toBe(true);
  }
});
