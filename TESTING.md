# Testing

Run `npm ci` first. The browser checks use the Microsoft Edge already on the computer.

| Command | What it checks |
|---|---|
| `npm test` | Reading requests, 25 edit pairs, numbered and conversational replies, conflicts, masking, the AI endpoint and its fallback, what AI may change, encrypted storage and the 30 accuracy requests |
| `npm run build` then `npm run test:browser` | The built site with the same security headers as Vercel: demo, review, edits, copy, replies, undo, draft check, history, reload, two tabs, deletion, blocked storage, failed AI, seven screens at five widths, and WCAG A and AA rules through axe |
| `npm run build:local` then `npm run test:windows` | The Windows edition opens, saves and survives a restart of the page |
| `npm run test:server` | Encrypted messages, restricted files, edit conflicts and recovery after a restart |
| `node tests/launcher.mjs` | Double launches and busy ports |

To check a deployed copy, set `SITE_URL` first. In PowerShell:

```
$env:SITE_URL = "https://your-site.vercel.app/"; npm run test:browser
```

Screenshots are saved in `test-results`. Automated accessibility rules find only some problems, so also try the keyboard and a screen reader.

## Live AI

No other test calls a live model. To score both, put `GROQ_API_KEY=` and your key in a file named `.env`, which Git ignores. Then run:

```
npm run test:ai
```

It takes about a minute and a half and makes 12 requests to each model, plus a retry for any request that hits the limit. Use `npm run test:ai -- normal` for the ten held-back requests, which takes about a minute.
