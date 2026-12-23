import {
  read,
  background,
  title,
  topic,
  question,
  questions,
  segments,
  wording,
  flagConflicts,
  tasks,
  safe,
  type Item,
  type Suggestion,
} from "./engine.js";
import { mask, normal } from "./rules.js";
import {
  amounts,
  budgetsDisagree,
  currencies,
  impossibleDate,
  noDecision,
  opposite,
  settleOr,
} from "./facts.js";
const dropSender = (line: string) =>
  line
    .trim()
    .replace(
      /^[\u200e\u200f]?(?:\[[\d/: .,apm\u202f-]+\]\s*|[\d/: .,apm\u202f-]+ - )[^:\n]{1,80}:\s*/i,
      "",
    );
export function cleanReply(raw: string) {
  return raw
    .split(/\r?\n/)
    .map((line) => dropSender(line).replace(/^(?:\d{1,2}[.)]|[-•*])\s+/, ""))
    .join("\n")
    .trim();
}
// A second sentence often describes how to implement the previous answer.
// Join only complementary evidence within the same message. Competing
// amounts, commitments and tentative answers still require review.
function combineDetails(text: string, parsed: Item[]) {
  const out: Item[] = [];
  for (const row of parsed) {
    const prev = out.at(-1);
    const gap = prev && text.slice(prev.at + prev.quote.length, row.at);
    if (
      !prev ||
      prev.area !== row.area ||
      prev.at + prev.quote.length >= row.at ||
      !gap ||
      !/^[ \t]+$/.test(gap)
    ) {
      out.push(row);
      continue;
    }
    const a = prev.quote,
      b = row.quote;
    const detail =
      (row.area === "Budget" &&
        safe(prev) &&
        /^(?:this|that|it) is (?:the |our )?(?:maximum|fixed|final|absolute) (?:amount|limit|budget)\b/i.test(
          b,
        ) &&
        !/\d|[₹$€£]/.test(b)) ||
      (row.area === "Hosting" &&
        safe(prev) &&
        /\b(?:buy|purchase|arrange|provide|pay for)\b/i.test(a) &&
        /\b(?:domain|hosting)\b/i.test(a) &&
        /\bdeploy\w*\b/i.test(b) &&
        !/\b(?:purchase|buy|domain|hosting)\b/i.test(b)) ||
      (row.area === "Features" &&
        safe(prev) &&
        topic(a) === topic(b) &&
        ((topic(a) === "Bookings" &&
          /\b(?:book now|booking)\b.*\b(?:button|form|open|select)\b/i.test(
            b,
          )) ||
          (topic(a) === "Sign-in" &&
            /\baccount\b/i.test(a) &&
            /\b(?:otp|password|sign in using|log in using)\b/i.test(b)))) ||
      (row.area === "Style" &&
        /^(?:we|i) (?:like|love)\b/i.test(a) &&
        /\b(?:websites?|sites?|designs?|layouts?)\b/i.test(a) &&
        /\b(?:theme|colou?rs?|fonts?)\b/i.test(b));
    if (
      !detail ||
      (!safe(row) && row.area !== "Budget") ||
      /\b(?:not|instead|maybe|might|may|possibly|optional|or|no longer|don't|won't|cannot)\b|\?/i.test(
        b,
      )
    ) {
      out.push(row);
      continue;
    }
    const quote = text.slice(prev.at, row.at + b.length);
    out[out.length - 1] = {
      ...prev,
      quote,
      text: quote,
      status: "Confirmed",
      question: question(prev.area, quote),
    };
  }
  return out;
}
// For callers that only need the rows, such as the tests.
export function analyseReply(raw: string, items: Item[]) {
  return planReply(raw, items)
    .map((p) => p.row)
    .filter((i) => !yesOrNo.test(i.quote));
}

