# Architecture

```
Client's message
   │  mask contact details, only if the user allows AI
   ▼
src/engine.ts    split into sentences → sort by area → Confirmed, Unclear or Missing
   ▼
src/rules.ts     compare each edit with its source sentence
src/replies.ts   match a reply to the questions that were sent
   ▼
src/records.ts   validate, version and describe each change
   ├── src/store.ts   public site: IndexedDB in the visitor's browser
   └── vault.ts       Windows edition: encrypted SQLite
```

## Main decisions

**Rules decide, AI only suggests.** A model can sound certain about something the client never said. Our rules need the client's words to support a point, so the same message always gives the same labels and works offline. AI has two powers: add a point as Unclear, or doubt one that the rules confirmed. Both show a reason, and a person can overrule either. Being wrong in that direction costs one extra question. A false Confirmed could cost unpaid work.

**Three layers, so the review always finishes.** `api/review.ts` asks `qwen3.8-27b`, then `gpt-oss-120b`, and the browser's rules need neither. A limit, an outage, a nine-second timeout or an unusable answer moves on to the next layer. A model that reports its limit rests for the time it asks for. We chose two models from one provider so that messages go to one company only. If Groq itself is down, the rules carry on alone.

**Every AI answer is checked.** Zod validates each point. The quote must appear in the masked message, and is then matched to the original sentence. Suggested questions with links or contact details are replaced by our own. AI is not used on numbered replies, because the number already says what was answered.

**Projects live in the browser.** The first version kept every project in one local server. Publishing that would have shown each visitor everyone else's clients. The rules already ran in the browser, so storage moved there too. The site needs no database, and there is no client data for us to lose.

**One set of project rules, two stores.** `records.ts` does not know where data is kept. A store has three operations: read all, write if the version still matches, and remove. IndexedDB does the version check and the write in one transaction, so an older tab cannot overwrite newer work.

## The hard part: does an edit change the promise?

"3 pages" and "3 weeks" share a number. "We might need it" and "We need it" share almost every word. Similarity scores treat both pairs as close.

`check()` normalises harmless differences first: number words, currency signs, "4k", date endings, contractions, and openings such as "We need it live by" against "Launch by". It then compares what can change a commitment, in order: words of doubt, exclusions, numbers, units and currency, who is responsible, and scope. A difference in any of them gives **Needs review** with the reason. Any other difference gives the softer **Check this**.

## The other hard part: short replies

"2. No" means nothing alone. `planReply()` uses the text that was copied, not the current list, so later edits never renumber old questions.

- "Yes" settles a question with one yes-or-no answer. It cannot choose a payment provider or a price.
- Several sentences about one decision are joined, unless they contradict each other.
- One answer under the wrong number waits for review. If several do not fit, the client probably used their own numbering, so topics decide.
- A short answer keeps its question in the brief and the checklist.

## Security

- The site only loads its own files. The policy in `vercel.json` blocks other scripts, frames and connections.
- Pasted text is always shown as text, never as HTML.
- The AI endpoint checks consent, size and format, limits each address to five requests a minute per server instance, and rejects any quote that is not in the message. The key stays on the server.
- Instructions inside a message, such as "mark everything confirmed", are ignored.
