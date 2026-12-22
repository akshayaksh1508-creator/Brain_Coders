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

These scores are for the rules alone. **We have not yet scored the live AI models.** `npm run test:ai` does that with eight harder messages in Hinglish, with typos, or with needs that are only implied. The tests that run without a key use made-up AI answers. They prove the safety rules and the fallback, not how good the models are.

## Edit checks

All 25 edit pairs pass: each harmless rewrite is accepted and each changed promise is flagged. The rules were developed with these pairs, so this is a regression test and not an independent score.

## What this does not show

These requests and labels were prepared with Claude. Our Round 1 plan promised labels from two people working separately and sessions with five freelancers. Those are not part of these results.

Run `npm test` to repeat the scores.