function featureKey(s: string) {
  const type = topic(s);
  if (
    type === "Ordering" &&
    !/\b(order\w*|checkout|cart|whatsapp|menu only|pickup)\b/i.test(s)
  )
    return "Payments";
  if (type) return type;
  if (/\bcontact\b/i.test(s)) return "Contact";
  const category = s.match(
    /\b(blog|gallery|newsletter|forms?|search|map|chat|dashboard|registration|subscription|reviews?|delivery|store|shop|catalog|integration|filter|languages?)\b/i,
  );
  return category?.[0].toLowerCase().replace(/s$/, "") || "";
}
// A short answer such as "No" is only identifiable through its question.
const itemKey = (i: Item) => featureKey(wording(i)) || featureKey(i.question);
function relatedItems(candidate: Item, items: Item[]) {
  const same = items.filter(
    (x) =>
      x.area === candidate.area &&
      x.area !== "Other" &&
      !x.id.startsWith("idea-"),
  );
  const group = same.filter((x) => x.conflict);
  if (group.length && group.length === same.length)
    // Both sides of a clash wait for the same answer.
    if (new Set(group.map((x) => x.question)).size === 1) return [group[0]];
  if (candidate.area !== "Features") return same;
  const key = itemKey(candidate);
  const matches = same.filter((x) => !!key && itemKey(x) === key);
  if (
    matches.length > 1 &&
    matches.every((x) => x.conflict && x.question === matches[0].question)
  )
    return [matches[0]];
  if (matches.length) return matches;
  return same.filter((x) => x.status === "Missing");
}

export function applyAnswers(
  items: Item[],
  answers: Item[],
  done: string[],
  omit: string[],
) {
  let next = items.slice();
  const replaced = new Set<string>();
  for (const row of answers) {
    const previous = next.find((x) => x.id === row.match);
    const value = { ...row, idea: previous?.idea };
    if (previous) {
      replaced.add(previous.id);
      next = next
        .filter(
          (x) =>
            x === previous ||
            !(
              previous.conflict &&
              x.conflict &&
              x.question === previous.question
            ),
        )
        .map((x) => (x === previous ? value : x));
    } else next.push(value);
  }
  next = flagConflicts(next);
  const checks = new Set(done);
  const work = tasks(next);
  const original = tasks(items);
  const progress = work
    .filter(
      (t) =>
        checks.has(t.id) ||
        (t.source.match &&
          original.some(
            (old) =>
              old.source.id === t.source.match &&
              old.text === t.text &&
              checks.has(old.id),
          )),
    )
    .map((t) => t.id);
  return {
    items: next,
    done: progress,
    omit: omit.filter((id) => !replaced.has(id)),
  };
}

// A reply can answer several questions at once. Never guess between competing
// values for the same requirement or overwrite unrelated work in a shared area.
export function reconcileReply(
  rows: Item[],
  items: Item[],
  done: string[],
  omit: string[],
  target: string | ReadonlySet<Item> = "",
) {
  const applied: Item[] = [],
    pending: Item[] = [];
  for (const row of rows) {
    const previous = items.find((x) => x.id === row.match);
    const explicit =
      typeof target === "string"
        ? rows.length === 1 && !!target && target === row.match
        : target.has(row);
    const unique =
      !!previous && rows.filter((x) => x.match === row.match).length === 1;
    const scope =
      !!previous && (explicit || relatedItems(row, items).length === 1);
    const crossTopic = rows.some((x) => x !== row && x.at === row.at);
    const incidentalDate =
      row.area === "Deadline" &&
      /\b(photos?|logos?|text|images?|content|assets?|payment|pay|domain)\b/i.test(
        row.quote,
      ) &&
      !/\b(launch|deadline|go live|live by)\b/i.test(row.quote);
    const partOnly =
      previous &&
      safe(previous) &&
      ((row.area === "Content" &&
        [/\bphotos?\b|\bimages?\b/i, /\btext\b|\bcopy\b/i, /\blogos?\b/i].some(
          (re) => re.test(previous.quote) && !re.test(row.quote),
        )) ||
        (row.area === "Hosting" &&
          [/\bdomain\b/i, /\bhost\w*\b/i].some(
            (re) => re.test(previous.quote) && !re.test(row.quote),
          )) ||
        (row.area === "Pages" &&
          !/\d+ pages?|(?:one|two|three|four|five|six|seven|eight|nine|ten) pages?|only|instead/i.test(
            row.quote,
          )));
    const conflicting =
      /\b(either|or|instead of|not sure|between|up to you|maybe|possibly|undecided|tbc|tbd)\b/i.test(
        settleOr(row.quote),
      );
    if (
      !partOnly &&
      safe(row) &&
      // A person approves every place that AI chose.
      row.ai !== "matched" &&
      unique &&
      scope &&
      row.area === previous?.area &&
      !incidentalDate &&
      !conflicting &&
      (!crossTopic || !safe(previous))
    ) {
      applied.push(row);
    } else pending.push(row);
  }
  return { ...applyAnswers(items, applied, done, omit), applied, pending };
}

