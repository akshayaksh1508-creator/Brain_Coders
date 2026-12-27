import { lowerFirst, upperFirst } from "./text";
import type { Card, Review } from "./types";

export type ProjectType = "website" | "branding" | "video";

interface TemplateCheck {
  title: string;
  topic: Card["topic"];
  pattern: RegExp;
  question: string;
  rank: number;
}

const TEMPLATE_CHECKS: Record<Exclude<ProjectType, "website">, TemplateCheck[]> = {
  branding: [
    {
      title: "Logo formats & variants",
      topic: "scope",
      pattern: /\b(?:svg|eps|vector|icon|favicon|wordmark|monogram|dark mode|variants?|formats?)\b/i,
      question: "Which logo formats and versions do you need (horizontal, icon mark, light/dark, vector source files)?",
      rank: 2,
    },
    {
      title: "Colour & font guidelines",
      topic: "style",
      pattern: /\b(?:colou?rs?|palette|fonts?|typography|brand book|style guide|guidelines?)\b/i,
      question: "Do you want a full colour and typography brand guide, or just the logo files?",
      rank: 5,
    },
    {
      title: "Usage & source files",
      topic: "content",
      pattern: /\b(?:source files?|editable|ownership|rights?|license|print|merch|packaging)\b/i,
      question: "Where will the brand be used (web, social, print, packaging) and do you need editable source files?",
      rank: 6,
    },
  ],
  video: [
    {
      title: "Video length & runtime",
      topic: "scope",
      pattern: /\b(?:\d+\s*(?:sec|secs|second|seconds|min|mins|minute|minutes)|duration|length|runtime)\b/i,
      question: "How long should the final video be (e.g. 30 seconds, 1 minute, 3 minutes)?",
      rank: 1,
    },
    {
      title: "Platforms & aspect ratio",
      topic: "scope",
      pattern: /\b(?:youtube|instagram|reels?|shorts?|tiktok|linkedin|16:9|9:16|1:1|vertical|horizontal|landscape|portrait|aspect ratio)\b/i,
      question: "Which platforms and aspect ratios do you need (e.g. 16:9 YouTube, 9:16 Reels)?",
      rank: 2,
    },
    {
      title: "Footage, script & voiceover",
      topic: "content",
      pattern: /\b(?:raw footage|shoot|footage|clips?|shots?|script|voice[- ]?over|narration|music|audio|b-roll)\b/i,
      question: "Will you provide the raw footage, script and voiceover, or should we source/create them?",
      rank: 5,
    },
    {
      title: "Captions & subtitles",
      topic: "feature",
      pattern: /\b(?:captions?|subtitles?|srt|transcript)\b/i,
      question: "Do you need burned-in captions or subtitle files?",
      rank: 6,
    },
  ],
};

/** The reader asks website questions. This keeps the ones any project needs and words them for this one. */
export function cardsForProject(cards: Card[], projectType: ProjectType): Card[] {
  if (projectType === "website") return cards;
  return cards
    .filter((card) => card.reading !== "missing" || ["deadline", "budget", "signoff"].includes(card.topic))
    .map((card) => ({
      ...card,
      title: card.topic === "deadline" ? card.title.replace(/^Launch date$/, "Deadline").replace(/^Launch /, "Ready ") : card.title,
      question: card.question && reworded(card),
    }));
}

function reworded({ title, topic, question = "" }: Card): string {
  const text = question
    .replace("What date do you need the site live by?", "What date do you need it ready by?")
    .replace("the finished site", "the finished work")
    .replace("part of the launch", "part of this project")
    .replace("Which websites have", "Which examples have");
  if (topic === "deadline" || !/\b(?:site|website|launch)\b/i.test(text.replace(/“[^”]*”/g, ""))) return text;
  return `You mentioned “${lowerFirst(title.replace(/, maybe(?: later)?$/, ""))}”. Should that be part of this project, come later or be left out?`;
}

