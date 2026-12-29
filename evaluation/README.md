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

## Messy chats, Hinglish and Hindi, 25 December 2026

Three new sets cover websites, branding and video in Hinglish, Hindi script and hurried English.

- **Open set:** 16 chats and 10 pairs of edits, written before the rules were changed and then used to improve them.
- **First blind round:** 14 chats and 12 pairs written by an AI model, `gpt-oss-120b`. Nobody read them until the rules were finished and committed. They turned out to be almost all English.
- **Second blind round:** 12 chats from the same model, all Hinglish or Hindi. The rules were committed first, then the chats were written, labelled by hand, and scored.

### Open set

| Measure | Before | After |
| --- | --- | --- |
| Settled cards the message does not support | 4 of 43 | **0 of 67** |
| Settled facts found | 47 of 73 (64%) | **73 of 73** |
| Open decisions found | 5 of 10 | **10 of 10** |
| Topics wrongly called missing | 7 | **1** |
| Changed promises caught | 6 of 10 | **9 of 10** |
| Harmless rewrites wrongly warned about | 1 of 10 | **0 of 10** |

These rules were built on these chats, so the second column only shows that the known mistakes are fixed. One label was loosened after the first run: a card for the wedding video edit in request 113 now counts as reasonable.

### Second blind round: Hinglish and Hindi

| Measure | Rules before this work | First score | After fixing the misses |
| --- | --- | --- | --- |
| Settled cards the message does not support | 5 of 19 | **1 of 36** | 0 of 51 |
| Settled facts found | 22 of 74 (30%) | **46 of 74 (62%)** | 55 of 74 (74%) |
| Open decisions found | 0 of 6 | **0 of 6** | 3 of 6 |

**The middle column is the fair guide to new Hinglish messages.** The rules now find about twice as much and get far less wrong, but they still miss more than a third.

Fixed after the first score: "koi … nahi" (no …), "deadline 20 Feb" after a budget, "Kya aap SSL setup bhi karte ho?" and missing Hindi words. The one wrong card, "Design modern ho" under ruled out, is fixed too.

Still missed:

- **Sentences mixing several needs in Hindi script**, such as "20/12 को भेज दूँगी रॉ फुटेज, आप एडिट कर देना" and "लोगो और बैनर चाहिए, पर बहुत flashy नहीं".
- **Doubts in the client's own words**, such as "Mujhe doubt hai ki loading speed fast rahegi?"
- **Short style notes**, such as "Modern vibe" and "Simple design".
- **"Background music bina lyrics ke"** (without lyrics). An early fix read "संगीत बिना" (no music) as "music", the opposite. Now any sentence with leftover Hindi is held back instead.

### First blind round: mostly English

| Measure | Rules before this work | First score, the model's labels | First score, corrected labels | After fixing the misses |
| --- | --- | --- | --- | --- |
| Settled cards the message does not support | 3 of 20 | 15 of 20 | **2 of 20** | 0 of 28 |
| Settled facts found | 23 of 38 (61%) | 5 of 20 (25%) | **25 of 38 (66%)** | 32 of 38 (84%) |
| Open decisions found | 10 of 14 (71%) | 8 of 18 (44%) | **10 of 14 (71%)** | 14 of 14 |

**The third column is the fair guide to new English chats.** The gain over the old rules is small: 61% to 66%. The first and last columns also use the corrected labels.

**Why the labels were corrected.** The model labelled its own chats, and we found the labels were poor. They left out plain requests such as "Also need contact form", so a correct card counted as wrong. One said the client would supply the logo they were asking for. We rewrote them after taking the first score and before changing any rule. That is a judgement made on the build side, so both scores are here. The original labels are in `blind.json` and ours are in `blindLabels.ts`.

**The 12 blind pairs scored badly.** 7 changed promises were caught, 5 had no card to edit, and 6 harmless rewrites got a needless warning. None of the changed edits reached the checklist. Most of these pairs rewrite a whole message inside one card, which people rarely do, but the needless warnings are real. We did not correct or drop them.

### What it got wrong, and what we did

| Miss | Now |
| --- | --- |
| "Let's chat" became a confirmed task | Fixed. Treated as small talk |
| "Not too flashy" was ruled out as if it were a feature | Fixed |
| "चाहते हैं" (we want) was not read as a request | Fixed |
| "Hosting कहाँ से?" was left unused | Fixed. Becomes a question |
| "Got product pics", "Will provide our kitchen space" | Fixed. Listed as provided by the client |
| "Do you do business cards too?" | Fixed. Becomes a question |
| "need a 30 sec video" after a dash | Fixed |
| "now just an info site will do" | Still missed |
| "need help uploading our product photos" | Still missed |
| "Something snappy with our logo, background music, and voiceover" | Still missed. No verb says it is wanted |
| "restaurant का website बनवाना चाहते हैं" | Read, but a plain "we want a website" gets no card of its own |

Everything still missed stays on screen as "Not used yet", or its words are shown on another card.

### What AI adds

Each model was run once on the 14 blind chats, with the rules as they stood at the first blind score. This counts how many of the model-labelled facts have any card on the board. It does not judge how good the questions are.

| | Facts on the board | Questions added | Chats that failed | Changes to the checklist |
| --- | --- | --- | --- | --- |
| Rules alone | 26 of 38 | | | |
| With `gpt-oss-120b` | 29 of 38 | 9 | 0 of 14 | **0** |
| With `qwen3.8-27b` | 32 of 38 | 9 | 2 of 14 | **0** |