export type Slot = { number: number; question: string; item?: Item };
export type Answer = { key: string; row: Item; linked: boolean };

// The numbers in a reply refer to the list the client received. Work from the
// copied text, so later changes to the brief never renumber old questions.
export function questionSlots(
  items: Item[],
  sent = "",
  omit: string[] = [],
): Slot[] {
  const list = sent.trim()
    ? sent
        .trim()
        .split(/\n(?=\d{1,2}\. )/)
        .map((s) => s.replace(/^\d{1,2}\. /, "").trim())
    : questions(items)
        .filter((i) => !omit.includes(i.id))
        .map((i) => i.question);
  return list.map((q, index) => ({
    number: index + 1,
    question: q,
    item: items.find((i) => i.question === q && !safe(i)),
  }));
}

type Block = { number?: number; text: string };
function splitBlocks(raw: string, slots: Slot[]): Block[] {
  let text = raw.split(/\r?\n/).map(dropSender).join("\n");
  // A pasted question becomes the number it stands for.
  for (const s of slots)
    if (s.question)
      text = text
        .split(s.question)
        .join("\n" + s.number + ") ")
        .replace(/(^|\n)\s*\d{1,2}[.)]\s*\n(\d{1,2}\) )/g, "$1$2");
  text = text.replace(
    /(\s)(?=\d{1,2}\)\s)|([.!?]\s+)(?=\d{1,2}\.\s+\S)/g,
    (_, gap, stop) => (stop || gap) + "\n",
  );
  // Quick typists write "1 yes" and "2 no" without any punctuation.
  const loose = text
    .split("\n")
    .map((l) => Number(l.match(/^\s*(\d{1,2})\s+\S/)?.[1] || 0))
    .filter(Boolean);
  if (
    slots.length > 1 &&
    loose.length > 1 &&
    loose[0] < 3 &&
    loose.every((n, i) => n <= slots.length && (!i || n > loose[i - 1]))
  )
    text = text.replace(/^(\s*\d{1,2})\s+(?=\S)/gm, "$1) ");
  const blocks: Block[] = [];
  for (const line of text.split("\n")) {
    const label = line.match(
      /^\s*(?:q(?:uestion)?\s*|a(?:ns(?:wer)?)?\s*)?(\d{1,2})(?:\s*[.):]\s+|\s+[-–—]\s+(?=\D))/i,
    );
    const body = (label ? line.slice(label[0].length) : line)
      .replace(/^\s*(?:a|ans|answer|reply)\s*[:-]\s*/i, "")
      .replace(/^\s*[-•*]\s+/, "");
    const last = blocks.at(-1);
    if (label) blocks.push({ number: +label[1], text: body });
    else if (last?.number && !last.text.trim()) last.text = body;
    else if (last && (last.number || last.text)) last.text += "\n" + body;
    else blocks.push({ text: body });
  }
  return blocks
    .map((b) => ({ ...b, text: b.text.trim() }))
    .filter((b) => b.text);
}

const yesOrNo = /^(?:yes|no|yeah|yep|nope)[,.! ]*$/i;
const thanks =
  /^(?:ok(?:ay)?|sure|agreed|looks good|sounds good|fine|great|thanks|thank you|hi|hello)[,.! ]*$/i;
