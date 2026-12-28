import { missedBy, type AiPoint } from "../lib/ai";
import { forget, MODELS, reviewWithAi } from "../lib/aiServer";
import { boardReducer, newBoard, viewBoard, type Board } from "../lib/board";
import type { ProjectType } from "../lib/templates";
import blind from "./blind.json";

export const hasAi = Boolean(process.env.GROQ_API_KEY);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Whether some card, or a question on the board, rests on the words of each labelled fact. */
function noticed(board: Board, text: string, facts: string[][]) {
  const cards = viewBoard(board).cards;
  return facts.filter(([, , quote]) => {
    const start = text.indexOf(quote);
    return cards.some((view) => view.card.evidence.some((span) => span.start < start + quote.length && span.end > start));
  }).length;
}

export async function scoreWithAi(): Promise<string[]> {
  const items = blind.requests as { id: number; type: ProjectType; text: string; facts: string[][] }[];
  const total = items.reduce((sum, item) => sum + item.facts.length, 0);
  const alone = items.reduce((sum, item) => sum + noticed(newBoard(item.text, item.type), item.text, item.facts), 0);
  const run = async (model: string) => {
    let [found, added, failed, changed] = [0, 0, 0, 0];
    const cards: string[] = [];
    for (const [index, item] of items.entries()) {
      const begin = Date.now();
      let points: AiPoint[] | null = null;
      for (let attempt = 0; attempt < 2 && !points; attempt++) {
        let pause = 0;
        forget();
        const answer = await reviewWithAi({ consent: true, message: item.text, projectType: item.type }, `${model}${index}${attempt}`, undefined, async (url, init) => {
          // The other model is blocked, so each one is scored alone.
          if (JSON.parse(String(init.body)).model !== model) return new Response("", { status: 503 });
          const response = await fetch(url, init);
          if (response.status === 429) pause = Number(response.headers.get("retry-after")) || 15;
          return response;
        });
        if (answer.status === 200) points = answer.points;
        else if (pause && pause < 40) await wait(pause * 1000);
      }
      if (!points) failed++;
      const before = newBoard(item.text, item.type);
      const given = points;
      // Scored as if the user accepted every suggestion.
      const after = given ? missedBy(given, viewBoard(before)).reduce((board, { clause }) => boardReducer(board, { type: "acceptAi", points: given, clauseId: clause.id })!, before) : before;
      const ai = viewBoard(after).cards.filter((view) => view.card.origin === "ai");
      added += ai.length;
      cards.push(...ai.map((view) => `    ${item.id}: “${view.title}” → ${view.question}`));
      found += noticed(after, item.text, item.facts);
      if (JSON.stringify(viewBoard(before).checklist.map((view) => view.title)) !== JSON.stringify(viewBoard(after).checklist.map((view) => view.title))) changed++;
      await wait(Math.max(0, 6500 - (Date.now() - begin)));
    }
    return [`${model}: ${found} of ${total} labelled facts are on the board, ${added} questions added, ${failed} of ${items.length} messages failed, checklist changed ${changed} times`, ...cards];
  };
  return [`Rules alone: ${alone} of ${total} labelled facts are on the board`, ...(await Promise.all(MODELS.map((model) => run(model.id)))).flat()];
}
