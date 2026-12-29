# BriefReady

Paste a client's message and get a board that shows what they agreed to, what they will provide, what you still need to ask and what they ruled out. Edit it, then copy a brief, a checklist or a message full of questions.

The point is to hand a brief to a teammate without accidentally promising extra work. If a client writes "we might take deposits later" and you shorten it to "Take deposits online", BriefReady says so and keeps it off the checklist.

**Live:** https://brain-coders.vercel.app (no sign-in)

Built by Brain Coders for CodeWarriors India 2026.

## Try it in a minute

1. Paste any website request, or pick one of the made-up examples. For branding or video work, choose that under the message, and the missing questions change to suit it.
2. Choose **Sort into a board**.
3. Edit a card in the **Ask** column and remove the "might" or "maybe". Save it.
4. Read the warning, then choose **Ask**, **Keep as our idea** or **Undo**.
5. Choose **Copy**, then **Everything**. Paste it anywhere and look at the label on that line.

Then try to make the brief promise more than the client asked for.

## Check a quote and get approval

Start a new brief and paste this:

> We need a gallery and a contact form. We might add online ordering later. I will send the photos. No blog.

1. Choose **Sort into a board**, open **Check draft** and choose **Lock v1**.
2. Paste this quote and choose **Check against v1**.

   > We will shoot photos. Gallery. We include checkout. Online ordering is included.

   It warns that the photos changed hands, the contact form and the blog exclusion are missing, ordering was never confirmed and checkout was added.
3. Try a quote that matches: "Gallery and contact form. You supply the photos. No blog. Maybe online ordering later." It gives no warnings.
4. Open **Client review** and download the client's page. It opens in any browser with no account. The client answers, approves and sends back a small file.
5. Import that file. You see a preview before anything changes. Approval stays on v1, and a new version needs a new answer.

## What we added after Round 2

We named three improvements at Round 2. All three are in the app.

| We said | What it does now | Try it |
| --- | --- | --- |
| Reopen a project and compare versions | Locking a version saves the project in the browser. **History** shows the old and new wording side by side with the client's sentence under both. A saved project can be removed with all its versions. | Lock v1, edit a card, close the tab, come back, then **Saved**, **Open project** and **History**. |
| Check a separate quote against the locked brief | Flags work that was added, left out or given to the wrong person, and opens the card behind each warning. We promised 12 planted mistakes and tested 86. All 86 are flagged, and 47 correct quotes raise no warning. On quotes it had never seen, it flagged 37 of 40. | The quote above. |
| Review missed requirements one at a time | Each AI suggestion sits beside the client's words with **Add to questions** and **Dismiss**. A quote that isn't in the message is dropped, and the board works without AI. | Tick **Also ask AI**, then sort "We need a menu page and a contact form. My cousin keeps calling us because nobody can find where to park. No blog." |

We also added a client approval page, Hinglish and Hindi, better reply matching, quick answers on missing cards, dark mode, and Back and Forward between the message and the board.

## Run it

You need Node.js 20.9 or newer.

```
git clone https://github.com/akshayaksh1508-creator/Brain_Coders.git
cd Brain_Coders
npm install
npm run dev
```

Open http://localhost:3000. There are no accounts and nothing to set up. For the production version, use `npm run build` and `npm start`. To deploy, import the repository into Vercel and keep the defaults.

**Offline copy.** `npm run demo` makes `out/BriefReady-Demo.html`, one file that opens in Chrome with no server. It has no AI.

**Optional AI.** Set `GROQ_API_KEY` in Vercel's environment variables, or copy `.env.example` to a private `.env` file on your own computer and add it there, then build again. You can list several keys with commas between them: the next one is used when a key is refused or full. Without it the AI option is hidden and everything else works.

## Rules it keeps

- Every card shows the client's exact words, or says the message doesn't mention it.
- Every sentence is accounted for. Unused ones stay visible and can be added back.
- A flagged edit stays off the checklist until it is undone, asked about or kept as your own idea. Nothing in the app can approve work for the client.
- The checklist holds only confirmed work for the freelancer. Background, dates, budgets, the client's own jobs and exclusions never appear on it.
- Each line of a brief or checklist starts with its label, so it still makes sense when it is forwarded alone. Questions copy as a friendly message with no labels.
- Light and dark mode. It follows the device until you choose, and every colour keeps its meaning. Printed pages and client files stay light.
- An unsaved brief stays in its tab and is still there after a refresh. The browser drops it when the tab closes. **Save locally** and **Lock** store the full board, original text, responses and versions in this browser. Use Saved to reopen or remove a project. AI starts off. It sends a copy to Groq with email addresses, links and phone numbers hidden, and shows that copy first. Names and business details can remain.
- AI can only suggest. If the rules left a sentence unused, it can suggest a question about it. It can also doubt a settled card. Suggestions appear one at a time beside the client’s words, and nothing reaches the board until the user accepts one. An accepted suggestion becomes an open question in **Ask**, marked as AI. It has no way to confirm anything or add to the checklist, and Undo takes it back.

## How it works

