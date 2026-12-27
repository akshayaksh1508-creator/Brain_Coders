# BriefReady

Paste a client's message and get a board that shows what they agreed to, what they will provide, what you still need to ask and what they ruled out. Edit it, then copy a brief, a checklist or a message full of questions.

The point is to hand a brief to a teammate without accidentally promising extra work. If a client writes "we might take deposits later" and you shorten it to "Take deposits online", BriefReady says so and keeps it off the checklist.

Built by Brain Coders for CodeWarriors India 2026.

## Judge the complete workflow

Follow [the three-minute demonstration](JUDGING.md) for the external quote check, offline client handoff and version comparison. The bundled demo opens in Chrome without a server. Rebuild it with `npm run demo` after installing dependencies. The generated file is `out/BriefReady-Demo.html`. Live AI requires the Next.js application.

## Try it in a minute

1. Paste any website request, or pick one of the made-up examples.
2. Choose **Sort into a board**.
3. Edit a card in the **Ask** column and remove the "might" or "maybe". Save it.
4. Read the warning, then choose **Ask**, **Keep as our idea** or **Undo**.
5. Choose **Copy**, then **Everything**. Paste it anywhere and look at the label on that line.

Then try to make the brief promise more than the client asked for.

## Run it

You need Node.js 20.9 or newer.

```
npm install
npm run dev
```

Open http://localhost:3000. There are no accounts. To deploy, import the repository into Vercel and keep the defaults.

**Optional AI.** Set `GROQ_API_KEY` in Vercel's environment variables, or in a private `.env` file on your own computer, then build again. Without it the AI option is hidden and everything else works.

## Rules it keeps

- Every card shows the client's exact words, or says the message doesn't mention it.
- Every sentence is accounted for. Unused ones stay visible and can be added back.
- A flagged edit stays off the checklist until it is undone, asked about or kept as your own idea. Nothing in the app can approve work for the client.
- The checklist holds only confirmed work for the freelancer. Background, dates, budgets, the client's own jobs and exclusions never appear on it.
- Each line of a brief or checklist starts with its label, so it still makes sense when it is forwarded alone. Questions copy as a friendly message with no labels.
- An unsaved brief stays in the tab. **Save locally** and **Lock** store the full board, original text, responses and versions in this browser. Use Saved to reopen or remove a project. AI starts off. It sends a copy to Groq with email addresses, links and phone numbers hidden, and shows that copy first. Names and business details can remain.
- AI can only ask. If the rules left a sentence unused, AI can put it in **Ask** as an open question, marked as AI and quoting the client. It can also doubt a settled card, which moves only if the user agrees. It has no way to confirm anything or add to the checklist, and one undo removes everything it added.

## How it works

| Step | File | What it does |
| --- | --- | --- |
| Split | `lib/text.ts` | Cuts the message into sentences and clauses and keeps the position of each in the original. Handles chat exports, bullets and headings. |
| Detect | `lib/signals.ts` | Finds tentative words, negatives, dates and budgets. |
| Hindi | `lib/readable.ts`, `lib/hinglish.ts` | Puts Hinglish, Hindi script and chat spellings into plain English for the rules. Cards still quote the client's own words. A sentence with Hindi left over is never settled. |
| Sort | `lib/review.ts` | Turns clauses into cards, merges repeats, spots contradictions, lists missing decisions and ranks up to seven questions. |
| Check | `lib/check.ts` | Compares an edit or a move with the client's words, never with an earlier edit. |
| Board | `lib/board.ts` | Holds the original, the cards and your changes. One function derives everything on screen. |
| Ask AI | `lib/ai.ts`, `lib/aiServer.ts` | Optional. Keeps only points that quote the message word for word, then lets the rules decide which become questions. Tries `gpt-oss-120b`, then `gpt-oss-20b`. If both fail, the board carries on without them. |
| Draft check | lib/outgoing.ts | Compares a pasted external quote to a chosen frozen version. Compares obligations, exclusions, tentative items, responsibilities, service terms and prices. |
| Sign-off | lib/agreement.ts, lib/clientSnapshot.ts | Generates a standalone HTML client view. Validates a returned decision against the latest unchanged version. No client account or remote database. |
| Versions | components/Agreement.tsx | Compares old and new cards, source quotations, project name and background. Client approval and a local lock are separate states. |
| Trace | `lib/trace.ts` | Underlines each part of the original message in the colour of the column it went to. |
| Copy | `lib/copy.ts` | Builds every copy format from that same view, so the preview and the clipboard match. |