const doubts =
  /\b(?:not sure|maybe|might|may|perhaps|possibly|probably|depends|later|tbd|tbc|either|or|unsure|undecided|don['’]t know|(?:you|u) decide|up to (?:you|u)|your choice|whatever|any(?:thing)?)\b|\?/i;
const doubtful = {
  test: (s: string) =>
    doubts.test(settleOr(s)) || noDecision.test(s) || !!impossibleDate(s),
};
const continues =
  /^(?:they|this|it|that|everything|all of)\b|^(?:i|we|customers|users|visitors|people) (?:should|must|can|will|would) also\b/i;
// "Yes" answers one closed question. It cannot choose a provider or a price.
const isClosed = (q: string) =>
  (q.match(/\?/g) || []).length === 1 &&
  /^(?:should|do|does|did|is|are|will|would|can|could|shall|have|has)\b/i.test(
    q,
  );

// Several sentences may describe one decision. Two that disagree never merge.
function contradicts(area: Item["area"], a: string, b: string) {
  const [x, y] = [a, b].map((t) => segments(t).map((s) => s.quote));
  if (area === "Budget") return budgetsDisagree([...x, ...y]);
  if (area === "Deadline" || area === "Pages") return true;
  return x.some((p) => y.some((q) => opposite(p, q)));
}
const settled = (i: Item) => i.status === "Confirmed";
function belongs(group: Item, row: Item) {
  if (!settled(group)) return false;
  // What must work at handover often runs over several sentences.
  if (group.area === "Handover" && continues.test(row.quote)) return true;
  if (row.area === "Other") return continues.test(row.quote);
  return (
    settled(row) &&
    group.area === row.area &&
    (row.area !== "Features" ||
      (!!itemKey(row) && itemKey(row) === itemKey(group)))
  );
}
const joined = (group: Item, quote: string): Item => ({
  ...group,
  part: undefined,
  quote,
  text: quote,
});

// Used when a person says which question an answer belongs to.
export function answerFor(row: Item, about: Item): Item {
  const next = {
    ...row,
    match: about.id,
    area: about.area,
    title: about.title,
    question: about.question,
  };
  const short = yesOrNo.test(row.quote);
  if (!short && row.area !== "Other" && row.ai !== "found") return next;
  const clear = short
    ? isClosed(about.question)
    : !doubtful.test(row.quote) && !thanks.test(row.quote);
  return {
    ...next,
    status: clear ? "Confirmed" : "Unclear",
  };
}

// Turns a pasted reply into one row per decision and says which open question
// each row answers. Nothing is applied here.
export function planReply(
  raw: string,
  items: Item[],
  sent = "",
  omit: string[] = [],
  assigned: Record<string, string> = {},
  points: Suggestion[] = [],
): Answer[] {
  const slots = questionSlots(items, sent, omit);
  const blocks = splitBlocks(raw, slots);
  const batch = crypto.randomUUID();
  const suits = (row: Item, about: Item) =>
    row.area === about.area &&
    (row.area !== "Features" ||
      !itemKey(row) ||
      itemKey(row) === itemKey(about));
  const elsewhere = (row: Item, about: Item) => {
    if (about.area === "Other") return false;
    if (
      about.area === "Handover" &&
      !["Budget", "Deadline", "Hosting"].includes(row.area) &&
      !(
        row.area === "Pages" &&
        /\d+ (?:pages?|screens?)/.test(normal(row.quote))
      )
    )
      return false;
    const options = relatedItems(row, items);
    return options.length === 1 && options[0].id !== about.id;
  };
  type Draft = {
    row: Item;
    slot?: Slot;
    numbered: boolean;
    bare: boolean;
    block: number;
  };
  const drafts: Draft[] = [];
  const answered = (slot: Slot | undefined, quote: string) =>
    !!slot &&
    !slot.item &&
    items.some(
      (i) => safe(i) && i.question === slot.question && i.quote === quote,
    );
  const short = (
    quote: string,
    slot: Slot | undefined,
    numbered: boolean,
    block: number,
  ) => {
    const about = slot?.item;
    const area = about?.area || "Other";
    const clear = yesOrNo.test(quote)
      ? !!about && isClosed(about.question)
      : !!about &&
        !thanks.test(quote) &&
        !doubtful.test(quote) &&
        !(
          area === "Budget" &&
          !(amounts(quote).length && currencies(quote).size)
        ) &&
        !(area === "Deadline" && !/\d|day\b|tomorrow/i.test(quote));
    drafts.push({
      slot,
      numbered,
      bare: true,
      block,
      row: {
        area,
        id: "",
        at: 0,
        quote,
        text: quote,
        title: about?.title || "Client’s answer",
        status: clear ? "Confirmed" : "Unclear",
        question:
          about?.question ||
          "Could you clarify what you mean by “" + quote + "”?",
        reply: true,
        match: about?.id || "",
      },
    });
  };
  for (const [order, block] of blocks.entries()) {
    const numbered = block.number !== undefined;
    const slot = numbered
      ? slots.find((s) => s.number === block.number)
      : undefined;
    // Outside a numbered list, every line may be its own answer.
    const lines = numbered ? [block.text] : block.text.split("\n");
    const isBare = (s: string) =>
      yesOrNo.test(s.trim()) || thanks.test(s.trim());
    if (lines.every((l) => isBare(l) || !l.trim())) {
      for (const l of lines) {
        const quote = l.trim().replace(/[,.! ]+$/, "");
        if (
          !quote ||
          (!numbered && thanks.test(quote)) ||
          answered(slot, quote)
        )
          continue;
        short(quote, slot, numbered, order);
      }
      continue;
    }
    if (
      slot?.item &&
      noDecision.test(block.text) &&
      !/[.!?]\s+\S/.test(block.text)
    ) {
      short(block.text.replace(/[.! ]+$/, ""), slot, true, order);
      continue;
    }
    const rows = combineDetails(
      block.text,
      // The question number already says what a numbered answer is about.
      read(block.text, numbered ? [] : points, true),
    );
    const useful = rows.filter(
      (i, n) =>
        !isBare(i.quote) &&
        // A definition of done mentions features without ordering them again.
        !(
          i.area === "Features" &&
          rows.some((x) => x.at === i.at && x.area === "Handover")
        ) &&
        rows.findIndex(
          (x) => x.area === i.area && wording(x) === wording(i),
        ) === n,
    );
    if (
      numbered &&
      useful.every((i) => i.area === "Other") &&
      !block.text.includes("\n")
    ) {
      const quote = block.text.replace(/[.! ]+$/, "");
      if (!answered(slot, quote)) short(quote, slot, true, order);
      continue;
    }
    const about = slot?.item;
    // "Razorpay" is enough when the question asks for a provider.
    if (
      about &&
      useful.length &&
      block.text.trim().split(/\s+/).length < 5 &&
      useful.every((row) => suits(row, about)) &&
      !useful.every(settled)
    ) {
      short(block.text.replace(/[.! ]+$/, ""), slot, true, order);
      continue;
    }
    // The number already says what this answers, even when the client uses
    // words that belong to another part of the brief.
    if (
      about &&
      useful.length &&
      !useful.some((row) => suits(row, about) || elsewhere(row, about))
    ) {
      const quote = block.text.replace(/\s*\n\s*/g, " ");
      drafts.push({
        slot,
        numbered,
        bare: true,
        block: order,
        row: {
          ...useful[0],
          area: about.area,
          title: about.title,
          question: about.question,
          at: 0,
          quote,
          text: quote,
          status:
            doubtful.test(quote) ||
            (about.area === "Budget" && !currencies(quote).size) ||
            (about.area === "Deadline" && !/\d|day\b|tomorrow/i.test(quote))
              ? "Unclear"
              : "Confirmed",
        },
      });
      continue;
    }
    const main = about && useful.find((row) => suits(row, about));
    let group: Draft | undefined;
    for (const row of useful) {
      // A stray keyword in the answer is not a second decision.
      if (
        main &&
        row !== main &&
        row.at === main.at &&
        row.area !== main.area &&
        !settled(row)
      )
        continue;
      if (
        group &&
        group.row.at + group.row.quote.length <= row.at &&
        belongs(group.row, row)
      ) {
        const quote = block.text
          .slice(group.row.at, row.at + row.quote.length)
          .replace(/\s*\n\s*/g, " ");
        if (!contradicts(group.row.area, group.row.quote, row.quote)) {
          const at = group.row.at;
          // Keep the raw span while measuring, then store the tidy text.
          group.row = { ...joined(group.row, quote), at };
          continue;
        }
      }
      group = { row, slot, numbered, bare: false, block: order };
      drafts.push(group);
    }
  }
  const fits = (d: Draft) =>
    !!d.slot?.item && (d.bare || suits(d.row, d.slot.item));
  // One answer under the wrong number may be a slip, so a person decides.
  // Several mean the client used their own numbering, so the topics decide.
  const strays = drafts.filter(
    (d) =>
      sent.trim() &&
      d.numbered &&
      !d.bare &&
      d.row.area !== "Other" &&
      !drafts.some((x) => x.slot === d.slot && fits(x)) &&
      !(d.slot && retired(d.slot, d.row)),
  );
  // The brief may have moved on since the list was sent.
  function retired(slot: Slot, row: Item) {
    if (slot.item) return false;
    const old = items.find((i) => i.question === slot.question);
    return !old || old.area === row.area;
  }
  const ownNumbers = new Set(strays.map((d) => d.slot?.number)).size > 1;
  let linked = drafts.map((d) => {
    let match = "",
      byNumber = false;
    if (fits(d)) {
      match = d.slot!.item!.id;
      byNumber = true;
    } else if (!d.bare && (ownNumbers || !strays.includes(d))) {
      const options = relatedItems(d.row, items);
      if (options.length === 1) match = options[0].id;
    }
    const row: Item = { ...d.row, match };
    return { ...d, row, linked: byNumber };
  });
  // The same decision can continue under the next number.
  linked = linked.reduce<typeof linked>((out, d) => {
    const same = out.find(
      (x) =>
        !!d.row.match &&
        x.row.match === d.row.match &&
        !x.bare &&
        !d.bare &&
        settled(x.row) &&
        settled(d.row) &&
        x.row.area === d.row.area &&
        !contradicts(d.row.area, x.row.quote, d.row.quote),
    );
    if (same) same.row = joined(same.row, same.row.quote + " " + d.row.quote);
    else out.push(d);
    return out;
  }, []);
  const tidy = (s: string) => s.toLowerCase().replace(/[.! ]+$/, "");
  return linked
    .filter(
      ({ row, bare }) =>
        bare ||
        !items.some(
          (i) =>
            safe(i) &&
            i.area === row.area &&
            tidy(wording(i)) === tidy(wording(row)),
        ),
    )
    .map(({ row, linked, bare, block }, index) => {
      const key = index + ":" + row.quote;
      const about = items.find((i) => i.id === assigned[key]);
      const next = {
        ...row,
        id: "reply-" + batch + "-" + index,
        // Positions stay distinct between separate numbered answers.
        at: block * 10000 + (bare ? index : row.at),
      };
      return {
        key,
        row: about ? answerFor(next, about) : next,
        linked: linked || !!about,
      };
    })
    .map((answer, _, all) => {
      // The rules found no place, so use the one that AI suggested.
      const known = items.find((i) => i.id === answer.row.match);
      if (known && answer.row.ai === "found")
        answer.row = { ...answerFor(answer.row, known), ai: "matched" };
      if (answer.row.match) return answer;
      const hint = points.find(
        (p) => p.about && sameWords(p.quote, answer.row),
      );
      const about = items.find((i) => i.id === hint?.about);
      if (!about || all.some((x) => x.row.match === about.id)) return answer;
      answer.row = { ...answerFor(answer.row, about), ai: "matched" };
      return answer;
    });
}
function sameWords(quote: string, row: Item) {
  const tidy = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\s,.!?]+/g, " ")
      .trim();
  const a = tidy(quote),
    b = tidy(mask(row.quote));
  const [small, large] = a.length < b.length ? [a, b] : [b, a];
  return !!small && (a === b || (small.length > 7 && large.includes(small)));
}
export function reconcilePlan(
  plan: Answer[],
  items: Item[],
  done: string[],
  omit: string[],
) {
  return reconcileReply(
    plan.map((p) => p.row),
    items,
    done,
    omit,
    new Set(plan.filter((p) => p.linked).map((p) => p.row)),
  );
}