| Step | File | What it does |
| --- | --- | --- |
| Split | `lib/text.ts` | Cuts the message into sentences and clauses and keeps the position of each in the original. Handles chat exports, bullets and headings. |
| Detect | `lib/signals.ts` | Finds tentative words, negatives, dates and budgets. |
| Hindi | `lib/readable.ts`, `lib/hinglish.ts` | Puts Hinglish, Hindi script and chat spellings into plain English for the rules. Cards still quote the client's own words. A sentence with Hindi left over is never settled. |
| Sort | `lib/review.ts` | Turns clauses into cards, merges repeats, spots contradictions, lists missing decisions and ranks up to seven questions. |
| Check | `lib/check.ts` | Compares an edit or a move with the client's words, never with an earlier edit. |
| Board | `lib/board.ts` | Holds the original, the cards and your changes. One function derives everything on screen. |
| Ask AI | `lib/ai.ts`, `lib/aiServer.ts` | Optional. Keeps only points that quote the message word for word, then lets the rules decide which to suggest. Tries `gpt-oss-120b`, then `gpt-oss-20b`. If both fail, the board carries on without them. |
| Draft check | `lib/outgoing.ts` | Compares a pasted external quote to a chosen frozen version. Compares obligations, exclusions, tentative items, responsibilities, service terms, prices and dates. Reads what is listed under headings such as “Not included” and “To decide”, with or without a colon. An offer such as “if you want ordering, we’ll quote it” is not a promise. |
| Sign-off | `lib/agreement.ts`, `lib/clientSnapshot.ts` | Generates a standalone HTML client view. Validates a returned decision against the latest unchanged version. No client account or remote database. |
| Versions | `components/Agreement.tsx` | Compares old and new cards, source quotations, project name and background. Client approval and a local lock are separate states. Locking an unchanged board adds nothing. |
| Refresh | `lib/tab.ts` | Keeps the message, board and AI suggestions for this tab, so a refresh changes nothing. |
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
- On 29 December we wrote ten new messages and their expected answers before running them. It placed 45 of 55 facts (82%) and settled none wrongly. After two fixes it places 49. The rest stay under "Not used yet". A second round of 24 messages the same day placed 99 of 116 (85%) and settled three pieces of work it should have asked about. We fixed those three. [See both scores](evaluation/README.md#fresh-quotes-and-messages--29-december-2026).
- A question chosen for one feature may need rewording. Every question can be edited.
- An edit that rephrases a line with new words can get a "Check this" warning even when the meaning is the same.
- One active board per tab. Saved projects persist in browser storage on the same origin and profile. Local files can have different storage behavior across browsers. Clearing site data removes them. Simultaneous edits from different tabs are unsupported. A storage error is shown if saving fails.
- Client reviews hide common contact details but can still contain confidential business information. Inspect the HTML before sharing. Return files use a version key to prevent accidental mix-ups. Verify the sender separately. A returned name is self-reported.
- Draft checks use phrase matching. Unfamiliar additions, fine-grained timing, combined negation and unusual paraphrases can be missed. An unusual layout can also bring a needless warning. Missing features have no supporting quote of their own. A nearby card is marked as context.
- Website clients can compare ordering, booking and sign-in. All project types accept typed replies and decisions. A selected option becomes a review card. Approval covers the frozen version only.

## Verification

Results on 28 and 29 December 2026:

| Check | Result |
| --- | --- |
| Clean copy | `npm install`, `npm run dev`, `npm test`, `npm run build` and `npm run demo` all work from a fresh clone |
| Types and production build | Passed |
| Unit tests | 1,361 passed in 31 files |
| Browser tests, desktop and phone | 180 in the full set, including the 12 AI tests: 165 passed and none failed. The other 15 were skipped because they only apply to the other screen size. |
| Other browsers | The main journey, from sorting to the quote check and a refresh, also works in Firefox and in WebKit, the engine Safari uses, at iPhone size |
| Every screen state | 35 states, from the first error to the saved projects, checked on phone, tablet and laptop for clipped, squeezed or broken text |
| Light and dark mode | Text on the main screens has at least 4.5:1 contrast in both |
| 20 more project briefs | 40 of 40 runs completed on desktop and phone |
| Quote check | 86 of 86 seeded mistakes flagged, and no false alarms on 47 clean quotes. We fixed the rules using these quotes, so expect a lower score on new ones. On first sight, it flagged 37 of 40 new mistakes and left 16 of 23 new clean quotes alone. [Every round](evaluation/README.md#fresh-quotes-and-messages--29-december-2026). |
| Quote check, offline copy | Five warnings on the risky quote, none on the matching one |
| AI on Groq | No failures on 14 sample chats and no change to any checklist |

These counts describe this build and these examples only. The automated AI tests use simulated replies. Live replies were also checked by hand with fictional messages. No independent client study has been done.

Run the local tests above. For the mocked AI browser suite use a separate test build with GROQ_API_KEY set to a placeholder and E2E_AI set to 1. Restore the production build afterwards. The browser tests use installed Chrome and a Pixel 7 viewport. The optional provider evaluation requires a real key. Never include it in a demo or source archive.

## Roadmap

| Priority | Work | Acceptance check |
| --- | --- | --- |
| 1 · Independent evaluation | Freeze a build and ask an independent reviewer to label 30 consented anonymized chats and 20 changed quotes. | Publish errors, missed promises and false positives on untouched cases before tuning. |
| 2 · Verified approval | Offer an optional authenticated return channel and expiring invitations while retaining offline access. | Wrong recipients, tampered responses and revoked links fail. A reviewer can inspect the audit trail. |
| 3 · Recovery | Add portable project backups with conflict detection for multi-device work. | Restore versions and evidence to a clean browser without overwriting a newer edit. |
| 4 · Language coverage | Expand regional variants and multi-clause draft comparisons, especially changing dates and payment terms. | Beat the frozen benchmark without raising the rate of unsupported confirmations. |

## Built with

Claude Code helped write and test the optional AI feature, the Hinglish and Hindi reading, and the messy chat evaluation. The optional AI models run on Groq.

Next.js, React and TypeScript. Tested with Vitest and Playwright. The typeface is Public Sans, from Fontsource, under the SIL Open Font License. All example messages are fictional.
