# Testing

Run `npm ci` first. The browser checks use the Microsoft Edge already on the computer.

| Command | What it checks |
|---|---|
| `npm test` | Reading requests, 25 edit pairs, numbered and conversational replies, conflicts, masking, the AI endpoint, encrypted storage and the 30 accuracy requests |
| `npm run build` then `npm run test:browser` | The built site with the same security headers as Vercel: demo, review, edits, copy, replies, undo, draft check, history, reload, two tabs, deletion, blocked storage, failed AI, seven screens at five widths, and WCAG A and AA rules through axe |
| `npm run build:local` then `npm run test:windows` | The Windows edition opens, saves and survives a restart of the page |
| `npm run test:server` | Encrypted messages, restricted files, edit conflicts and recovery after a restart |
| `node tests/launcher.mjs` | Double launches and busy ports |

To check a deployed copy, set `SITE_URL` first. In PowerShell:

```
$env:SITE_URL = "https://your-site.vercel.app/"; npm run test:browser
```

Screenshots are saved in `test-results`. Automated accessibility rules find only some problems, so also try the keyboard and a screen reader.

No test calls the live AI model.