// Older projects can contain a single ID for multiple features, or a second
// content row for "photo gallery". Repair only parser-created lines, keeping
// IDs on accepted replies, edits, ideas and custom questions.
export function refineScope(source: string, items: Item[]) {
  const intake = read(source);
  const byId = new Map(intake.map((x) => [x.id, x]));
  const parts = intake.filter((x) => x.area === "Features" && x.at >= 0);
  const next: Item[] = [];
  const priced = intake.some((x) => x.area === "Budget" && x.at >= 0);
  for (const item of items) {
    const untouched =
      !item.ai && wording(item) === item.text && !item.asked && !item.idea;
    if (!untouched) {
      next.push(item);
      continue;
    }
    if (item.reply) {
      if (
        item.area === "Features" &&
        item.title === "Online ordering" &&
        topic(item.quote) === "Payments"
      ) {
        next.push({
          ...item,
          title: title(item.area, item.quote),
          question: question(item.area, item.quote),
        });
      } else next.push(item);
      continue;
    }
    if (
      item.area === "Other" &&
      !byId.has(item.id) &&
      (background(item.quote) ||
        /^(?:we|i) (?:haven['’]t|have not) decided(?: yet)?[.!]*$/i.test(
          item.quote,
        ))
    )
      continue;
    if (
      item.area === "Content" &&
      /\bphoto gallery\b/i.test(item.quote) &&
      !byId.has(item.id)
    )
      continue;
    if (item.area === "Budget" && item.at >= 0 && priced && !byId.has(item.id))
      continue;
    const fresh = byId.get(item.id);
    if (item.area === "Features" && fresh?.part && !item.part) {
      next.push(fresh);
      continue;
    }
    if (
      item.area === "Features" &&
      fresh &&
      fresh.quote !== item.quote &&
      item.quote.startsWith(fresh.quote)
    ) {
      next.push(fresh);
      continue;
    }
    next.push(item);
  }
  for (const feature of parts) {
    const key = itemKey(feature);
    if (
      !key ||
      next.some(
        (x) =>
          x.id === feature.id || (x.area === "Features" && itemKey(x) === key),
      )
    )
      continue;
    const origin =
      items.some(
        (x) =>
          !x.reply &&
          x.at >= 0 &&
          x.at <= feature.at &&
          x.at + x.quote.length >= feature.at + feature.quote.length &&
          (x.quote.includes(" and ") || /\bgallery\b/i.test(x.quote)),
      ) || items.some((x) => x.reply && x.match === feature.id);
    if (origin) next.push(feature);
  }
  return next;
}
export function reanalyseSaved(
  source: string,
  items: Item[],
  raw: string,
  done: string[],
  omit: string[],
  skipped: string[] = [],
  sent = "",
  waiting: Item[] = [],
) {
  const scope = refineScope(source, items);
  const plan = planReply(raw, scope, sent).filter(
    ({ row }) => !skipped.some((q) => q && row.quote.includes(q)),
  );
  // Answers that are already in the brief stay as they were accepted.
  const accepted = scope.filter((i) => i.reply).map((i) => i.quote);
  for (let n = plan.length - 1; n >= 0; n--)
    if (accepted.some((q) => q.includes(plan[n].row.quote))) plan.splice(n, 1);
  // Keep the place a person already chose for an answer still in review.
  for (const p of plan) {
    const earlier = waiting.find((w) => w.quote === p.row.quote);
    if (earlier?.match && scope.some((i) => i.id === earlier.match))
      p.row = { ...p.row, match: earlier.match, ai: earlier.ai };
  }
  const rows = plan.map((p) => p.row);
  // An older reply must never replace a freelancer's later manual revision.
  const editable = rows.filter((row) => {
    const old = scope.find((x) => x.id === row.match);
    return (
      !old ||
      (wording(old) === old.text &&
        (!old.reply || row.quote.includes(old.quote)))
    );
  });
  const result = reconcilePlan(
    plan.filter((p) => editable.includes(p.row)),
    scope,
    done,
    omit,
  );
  result.pending.push(...rows.filter((row) => !editable.includes(row)));
  return result;
}
