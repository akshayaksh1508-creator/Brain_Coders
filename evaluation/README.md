# Evaluation

30 fictional website requests and 25 pairs of edits. The expected answers were written before the first run. The first results stay here unchanged, next to the results after we fixed the reading rules.

```
npm run evaluate
```

## Before and after the fixes, 23 December 2026

| Measure | Target | First run | After the fixes |
| --- | --- | --- | --- |
| Settled cards the message does not support | 0 | 7 of 99 | **0 of 134** |
| Settled facts found | 90% | 94 of 141 (67%) | **134 of 141 (95%)** |
| Open decisions found | 90% | 21 of 27 (78%) | **27 of 27 (100%)** |
| Topics wrongly called missing | none set | 5 | **0** |
| Changed promises caught | 18 of 25 | 20 of 25 | **25 of 25** |
| Harmless rewrites wrongly warned about | at most 5 of 25 | 4 of 25 | **1 of 25** |
| Changed edits that reached the checklist or lost their label | 0 | 0 of 25 | **0 of 25** |
| Requests where every copied line kept its label | all | 30 of 30 | **30 of 30** |

**The second column is not a blind result.** We had read every miss from the first run, in both sets, before changing the rules. It shows that those mistakes are fixed. It does not show how the app does on messages it has never met.

After the fixes, the open set scores 95 of 95 settled facts and the held-back set 39 of 46.

### A second set, scored once

We wrote 10 more requests and 5 more pairs before changing any rule, and scored them once when the rules were done.

| Measure | Result |
| --- | --- |
| Settled cards the message does not support | 2 of 53 |
| Settled facts found | 48 of 49 (98%) |
| Open decisions found | 8 of 8 |
| Changed promises caught | 5 of 5 |
| Harmless rewrites wrongly warned about | 0 of 5 |

Both wrong cards came from one sentence, "The logo and colours are on our Instagram", which was cut in two. That is now fixed. The same person wrote this set and the rules, so expect lower numbers on real messages.

### Where it still slips

**A separate check on 10 other messages was tougher.** It found about 77% of the facts, and about 10 of 60 settled items were wrong. One was a budget: "Keep the total under ₹75,000" became "Keep the total under ₹75". It also tried 12 changed promises, and the app warned about 10. We then fixed figures with commas, spending limits, and edits that drop a word such as "only" or half of a list. We have not repeated that check, so treat it as the fairest guide to new messages.

We also read chattier made-up messages by eye, with no scoring. The first pass over ten of them put several wrong cards on the board, such as "Answer that first" from "the website should answer that first". We fixed the ones we saw. Long, conversational messages remain the weak spot, both for missed requests and for the odd wrong card.

## First run in detail

| Measure | Target | Open set | Held back | Together |
| --- | --- | --- | --- | --- |
| Settled cards the message does not support | 0 | 6 of 79 | 1 of 20 | **7 of 99, missed** |
| Settled facts found | 90% | 71 of 95 | 23 of 46 | **94 of 141 (67%), missed** |
| Open decisions found | 90% | 17 of 20 | 4 of 7 | **21 of 27 (78%), missed** |
| Topics wrongly called missing | none set | 2 | 3 | 5 |
| Changed promises caught | 18 of 25 | 18 of 20 | 2 of 5 | **20 of 25, met** |
| Harmless rewrites wrongly warned about | at most 5 of 25 | 2 of 20 | 2 of 5 | **4 of 25, met** |
| Changed edits that reached the checklist or lost their label | 0 | 0 of 20 | 0 of 5 | **0 of 25, met** |
| Requests where every copied line kept its label | all | 20 of 20 | 10 of 10 | **30 of 30, met** |

Of the 20 changed promises caught, 16 got the stronger "Needs review" warning and 4 got "Check this". Of the 5 not caught, 4 had no card to edit because the sentence was never sorted.

## What the first run showed

- **Editing is the strong part.** No changed edit reached the checklist.
- **Reading is the weak part.** Of 53 facts and decisions it missed, 47 stayed on screen as "Not used yet", where the user can ask about them. Five were folded into another card and one landed in the wrong column.
- **Seven cards were settled without support.** Examples are a greeting read as a page ("Hi team page"), a style word read as a feature ("Quiet") and a visitor count read as work.
- **Common misses:** work described by what people do ("Patients can request an appointment"), other verbs for supplying content ("My nephew is designing the logo") and lists after unfamiliar openings ("comprising", "requires", "just").

## How it is scored

- A fact counts as found when a card in the right column rests on those words and its title names the thing.
- "Settled" means confirmed, provided by the client or ruled out. "Open" means the client was unsure.
- A few cards are marked as reasonable either way. They are neither rewarded nor counted as wrong.
- A pair whose sentence gets no card counts as a changed promise not caught.

## Limits

- The cases were written on the build side, with knowledge of the rules, and labelled once. They have not been checked by an independent reviewer.
- The 20 held-back requests and 10 held-back pairs are not in this repository. They were held back from the public project, not from the person who wrote them.
- All messages are fictional and in English. This says nothing yet about how real clients write.
