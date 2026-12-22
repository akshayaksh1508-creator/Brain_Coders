import { test, expect, vi, beforeEach } from "vitest";
import handler, { review, forget, models } from "../api/review";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
beforeEach(() => {
  forget();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
const full = (quote: string, area: string) => ({
  quote,
  area,
  clear: false,
  why: "Not settled.",
  question: "Could you confirm this?",
});
const input = {
  consent: true,
  message: "We need hosting. Call +91 99887 77665 or email a@b.co",
};
const mock = (points: unknown) =>
  vi.fn(async (..._: any[]) =>
    Response.json({
      choices: [{ message: { content: JSON.stringify({ points }) } }],
    }),
  );
test("consent and configuration", async () => {
  const spy = mock([]);
  expect(
    (await review({ ...input, consent: false }, "a", "key", spy)).code,
  ).toBe(400);
  expect((await review(input, "a", "", spy)).code).toBe(503);
  expect(spy).not.toHaveBeenCalled();
});
test("redaction and quote validation", async () => {
  const spy = mock([
    full("We need hosting.", "Hosting"),
    full("Add checkout", "Features"),
  ]);
  expect((await review(input, "b", "key", spy)).points).toHaveLength(1);
  expect(spy.mock.calls[0][1].body).not.toMatch(/99887|a@b/);
});
test("malformed, failed, throttled", async () => {
  expect((await review(input, "bad", "key", mock(1))).code).toBe(502);
  expect(
    (
      await review(input, "bad", "key", async () => {
        throw Error();
      })
    ).code,
  ).toBe(502);
  const send = mock([]);
  for (let i = 0; i < 5; i++)
    expect((await review(input, "limit", "key", send)).code).toBe(200);
  expect((await review(input, "limit", "key", send)).code).toBe(429);
});

const [first, second] = models.map((m) => m.id);
const good = () =>
  Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            points: [full("We need hosting.", "Hosting")],
          }),
        },
      },
    ],
  });
const by = (answers: Record<string, () => Response | Promise<Response>>) => {
  const asked: string[] = [];
  const send = async (_: string, init: RequestInit) => {
    const { model } = JSON.parse(String(init.body));
    asked.push(model);
    return answers[model]();
  };
  return { asked, send };
};
test("the first model answers alone when it works", async () => {
  const { asked, send } = by({ [first]: good, [second]: good });
  const r = await review(input, "one", "key", send);
  expect(r).toMatchObject({ code: 200, model: first });
  expect(asked).toEqual([first]);
});
test.each([
  ["limit reached", () => new Response("", { status: 429 })],
  ["overloaded", () => new Response("", { status: 503 })],
  ["rejected request", () => new Response("", { status: 400 })],
  [
    "not JSON",
    () => Response.json({ choices: [{ message: { content: "Sure!" } }] }),
  ],
  ["empty answer", () => Response.json({ choices: [] })],
  [
    "unusable points",
    () =>
      Response.json({
        choices: [{ message: { content: '{"points":[{"text":"x"}]}' } }],
      }),
  ],
  ["timeout", () => Promise.reject(new DOMException("late", "TimeoutError"))],
])("second model takes over: %s", async (_, fail) => {
  const { asked, send } = by({ [first]: fail, [second]: good });
  const r = await review(input, "two", "key", send);
  expect(r).toMatchObject({ code: 200, model: second });
  expect(r.points).toHaveLength(1);
  expect(asked).toEqual([first, second]);
});
test("a full model rests until its limit resets", async () => {
  let now = 1_000_000;
  const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
  const { asked, send } = by({
    [first]: () =>
      new Response("", { status: 429, headers: { "retry-after": "30" } }),
    [second]: good,
  });
  await review(input, "three", "key", send);
  await review(input, "three", "key", send);
  expect(asked).toEqual([first, second, second]);
  now += 31_000;
  await review(input, "three", "key", send);
  expect(asked.slice(3)).toEqual([first, second]);
  clock.mockRestore();
});
test("both failing leaves the rules alone, and logs no message or key", async () => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  const down = () => new Response("", { status: 500 });
  const { send } = by({ [first]: down, [second]: down });
  expect(await review(input, "four", "secret-key", send)).toEqual({
    code: 502,
    points: [],
  });
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret-key|hosting/);
});
test("the endpoint reports whether AI is set up without showing the key", async () => {
  const server = createServer((q, s) => handler(q, s)).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  vi.stubEnv("GROQ_API_KEY", "");
  expect(await (await fetch(url)).json()).toEqual({ available: false });
  vi.stubEnv("GROQ_API_KEY", "secret-key");
  expect(await (await fetch(url)).json()).toEqual({ available: true });
  vi.unstubAllEnvs();
  server.close();
});

test("open questions are sent masked, and impossible numbers become none", async () => {
  let body = "";
  const send = async (_: string, init: RequestInit) => {
    body = String(init.body);
    const points = [1, 9].map((answers) => ({
      ...full("We need hosting.", "Hosting"),
      answers,
    }));
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ points }) } }],
    });
  };
  const r = await review(
    { ...input, questions: ["Is b@shop.in your address?", "Who hosts it?"] },
    "asked",
    "key",
    send,
  );
  expect(body).toContain("Who hosts it?");
  expect(body).not.toContain("b@shop.in");
  expect(r.points.map((p) => p.answers)).toEqual([1, 0]);
});
