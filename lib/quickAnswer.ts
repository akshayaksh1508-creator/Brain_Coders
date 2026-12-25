import type { CardView } from "./board";

export interface QuickChip {
  label: string;
  value: string;
}

export interface QuickAnswerPreset {
  placeholder: string;
  chips: QuickChip[];
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Last calendar day of the following month, e.g. "31 Jan 2027" when today is in Dec 2026. */
function nextMonthEnd(now = new Date()): { short: string; full: string } {
  const end = new Date(now.getFullYear(), now.getMonth() + 2, 0);
  const short = `${end.getDate()} ${MONTH_SHORT[end.getMonth()]}`;
  return { short, full: `${short} ${end.getFullYear()}` };
}

function currencyFrom(message: string): { symbol: string; small: string; large: string } {
  if (/£|\bgbp\b/i.test(message)) return { symbol: "£", small: "£1,500", large: "£3,000" };
  if (/\$|\busd\b/i.test(message)) return { symbol: "$", small: "$1,500", large: "$3,000" };
  if (/€|\beur\b/i.test(message)) return { symbol: "€", small: "€1,500", large: "€3,000" };
  return { symbol: "₹", small: "₹25,000", large: "₹50,000" };
}

/** Topic-aware placeholder and quick-pick chips for the back of a Missing card. */
export function quickAnswerPreset(view: Pick<CardView, "card" | "title" | "question">, message: string, now = new Date()): QuickAnswerPreset {
  const text = `${view.title} ${view.question ?? ""}`;
  if (view.card.topic === "deadline") {
    const end = nextMonthEnd(now);
    return {
      placeholder: "Pick or type a date…",
      chips: [
        { label: "In 2 wks", value: "In 2 weeks" },
        { label: end.short, value: end.full },
        { label: "Flexible", value: "Flexible" },
      ],
    };
  }
  if (view.card.topic === "budget") {
    const money = currencyFrom(message);
    return {
      placeholder: "Pick or type a budget…",
      chips: [
        { label: money.symbol === "₹" ? "₹25k" : money.small, value: money.small },
        { label: money.symbol === "₹" ? "₹50k" : money.large, value: money.large },
        { label: "Flexible", value: "Flexible" },
      ],
    };
  }
  if (view.card.topic === "content") {
    return {
      placeholder: "Who will supply it…",
      chips: [
        { label: "Client sends", value: "We’ll send them" },
        { label: "We provide", value: "You provide them" },
        { label: "Not sure", value: "Not sure yet" },
      ],
    };
  }
  if (view.card.topic === "hosting") {
    return {
      placeholder: "Domain & hosting status…",
      chips: [
        { label: "Client has it", value: "Yes, we have both" },
        { label: "We set it up", value: "No, please set up domain and hosting" },
        { label: "Not sure", value: "Not sure yet" },
      ],
    };
  }
  if (view.card.topic === "signoff") {
    return {
      placeholder: "Who approves the work…",
      chips: [
        { label: "Owner", value: "The owner" },
        { label: "Team", value: "Our team" },
        { label: "Not sure", value: "Not sure yet" },
      ],
    };
  }
  if (/\bwhere\b/i.test(text) && /\bform\b/i.test(text)) {
    return {
      placeholder: "Type an email or inbox…",
      chips: [
        { label: "Main email", value: "Our main business email" },
        { label: "WhatsApp", value: "Send to our WhatsApp" },
        { label: "Not sure", value: "Not sure yet" },
      ],
    };
  }
  return {
    placeholder: "Type the client’s answer…",
    chips: [
      { label: "Yes, include", value: "Yes" },
      { label: "Later", value: "Not at launch" },
      { label: "Leave out", value: "No, leave it out" },
    ],
  };
}

/** Concise label for the animated flying chip on "Copy questions". */
export function questionChipLabel(view: Pick<CardView, "card" | "title" | "question">): string {
  const title = view.title.replace(/, maybe(?: later)?$/i, "").trim();
  if (view.card.topic === "deadline") return "Target launch date?";
  if (view.card.topic === "budget") return "Target budget?";
  if (view.card.topic === "signoff") return "Who signs off?";
  if (view.card.topic === "hosting") return "Domain & hosting?";
  if (/where form messages go/i.test(title)) return "Form inbox email?";
  if (/\bblog\b/i.test(title)) return "Blog at launch?";
  if (/\btext and photos\b/i.test(title)) return "Text & photos?";
  const trimmed = title.length > 26 ? `${title.slice(0, 24).trimEnd()}…` : title;
  return trimmed.endsWith("?") ? trimmed : `${trimmed}?`;
}
