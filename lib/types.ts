export type Column = "confirmed" | "provides" | "ask" | "excluded";

/** What the client's own words support. Nothing the user does can change this. */
export type Reading = "confirmed" | "exclusion" | "unclear" | "missing";

/** The label a card carries on the board and in every copied line. */
export type Label = Reading | "review" | "check" | "proposed" | "asking";

/** Start and end offsets into the untouched original message. */
export interface Span {
  start: number;
  end: number;
}

export interface Clause extends Span {
  id: string;
  sentenceId: string;
}

/** "partly" means the clause is on a card, and names something else that isn't. */
export type UnusedReason = "background" | "courtesy" | "question" | "unread" | "partly";

export interface Sentence extends Span {
  id: string;
  clauses: Clause[];
}

export type Topic = "deadline" | "budget" | "content" | "scope" | "style" | "hosting" | "signoff" | "feature";

export interface Card {
  id: string;
  topic: Topic;
  /** Column the evidence supports. */
  home: Column;
  reading: Reading;
  title: string;
  /** Clauses this card rests on. Empty only when the client never mentioned it. */
  evidence: Span[];
  /** The tentative word that keeps the card open, such as "might". */
  hedge?: string;
  note?: string;
  question?: string;
  /** Lower runs first in the question list. */
  rank: number;
  /** Only work for the freelancer can reach the checklist. */
  deliverable: boolean;
  /** Set when the freelancer, or the optional AI, created the card. AI cards are always open questions. */
  origin?: "idea" | "asked" | "manual" | "ai";
  /** The client's reply this card was made from, when it didn't come from the message alone. */
  answer?: string;
}

export interface Review {
  message: string;
  client: string | null;
  /** True when the name came from a chat sender, so greetings address a person. */
  person: boolean;
  sentences: Sentence[];
  cards: Card[];
  /** Clauses with something that is on no card, and why. */
  unused: Record<string, UnusedReason>;
}

export interface Finding {
  level: "review" | "check";
  reason: string;
}
