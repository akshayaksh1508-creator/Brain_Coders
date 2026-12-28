import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/ai/route";
import { askAi, missedBy } from "../lib/ai";
import { forget, MODELS } from "../lib/aiServer";
import { boardReducer, newBoard, viewBoard } from "../lib/board";
import { boardToMarkdown } from "../lib/copy";

afterEach(() => {
  forget();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Exercise the client, actual Next handler, provider adapter and reducer in one process.
// Only the external provider is simulated. Never forward the test secret to a network.
it("recovers through the alternate model and keeps contact details local", async () => {
  vi.stubEnv("GROQ_API_KEY", "test-only");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const quote = "People keep calling to ask our timings.";
  const message = "We need a contact form. Send enquiries to info@example.org. " + quote;
  const point = {quote, topic:"feature", clear:false, why:"Opening times are unclear.", question:"Should the site show your timings?"};
  const models: string[] = [];
  const bodies: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    bodies.push(String(init.body));
    if (url === "/api/ai") return POST(new Request("http://localhost/api/ai", init));
    const body = JSON.parse(String(init.body));
    models.push(body.model);
    if (models.length === 1) return new Response(null, { status: 429, headers: { "Retry-After": "30" } });
    return Response.json({choices:[{message:{content:JSON.stringify({points:[point]})}}]});
  });
  const points = await askAi(message, "website", new AbortController().signal);
  expect(models).toEqual(MODELS.map(m => m.id));
  expect(bodies).toHaveLength(3);
  for (const body of bodies) {
    expect(body).toContain("[email]");
    expect(body).not.toContain("info@example.org");
  }
  expect(points).toEqual([point]);
  if (!Array.isArray(points)) throw new Error("Missing review");
  const original = newBoard(message);
  const updated = viewBoard(missedBy(points, viewBoard(original)).reduce((board, {clause}) => boardReducer(board, {type:"acceptAi",points,clauseId:clause.id})!, original));
  expect(updated.checklist).toEqual(viewBoard(original).checklist);
  expect(updated.columns.ask.some(c => c.question === point.question)).toBe(true);
  expect(boardToMarkdown(updated)).toContain("info@example.org");
});

it("passes a provider cooldown through the handler to the retry control", async () => {
  vi.stubEnv("GROQ_API_KEY", "test-only");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const provider = vi.fn(async () => new Response(null, {status:429, headers:{"Retry-After":"45"}}));
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => url === "/api/ai"
    ? POST(new Request("http://localhost/api/ai", init)) : provider());
  const start = Date.now();
  const result = await askAi("We need a flyer.", "branding", new AbortController().signal);
  expect(provider).toHaveBeenCalledTimes(MODELS.length);
  expect(result).toMatchObject({retryAt:expect.any(Number)});
  if (result && !Array.isArray(result)) expect(result.retryAt).toBeGreaterThanOrEqual(start + 45000);
});
