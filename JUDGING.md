# BriefReady | Three-minute judging guide

**Team Brain Coders** · Akshay H, Likhith AM, Chinmay N and Hemanth M

A freelancer may understand the request correctly and still send a different promise. BriefReady helps the team catch that mistake before a client reads the quote.

## 1 · Make the board

Open the local demo in Chrome or start the Next.js app using the README. Choose Website and paste this fictional message.

> We need a gallery and a contact form. We might add online ordering later. I will send the photos. No blog.

Choose **Sort into a board**. Trace the gallery to the original sentence. Check that the photos are the client's job, the blog is excluded and ordering stays open. Only the gallery and contact form belong on the freelancer's checklist.

## 2 · Catch a changed promise

Open **Check draft**, choose **Lock v1** and paste this draft.

> We will shoot photos. Gallery. We include checkout. Online ordering is included.

Choose **Check against v1**. Inspect the responsibility change, missing contact form, missing exclusion, unconfirmed ordering and added checkout. Expand a warning to see the frozen source. **Show current card** returns to the live board. For wholly new work the closest card is context only. No source quote can prove that an absent promise was made.

Replace the draft with the following control.

> Gallery and contact form. You supply the photos. No blog. Maybe online ordering later.

Expect no matching warnings. This is a local wording check. It never sends the draft.

## 3 · Collect a decision

1. Open **Client review** and download the HTML. Inspect its content, then open it separately in a browser. This simulates the client's device. No account or server is needed.
2. Expand the three website choices. Browse bookings and sign-in without picking anything. Select only **Cart & online checkout** under ordering. Answer one question, enter a name and tick approval for v1.
3. Download the JSON response. Nothing is returned automatically. In a real project, verify the sender through the channel you already use.
4. Back on the freelancer board, import the JSON. Check the preview before applying. Only the checkout choice should return. New choices are questions for the next scope. They do not rewrite v1.
5. View **History**. Compare v1 to the current board, then lock v2. Compare v1 to v2. Approval remains on v1. A fresh response is required for v2.
6. Refresh. Open **Saved** and reopen the project. Try importing the old response against v2. The version check should reject it.

## 4 · Show the language and privacy boundary

For a second project choose Video and paste the following.

> [11:23] Dev: promo reel chahiye
>
> [11:24] Dev: raw clips meri taraf se

The reel is requested and the client supplies the clips. For Branding try “लोगो चाहिए। प्रिंटिंग नहीं चाहिए।” and inspect the exclusion.

On a server configured with Groq, add a fictional contact address, enable the AI checkbox and inspect the masked preview. Model suggestions require supporting text and can only raise questions or doubts. If the provider is unavailable, demonstrate the same board with AI disabled. The offline file runs the local rules only.

## What the tests establish

| Judge's question | Evidence |
| --- | --- |
| Can an external draft contradict the agreement? | tests/agreement.test.ts checks 16 risky drafts, four safe controls, a bundled responsibility change and altered pricing. |
| Can the client choose without signing? | Approval and feedback are separate fields. Blank answers and unselected options are omitted. |
| Does opening an option change scope? | e2e/agreement.spec.ts opens all three groups and verifies only the selected option returns. |
| Can the AI silently commit work? | tests/ai.test.ts, tests/ai-route.test.ts and e2e/ai.spec.ts exercise the local gate, masking, failures, model fallback and retries. |
| Will the decision survive a reload? | The desktop and phone handoff test reopens the saved board and checks the original approval. |
| How was language accuracy measured? | evaluation/transfer.eval.ts and evaluation/README.md preserve the examples, first-run misses and retest method. |

## Where human review remains necessary

The offline response is a record of a self-reported decision. It does not authenticate a person. A matching version key prevents accidental mix-ups, but someone with the file can edit it. Review the sender and returned answers. The language rules can miss unfamiliar services, complex dates, exceptions and paraphrases. Always compare important promises with the original message.

## Local verification · 27 December 2026

| Check | Observed result |
| --- | --- |
| TypeScript and production builds | Passed, with and without a placeholder AI key |
| Vitest | 1,177 tests passed across 26 files |
| Playwright on desktop Chrome and an emulated phone | 118 passed including reruns. Ten device-specific skips. Eight tests initially matched more than one button and passed after exact button targeting. |
| 20 additional project briefs | 40 of 40 workflows completed. Clipboard and Markdown checks passed on both layouts. The source inputs are in tests/round-two.test.ts. |
| Offline demonstration | Five warnings on the risky quote, zero on the control. Approval without a new choice survived refresh. |
| Evaluation suite | Two local evaluation runs passed. The live provider evaluation was skipped because a key was unavailable. |

The test counts describe these builds and examples only. The Groq adapter was tested using simulated responses. A public deployment and independent client study are outside this verification.
