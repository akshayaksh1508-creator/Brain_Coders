// Serves the public site from a folder of an existing Cloudflare domain.
// The rest of that domain belongs to another Worker and is never touched.
import { review } from "../api/review.js";
import vercel from "../vercel.json";

type Env = {
  ASSETS: { fetch(url: URL): Promise<Response> };
  GROQ_API_KEY?: string;
};
const folders = ["/projects/brief-ready", "/projects/breief-ready"];

const secure = (response: Response, cache: string) => {
  const headers = new Headers(response.headers);
  for (const h of vercel.headers[0].headers) headers.set(h.key, h.value);
  headers.set("Cache-Control", cache);
  return new Response(response.body, { status: response.status, headers });
};
const json = (code: number, body: object) =>
  secure(Response.json(body, { status: code }), "no-store");

async function api(request: Request, env: Env) {
  const key = env.GROQ_API_KEY || "";
  if (request.method === "GET") return json(200, { available: !!key });
  const none = { points: [] };
  if (request.method !== "POST") return json(405, none);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return json(415, none);
  const origin = request.headers.get("origin");
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== new URL(request.url).origin)
  )
    return json(403, none);
  try {
    const text = await request.text();
    if (text.length > 30000) return json(413, none);
    const { code, ...rest } = await review(
      JSON.parse(text),
      request.headers.get("cf-connecting-ip") || "unknown",
      key,
      (url, init) => fetch(url, init),
    );
    return json(code, rest);
  } catch {
    return json(400, none);
  }
}
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const folder = folders.find(
      (f) => url.pathname === f || url.pathname.startsWith(f + "/"),
    );
    if (!folder) return new Response("Not found", { status: 404 });
    const path = url.pathname.slice(folder.length);
    if (!path || path === "/index.html")
      return Response.redirect(url.origin + folder + "/", 307);
    if (path === "/api/review") return api(request, env);
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response("Not allowed", { status: 405 });
    const file = await env.ASSETS.fetch(new URL(path, url.origin));
    // "no-transform" also keeps Cloudflare from adding scripts to the page.
    return secure(
      file,
      file.ok && path.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate, no-transform",
    );
  },
};