Two decisions matter most.

**Labels are worked out, not stored.** A card's label is recalculated from the client's words each time. No action sets a card to "Confirmed", so there is no path to approving something by mistake.

**When in doubt, it holds back.** A clause it can't read is shown as unused. A tentative word applies to the whole clause around it. If two sentences disagree, both are quoted and the card becomes a question.

## Tests

```
npm test            # rules, edits, copy and random-action checks
npm run build
npm run test:e2e    # desktop and phone, in an installed copy of Chrome
npm run evaluate    # sample requests and edits, scored, including messy Hinglish chats
```

[The evaluation](evaluation/README.md) reports results on 30 requests and 25 pairs of edits, before and after we fixed the reading rules, including what it still gets wrong.

`tests/approval.test.ts` applies 400 random actions to each of nine messages and checks after every one that nothing new reached the checklist and every copied line kept its label.

## Known limits

- Website, branding and video requests in English, Hinglish or Hindi, up to 4,000 characters.
- Hinglish and Hindi are the newest part. On 12 chats the rules had never met, they found 62% of settled facts, up from 30%, and 1 of 36 settled cards was wrong. After fixing those misses they find 74% of the same chats. A model wrote the chats, so real ones may go worse. [See every miss](evaluation/README.md#messy-chats-hinglish-and-hindi-25-december-2026).
- It reads with written rules. They found 67% of settled facts in our first evaluation and 95% after we fixed the mistakes it showed, on the same messages. A separate check on ten new messages found about 77%, with about 10 of 60 settled items wrong. We have fixed some of those causes since. Long, chatty messages are still the weak spot. Most of what it misses lands under "Not used yet", where you can ask about it. A card can still be settled wrongly, so read the board before you quote.
- A question chosen for one feature may need rewording. Every question can be edited.
- An edit that rephrases a line with new words can get a "Check this" warning even when the meaning is the same.
- One active board per tab. Saved projects persist in browser storage on the same origin and profile. Local files can have different storage behavior across browsers. Clearing site data removes them. Simultaneous edits from different tabs are unsupported. A storage error is shown if saving fails.
- Client reviews hide common contact details but can still contain confidential business information. Inspect the HTML before sharing. Return files use a version key to prevent accidental mix-ups. Verify the sender separately. A returned name is self-reported.
- Draft checks use phrase matching. Unfamiliar additions, fine-grained timing, combined negation and unusual paraphrases can be missed. Missing features have no supporting quote of their own. A nearby card is marked as context.
- Website clients can compare ordering, booking and sign-in. All project types accept typed replies and decisions. A selected option becomes a review card. Approval covers the frozen version only.

## Verification

Run the local tests above. For the mocked AI browser suite use a separate test build with GROQ_API_KEY set to a placeholder and E2E_AI set to 1. Restore the production build afterwards. The browser tests use installed Chrome and a Pixel 7 viewport. The optional provider evaluation requires a real key. Never include it in a demo or source archive.

## Roadmap

| Priority | Work | Acceptance check |
| --- | --- | --- |
| 1 · Independent evaluation | Freeze a build and ask an independent reviewer to label 30 consented anonymized chats and 20 changed quotes. | Publish errors, missed promises and false positives on untouched cases before tuning. |
| 2 · Verified approval | Offer an optional authenticated return channel and expiring invitations while retaining offline access. | Wrong recipients, tampered responses and revoked links fail. A reviewer can inspect the audit trail. |
| 3 · Recovery | Add portable project backups with conflict detection for multi-device work. | Restore versions and evidence to a clean browser without overwriting a newer edit. |
| 4 · Language coverage | Expand regional variants and multi-clause draft comparisons, especially changing dates and payment terms. | Beat the frozen benchmark without raising the rate of unsupported confirmations. |

## Built with

Claude Code helped write and test the optional AI feature, the Hinglish and Hindi reading, and the messy chat evaluation. The models run on Groq.

Next.js, React and TypeScript. Tested with Vitest and Playwright. The typeface is Public Sans, from Fontsource, under the SIL Open Font License. All example messages are fictional.
