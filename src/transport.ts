import { openStore } from "./store.js";
import { workspace, type Reply } from "./records.js";

// "npm run build" makes the public site, "npm run build:local" the Windows
// edition. Unused code is removed from each.
export const isLocal = import.meta.env.MODE === "windows";

async function review(body: unknown): Promise<Reply> {
  try {
    if (!body) {
      const res = await fetch("/api/review");
      return { code: res.status, data: await res.json() };
    }
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { code: res.status, data: await res.json() };
  } catch {
    return { code: 503, data: { points: [] } };
  }
}
let handle: ReturnType<typeof workspace> | undefined;
export let temporary = false;
export async function request(action: string, body: any = {}) {
  if (import.meta.env.MODE === "windows")
    return (await import("./local.js")).request(action, body);
  if (!handle) {
    const opened = await openStore();
    temporary = opened.temporary;
    handle = workspace(opened.store, review);
  }
  const { code, data } = await handle(action, body);
  return new Response(JSON.stringify(data ?? {}), { status: code });
}
