# How often are the rules right?

`tests/accuracy/requests.ts` holds 30 fictional requests with the expected label for each point. Twenty were used while improving the rules. Ten were held back and scored once before we looked at them.

| | Confirmed points found | Open points found | Wrongly marked Confirmed |
|---|---|---|---|
| 10 held-back requests, **first run** | 18 of 19 | 53 of 55 | 2 |
| 10 held-back requests, after fixes | 19 of 19 | 55 of 55 | 0 |
| 20 development requests, after fixes | 36 of 36 | 114 of 114 | 0 |

**Use the first row.** The later rows include fixes made after seeing the mistakes, so they show that known problems are gone, not how the rules handle new messages.

"Open" counts unclear and missing points. A wrong Confirmed is the most serious mistake, because it makes a guess look agreed.

## What the first run got wrong

- "People order by phone **now**" was marked Confirmed. It describes today, not the new site.
- A booking feature was confirmed from the sentence "We accept the site once ten test bookings pass", and that definition of done was missed.
- "Can we get the site before the exams?" was not recognised as a deadline.

## AI

One live run on 22 December 2026. Each model was scored alone, together with the rules.

| | Rules alone | With `qwen3.8-27b` | With `gpt-oss-120b` |
|---|---|---|---|
| Points found in 8 hard messages | 3 of 11 | **10 of 11** | 6 of 11 |
| Loose replies put in the right place | 1 of 4 | 4 of 4 | 4 of 4 |
| Points kept right in 10 normal messages | 27 of 27 | 25 of 27 | 27 of 27 |
| Confirmed points it doubted there | 0 | 2 | 0 |
| Failed requests there | 0 | 1 of 10 | 0 of 10 |

The hard messages use Hinglish, typos or needs that are only implied. The normal ones are the held-back requests, which the rules had already been fixed for, so AI could only match or lower that score.

Qwen goes first because it noticed much more. Its two doubts were about a deposit with no amount and a site "like Apple's", and one click overrules a doubt. gpt-oss-120b takes over when Qwen fails.

This is a small test, written with Claude and run once. Models can answer differently next time. Run `npm run test:ai` to repeat it.

## Edit checks

All 25 edit pairs pass: each harmless rewrite is accepted and each changed promise is flagged. The rules were developed with these pairs, so this is a regression test and not an independent score.

## What this does not show

These requests and labels were prepared with Claude. Our Round 1 plan promised labels from two people working separately and sessions with five freelancers. Those are not part of these results.

Run `npm test` to repeat the scores.
