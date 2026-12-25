import type { ProjectType } from "../lib/templates";
import type { Column, Topic } from "../lib/types";

/** Where a fact belongs, a pattern its card title must match, and the client's words behind it. */
export type Fact = [where: Column | `${Column}|${Column}`, title: RegExp, quote: string];

export interface Request {
  id: number;
  about: string;
  text: string;
  /** The project type picked before sorting. Left out for a website. */
  type?: ProjectType;
  /** Everything a careful reader would put on the board. */
  facts: Fact[];
  /** Reasonable extra cards. Neither rewarded nor counted against the app. */
  fine?: Fact[];
  /** Topics the client did cover, so the app must not call them missing. */
  stated?: Topic[];
}

export interface Pair {
  id: number;
  message: string;
  card: RegExp;
  harmless: string;
  changed: string;
}
