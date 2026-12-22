// Scores the real models. Needs GROQ_API_KEY and uses the free allowance:
// one request per message and model. "npm run test:ai" scores the eight hard
// messages in about a minute. "npm run test:ai -- all" adds the ten held-back
// requests and takes longer, because the free limit is per minute.
import { forget, models, review } from "../../api/review";
import { questions, read, safe } from "../../src/engine";
import { planReply } from "../../src/replies";
import { hard } from "./hard";
import { requests, type Labelled } from "./requests";

try {
  process.loadEnvFile(".env");
} catch {}
if (!process.env.GROQ_API_KEY) {
  console.error("Add GROQ_API_KEY to the .env file first.");
  process.exit(1);
}
// Separate parts, so each run stays near a minute: "hard" (the default, with
// replies) and "normal" (the ten held-back requests).
const normal = process.argv.includes("normal");
const sets: [string, Labelled[]][] = [
  normal ? ["normal", requests.filter((r) => r.holdout)] : ["hard", hard],
];
// Scoring blocks one model at a time on purpose. Those lines are not failures.
console.warn = () => {};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const labels = (text: string, points: Parameters<typeof read>[1] = []) =>
  read(text, points).map(
    (i) =>
      i.area +
      ":" +
      (safe(i) ? "Confirmed" : i.status === "Missing" ? "Missing" : "Unclear"),
  );
function count(found: string[], expect: string[]) {
  const spare = [...found];
  return expect.filter((e) => {
    const at = spare.indexOf(e);
    if (at >= 0) spare.splice(at, 1);
    return at >= 0;
  }).length;
}
async function score(id: string, set: Labelled[], total: number) {
  let hits = 0,
    doubted = 0,
    failed = 0,
    time = 0;
  const notes: string[] = [];
  for (const [n, { text, expect }] of set.entries()) {
    const begin = Date.now();
    // A busy answer is retried once after the wait that Groq asks for, so the
    // score measures the model and not the free limit.
    for (let attempt = 0; attempt < 2; attempt++) {
      let busy = 0;
      forget();
      const start = Date.now();
      const r = await review(
        { consent: true, message: text },
        id + n + attempt,
        undefined,
        async (url, init) => {
          // Every other model is blocked, so each one is scored alone.
          if (JSON.parse(String(init.body)).model !== id)
            return new Response("", { status: 503 });
          const res = await fetch(url, init);
          if (res.status === 429)
            busy = Number(res.headers.get("retry-after")) || 20;
          return res;
        },
      );
      if (busy && !attempt && busy < 90) {
        await wait(busy * 1000 + 500);
        continue;
      }
      time += Date.now() - start;
      if (r.code !== 200) failed++;
      for (const i of read(text, r.points).filter((i) => i.ai))
        notes.push(`      ${i.ai} ${i.area}: ${i.quote} (${i.note})`);
      doubted += read(text, r.points).filter(
        (i) => i.ai === "questioned",
      ).length;
      hits += count(labels(text, r.points), expect);
      break;
    }
    // Ten requests a minute are allowed.
    await wait(Math.max(0, 6500 - (Date.now() - begin)));
  }
  return `  ${id}: found ${hits}/${total}, doubted ${doubted} confirmed points, ${failed} failed, ${Math.round(time / set.length)} ms each\n${notes.join("\n")}`;
}
for (const [name, set] of sets) {
  const total = set.reduce((n, r) => n + r.expect.length, 0);
  const rules = set.reduce((n, r) => n + count(labels(r.text), r.expect), 0);
  console.log(`\n${name}: rules alone found ${rules}/${total}`);
  // Each model has its own allowance, so they can run side by side.
  const lines = await Promise.all(models.map((m) => score(m.id, set, total)));
  console.log(lines.join("\n"));
}

if (normal) process.exit(0);

// Replies whose place the rules cannot work out from the words.
const items = read(
  "We need 3 pages. Make it modern. We might need online payments. Budget is around 40k.",
);
const open = questions(items);
const replies: [string, string][] = [
  ["Dark background and gold letters, like a jewellery box.", "Style"],
  ["My nephew will look after that server thing.", "Hosting"],
  ["UPI se ho jayega.", "Features"],
  ["When my mother can use it without calling me.", "Handover"],
];
const place = (text: string, points: Parameters<typeof planReply>[5] = []) => {
  const [first] = planReply(text, items, "", [], {}, points);
  return items.find((i) => i.id === first?.row.match)?.area;
};
console.log(
  `\nreplies: rules alone placed ${replies.filter(([t, a]) => place(t) === a).length}/${replies.length}`,
);
const lines = await Promise.all(
  models.map(async ({ id }) => {
    let right = 0,
      failed = 0;
    for (const [n, [text, area]] of replies.entries()) {
      const r = await review(
        {
          consent: true,
          message: text,
          questions: open.map((q) => q.question),
        },
        id + "reply" + n,
        undefined,
        (url, init) =>
          JSON.parse(String(init.body)).model === id
            ? fetch(url, init)
            : Promise.resolve(new Response("", { status: 503 })),
      );
      forget();
      if (r.code !== 200) failed++;
      const points = r.points.map((p) => ({
        ...p,
        about: open[p.answers - 1]?.id,
      }));
      if (place(text, points) === area) right++;
      await wait(6500);
    }
    return `  ${id}: placed ${right}/${replies.length}, ${failed} failed`;
  }),
);
console.log(lines.join("\n"));