/** Generate missing checklist cards tailored to branding or video projects. */
export function templateMissingCards(message: string, projectType: ProjectType): Card[] {
  if (projectType === "website") return [];
  const checks = TEMPLATE_CHECKS[projectType];
  return checks
    .filter((check) => !check.pattern.test(message))
    .map((check, index) => ({
      id: `tpl-${projectType}-${index + 1}`,
      topic: check.topic,
      home: "ask",
      reading: "missing",
      title: check.title,
      evidence: [],
      question: check.question,
      rank: check.rank,
      deliverable: false,
    }));
}

export const PROJECT_TYPES: { id: ProjectType; label: string }[] = [
  { id: "website", label: "Website" },
  { id: "branding", label: "Branding" },
  { id: "video", label: "Video" },
];

/** Turn customer problems into questions only. Keep the original clause as evidence. */
const prompts: Array<TemplateCheck & { project: ProjectType | "any"; covered: RegExp; quoteTitle?: boolean }> = [
  {
    project: "website", title: "Page loading speed", topic: "feature", rank: 2,
    pattern: /\b(?:loading speed|load time|load fast|slow loading)\b.*\?/i,
    covered: /loading speed|load time|fast loading/i,
    question: "What loading time should we aim for, and on which devices?",
  },
  {
    project: "video", title: "Music and voiceover", topic: "content", rank: 2,
    pattern: /\b(?:background music.*voice[- ]?over|voice[- ]?over.*background music)\b/i,
    covered: /\b(?:music|voice[- ]?over)\b/i,
    question: "Who will supply the background music and record the voiceover?",
  },
  {
    project: "video", title: "Text overlays", topic: "feature", rank: 2,
    pattern: /\b(?:text overlays?|on-screen text)\b.*\?/i,
    covered: /text overlays?|on-screen text/i,
    question: "Would you like text overlays in the edit?",
  },
  {
    project: "website", title: "Help uploading photos", topic: "content", rank: 2,
    pattern: /\b(?:help|assistance) (?:with )?uploading\b.*\b(?:photos?|images?|pictures?)\b/i,
    covered: /upload.*(?:photos?|images?)|photo upload/i,
    question: "Should I upload the photos for you or show you how to upload them?",
  },
  {
    project: "website", title: "Design draft deadline", topic: "deadline", rank: 2,
    pattern: /(?:कल तक|kal tak).*(?:डिजाइन|ड्राफ्ट|design|draft)/i,
    covered: /draft deadline/i,
    question: "Which designs should be ready for review tomorrow, and at what time?",
  },
  {
    project: "branding", title: "Draft review time", topic: "deadline", rank: 2,
    pattern: /(?:कल|kal).*(?:बजे|baje).*(?:ड्राफ्ट|draft)/i,
    covered: /draft review/i,
    question: "What date, time and time zone should I use for the draft review?",
  },
  {
    project: "any", title: "Visual style", topic: "style", rank: 3, quoteTitle: true,
    pattern: /\b(?:modern|minimal|vintage|retro|classic|simple) (?:vibe|feel|look|design|classy)\b/i,
    covered: /feel|visual style|vibe/i,
    question: "Which examples best show the visual style you have in mind?",
  },
  {
    project: "website", title: "Parking information", topic: "content", rank: 2,
    pattern: /\b(?:ask\w*|unsure|confused|struggl\w*|can.t find|cannot find)\b.*\b(?:where to park|parking|car park)\b/i,
    covered: /\b(?:parking|car park|where to park)\b/i,
    question: "Should the site explain where visitors can park?",
  },
  {
    project: "website", title: "Allergen information", topic: "content", rank: 2,
    pattern: /\b(?:ask\w*|unsure|worried|concern\w*|check\w*)\b.*\b(?:allerg\w*|nuts?|peanuts?|gluten|dairy)\b/i,
    covered: /\b(?:allerg\w*|nut[- ]free|dietary)\b/i,
    question: "Should the menu show allergen information, and who will supply it?",
  },
  {
    project: "branding", title: "Colour palette", topic: "style", rank: 2,
    pattern: /\b(?:colou?r )?palette\b.*\b(?:would be nice|if time|if budget|maybe|later)\b/i,
    covered: /\bpalette\b/i,
    question: "Should a colour palette be included in this quote or considered later?",
  },
  {
    project: "branding", title: "Brand differentiation", topic: "style", rank: 2,
    pattern: /\b(?:confus\w*|mistak\w*|mix\w* up|look\w* (?:too )?similar)\b.*\b(?:competitor|rival|brand|business|company|shop)s?\b/i,
    covered: /differentiat|distinguish/i,
    question: "Which competitor do customers confuse you with, and what should make your brand distinct?",
  },
  {
    project: "video", title: "Captions for silent viewing", topic: "feature", rank: 2,
    pattern: /\b(?:sound (?:turned |switched )?off|muted|on mute|without (?:the )?(?:audio|sound)|silent viewing)\b/i,
    covered: /\b(?:subtitles?|captions?|srt|on-screen text)\b/i,
    question: "For people watching without sound, should we add captions or on-screen text?",
  },
  {
    project: "website", title: "Directions to the entrance", topic: "feature", rank: 2,
    pattern: /(?:पता पूछ|रास्ता पूछ|\b(?:get lost|can.t find|struggle to find|ask\w* (?:for|about) (?:our |the )?(?:address|location|directions))\b)/i,
    covered: /\b(?:address|map|directions|location)\b/i,
    question: "Would you like the address, a map or directions to the entrance on the site?",
  },
  {
    project: "website", title: "Text readability", topic: "style", rank: 2,
    pattern: /\b(?:struggle|hard|difficult|trouble|can.t)\b.*\bread\w*\b.*\b(?:small|tiny|text|print|fonts?)\b/i,
    covered: /font size|larger text|text size/i,
    question: "What text size or scaling would make the site easier to read?",
  },
];