We ran it again on 28 December 2026 with the current rules and the two models the app uses now. The rules have been improved on these chats since, so this is not a blind score. It counts every suggestion as accepted. In the app the user accepts or dismisses each one.

| | Facts on the board | Questions suggested | Chats that failed | Changes to the checklist |
| --- | --- | --- | --- | --- |
| Rules alone | 34 of 38 | | | |
| With `gpt-oss-120b` | 37 of 38 | 10 | 0 of 14 | **0** |
| With `gpt-oss-20b` | 35 of 38 | 5 | 0 of 14 | **0** |

Some questions were useful, such as "Which month is the 5th?". Others were generic, such as asking how many pages are needed. The two failures fall back to the other model in the app.

To repeat it, set `GROQ_API_KEY` and `EVAL_AI=1`, then run `npm run evaluate`. It uses the free daily allowance and takes about two minutes.

### What this does not show

No real client wrote any of these chats. Model-written Hinglish is tidier than the real thing. While building the rules we also read 16 other model-written chats, without scoring them. The next step is to score chats from real freelancers, with names removed and labels written by someone who has not seen the rules.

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
- All messages are fictional. This says nothing yet about how real clients write.


## Synthetic transfer test · 27 December 2026

The source and expected columns are in [transfer.eval.ts](transfer.eval.ts). Run `npm run evaluate`. We wrote the checks before the first run and reused them after fixes. Each chat tests one fact with a supporting quotation in the expected column. Each quote pair tests a specific warning on the changed text and counts false alarms on the original. These are synthetic regression checks. They do not establish accuracy on real client conversations.

| Measure | First run | After fixes on the same inputs |
| --- | --- | --- |
| Chat facts found | 6/12 | 12/12 |
| Changed promises detected | 5/6 | 6/6 |
| Safe drafts without warnings | 6/6 | 6/6 |

| Missed case | Change |
| --- | --- |
| 1 · Polite instruction to avoid printing | Recognize the negative instruction after the object. |
| 2 and 4 · Clips and photos from the sender | Interpret “meri taraf se” for specific assets and preserve the original span. |
| 5 · Printing in Hindi script | Normalize the printing term before reading the exclusion. |
| 7 · A conditional colour palette | Ask a branding question and leave it out of agreed work. |
| 9 · Orders deferred for now | Preserve the time limit in the exclusion. |
| Pair 3 · Blog included | Match login at word boundaries so the end of “blog” and the start of “included” cannot merge. |

Separate tests in tests/agreement.test.ts cover 16 tricky external drafts, four safe counterparts and additional price, responsibility, version and file-validation cases. The two-device browser scenario is e2e/agreement.spec.ts. Live results for this revision are unverified without a provider key.

## Fresh quotes and messages · 29 December 2026

63 quotes and 24 messages, with their expected answers, are in [fresh.ts](fresh.ts). Each round was written after the rules had changed, and scored once before anyone read its misses. Run `npm run evaluate` to repeat it.

### Quotes

40 quotes have one mistake each: extra work, missing work, a job given to the wrong person, a different price or a different date. The other 23 keep the agreement. They are written the way people send them: letters, short emails, WhatsApp messages, ticks and crosses, numbered proposals, itemised prices and one in Hinglish.

| Round | Mistakes flagged, old rules | First score, new rules | Correct quotes left alone, old rules | First score, new rules |
| --- | --- | --- | --- | --- |
| 1 | 15 of 17 | 17 of 17 | 5 of 8 | 8 of 8 |
| 2 | 9 of 10 | 9 of 10 | 1 of 6 | 2 of 6 |
| 3 | 11 of 13 | 11 of 13 | 5 of 9 | 6 of 9 |
| **Together** | 35 of 40 (88%) | **37 of 40 (93%)** | 11 of 23 (48%) | **16 of 23 (70%)** |

**The first scores are the fair guide to a new quote.** It seldom misses a real change. It still warns about some correct quotes, so read a warning before you act on it. Round 1 looked perfect because its styles were close to the ones we had just fixed. Rounds 2 and 3 used other styles and showed the gaps.

After fixing what each round showed, all 40 mistakes are flagged and all 23 correct quotes pass. Fixed along the way:

- Headings without a colon, with a number in front, or that are also an item, such as “Gallery page” above its own bullets.
- “Not part of this quote”, “another time” and “if you decide you want it” no longer count as promises. “At no extra cost” and “when the site goes live, we’ll add…” still do.
- “Our photographer” and “our guy” are our side. “Could you send the photos?” and “aap bhejenge” are the client’s.
- Instalments that add up to the agreed price are accepted. An itemised quote with no agreed price gets one warning, not one for every line.
- A 12,000-character quote against 95 cards took 39 seconds. It now takes about a quarter of a second.

### Messages

| Measure | Rules before this work | First score with the new rules | After fixing the misses |
| --- | --- | --- | --- |
| Facts placed in the right column | 98 of 116 (84%) | **99 of 116 (85%)** | 112 of 116 |
| Work settled that the client left open or ruled out | 3 | **3** | 0 |

**The middle column is the fair guide to new English messages.** The new rules fix the mistakes they were written for, such as a wedding date read as the launch date, but new messages still bring new phrasing. The three wrong cards were "lose the forum", "The events page is less important, it can come later" and "The sticker isn’t urgent". All three are fixed. What it misses stays on screen under “Not used yet”, or as a question.

These were written on the build side, with knowledge of the rules. An independent set is still the next step.
