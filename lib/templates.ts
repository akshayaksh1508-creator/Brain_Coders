import { lowerFirst } from "./text";
import type { Card } from "./types";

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
      pattern: /\b(?:raw footage|shoot|footage|clips?|script|voice[- ]?over|narration|music|audio|b-roll)\b/i,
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