export function projectReview(review: Review, projectType: ProjectType) {
  const cards = cardsForProject(review.cards, projectType).slice();
  const unused = { ...review.unused };
  const clauses = review.sentences.flatMap(s => s.clauses);
  const missing = templateMissingCards(review.message, projectType);
  for (const prompt of prompts) {
    if ((prompt.project !== "any" && prompt.project !== projectType) || cards.some(c => prompt.covered.test(c.title))) continue;
    const evidence = clauses.filter(c => ["background", "unread", "question"].includes(unused[c.id]) &&
      prompt.pattern.test(review.message.slice(c.start, c.end)));
    if (!evidence.length) continue;
    for (const clause of evidence) delete unused[clause.id];
    const excerpt = review.message.slice(evidence[0].start, evidence[0].end);
    const title = prompt.quoteTitle ? upperFirst(excerpt.match(prompt.pattern)?.[0] ?? prompt.title) : prompt.title;
    cards.push({
      id: "context-" + cards.length, title, topic: prompt.topic, question: prompt.question,
      rank: prompt.rank, reading: "unclear", home: "ask", deliverable: false, evidence,
    });
  }
  const silentViewing = cards.some(c => c.title === "Captions for silent viewing");
  const logoWork = cards.some(c => c.deliverable && /\blogos?\b/i.test(c.title) &&
    !/\b(?:keep|unchanged|retain|as is)\b/i.test(c.title));
  const remaining = missing.filter(m => {
    if (silentViewing && m.title === "Captions & subtitles") return false;
    if (m.title === "Deadline" && cards.some(c => c.topic === "deadline" && c.reading !== "missing")) return false;
    if (projectType === "branding" && !logoWork && /^(Logo formats|Colour & font)/.test(m.title)) return false;
    return true;
  });
  return { ...review, unused, cards: [...cards, ...remaining] };
}
