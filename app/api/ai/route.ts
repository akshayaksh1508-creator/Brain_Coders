import { reviewWithAi } from "../../../lib/aiServer";

export const maxDuration = 25;

const reply = (body: object, status: number, retryAfter?: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}) } });

export async function POST(request: Request) {
  const none = { points: [] };
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply(none, 415);
  // Only this site's own pages may spend the free allowance.
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return reply(none, 403);
  const text = await request.text();
  if (text.length > 30_000) return reply(none, 413);
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return reply(none, 400);
  }
  const visitor = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const { status, retryAfter, ...answer } = await reviewWithAi(input, visitor);
  return reply(answer, status, retryAfter);
}
