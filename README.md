# BriefReady

Paste a client's message. BriefReady shows what they confirmed, what is still unclear and what they never mentioned. It then writes the questions to send back.

Built by **Brain Coders** (Atria Institute of Technology) for CodeWarriors India 2026.

![A bakery request being reviewed, with each point linked to the client's words](docs/review.png)

## The idea

Your client wrote "We **might** need online ordering." Someone tidies the brief to "We need online ordering." One deleted word has turned a maybe into a promise.

BriefReady compares every edit with the client's own words. If the promise changed, the line is marked **Needs review** and stays off the build checklist. Harmless rewording, such as "three pages" to "3 pages", passes.

## Try it in two minutes

1. On the first screen, choose **Delete "might"** to see the check work.
2. Choose **Bakery**, then **Review this request**. Select any underlined phrase to see the point it supports.
3. Open **Questions** and choose **Copy questions**.
4. Open **Reply** and paste this answer:

   ```
   1. WhatsApp
   2. INR 40000, fixed
   3. Orders reach us and all pages work on mobile
   4. I will buy the domain and hosting
   5. Maybe
   ```

   Four answers update the brief. "Maybe" waits for you.
5. Open **Checklist**, then **Export** the brief. Suggestions and open points keep their labels as plain text.

## What it does

- Links every confirmed or unclear point to the exact words it came from, and says why a point is unclear.
- Lists sentences it left out, so nothing disappears silently.
- Asks up to seven questions, ordered by how much the answer could change the quote.
- Matches numbered replies to the questions that were sent, including short ones such as "2 no".
- Applies clear answers and holds vague, conflicting or unexpected ones for review. Every update can be undone.
- Compares a draft written elsewhere with what the client confirmed.
- Keeps a history of every version.

## Privacy

The public site has no accounts. Projects are stored in the visitor's own browser and are never uploaded. Clearing site data removes them, and they do not follow you to another device.

AI is off unless the user allows it for that message. Email addresses, links and phone numbers are masked in the browser first, and the masked copy is shown before it is sent to Groq. Names and business details can remain, so the preview matters.

## How AI is used

**AI looks for what the rules miss. The rules decide what is confirmed.**

- AI can add a point as Unclear, with a reason and a question. It must quote the message exactly, or the point is dropped.
- AI can doubt a point that the rules confirmed. One click overrules it.
- AI can choose where a client's answer belongs when the rules cannot. A person approves it before it changes the brief.
- AI can never mark anything as Confirmed.
- If the main model is full, slow or gives a bad answer, a second model is tried. If that fails too, the rules finish the review and the page says so.

## Run it

Needs Node.js 24 or newer.

```
npm ci
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run build` | Type check and build the public site into `dist` |
| `npm test` | Rules, replies, storage and accuracy tests |
| `npm run test:browser` | Full journey in Microsoft Edge against the build |
| `npm run build:local` | Rebuild the Windows edition in `release` |

[TESTING.md](TESTING.md) has more detail, [ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the design and [ACCURACY.md](docs/ACCURACY.md) reports how often the rules are right.

### Deploy to Vercel

Import the repository. `vercel.json` already sets the build command, output folder and security headers. To offer optional AI, add a Groq key as an environment variable named `GROQ_API_KEY`, then deploy again. Without it the AI option is hidden and everything else works.

### Windows edition

To use AI here, put `GROQ_API_KEY=` and your key in a file named `.env` in this folder, then restart the app. Git ignores that file.

Double-click `Start-BriefReady.cmd`. It runs the same app offline and keeps projects in an encrypted database that only your Windows account can open. Back up the whole `.local` folder with the app closed.

## Known limits

- The rules read English requests for websites. Optional AI noticed most points in a small Hinglish and typo test, but it always leaves them unclear.
- The free AI allowance is shared by everyone using the site.
- They will miss some rewrites and flag some harmless ones. A person should read every brief before sending it.
- There is no sync between devices.

## AI and other tools used

- **Claude**, through Claude Code, helped write and test the public version, including rules, interface, tests and documentation. Claude and ChatGPT also helped prepare our Round 1 plan.
- **Groq** runs the optional models inside the product: `qwen3.8-27b` first, then `gpt-oss-120b`.
- Libraries: React, Zod, Lucide icons, jose, Vite, Vitest, Playwright and axe. See [Third-party-licenses.txt](Third-party-licenses.txt).
- Crumb & Co., FitLife Yoga Studio and all sample messages are fictional.
