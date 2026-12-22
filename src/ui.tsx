import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  X,
} from "lucide-react";
import { safe, warning, type Item, type Suggestion } from "./engine";
import { mask } from "./rules";
import { isLocal, request } from "./transport";
import type { Project } from "./records";

export type Tab =
  | "Review"
  | "Brief editor"
  | "Checklist"
  | "Questions"
  | "Reply"
  | "Draft check"
  | "History";
export const statusOf = (i: Item) =>
  i.status === "Missing" ? "Missing" : safe(i) ? "Confirmed" : "Unclear";
export function Badge({ item: i }: { item: Item }) {
  const s = statusOf(i),
    I = warning(i)
      ? CircleAlert
      : s === "Confirmed"
        ? CircleCheck
        : s === "Unclear"
          ? CircleHelp
          : CircleDashed;
  return (
    <span className={"badge " + s}>
      <I />
      {warning(i)?.label || s}
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export type Session = {
  startTab?: Tab;
  aiSkipped?: boolean;
  lastQuestions?: string;
  focus?: string;
  id: string;
  client: string;
  revision: number;
  completed: boolean;
  project: Project;
};
export function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 34 34" aria-hidden="true">
        <path fill="#e35530" d="M2 6Q2 3 6 3h16l9 9v16q0 3-4 3H6q-4 0-4-4Z" />
        <path fill="#ffbb92" d="M21 3v8q0 2 2 2h8Z" />
        <path
          fill="none"
          stroke="white"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 17l5 5 9-9"
        />
      </svg>
      BriefReady
    </div>
  );
}
export type Summary = Omit<Session, "project"> & {
  name: string;
  updated: number;
  created: number;
  open: number;
  total: number;
  done: number;
  pending: number;
  sample: boolean;
};
export type Version = {
  number: number;
  time: number;
  action: string;
  detail: string;
  value: Project;
  completed: boolean;
};
export const date = (n: number) =>
  new Date(n).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
// Null means that AI was not asked or did not answer.
export async function suggestions(
  message: string,
  consent: boolean,
  open: Item[] = [],
): Promise<Suggestion[] | null> {
  if (consent)
    try {
      const res = await request("review", {
        message: mask(message),
        consent: true,
        ...(open.length
          ? { questions: open.map((i) => mask(i.question).slice(0, 700)) }
          : {}),
      });
      if (res.ok) {
        const { points } = (await res.json()) as {
          points?: (Suggestion & { answers?: number })[];
        };
        return (points || []).map(({ answers, ...p }) => ({
          ...p,
          about: answers ? open[answers - 1]?.id : undefined,
        }));
      }
    } catch {}
  return null;
}
let known: Promise<boolean> | undefined;
export function useAi() {
  const [available, set] = useState(false);
  useEffect(() => {
    known ||= request("ai")
      .then(async (r) => r.ok && !!(await r.json()).available)
      .catch(() => false);
    known.then(set);
  }, []);
  return available;
}
export function OptIn({
  text,
  ai,
  allow,
  reply,
}: {
  text: string;
  reply?: boolean;
  ai: boolean;
  allow: (b: boolean) => void;
}) {
  if (!useAi()) return null;
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={ai}
          onChange={(e) => allow(e.target.checked)}
        />
        {reply
          ? "Also use AI to place answers the rules can’t"
          : "Also use AI to look for anything the rules miss"}
      </label>
      {ai ? (
        <div className="notice">
          This masked copy goes to Groq, a US company that runs the AI model.
          {reply ? "Your open questions go with it. " : ""}
          Remove anything private that you can still see.
          <p className="pre">{mask(text)}</p>
        </div>
      ) : (
        <small>
          Off: the message stays in this {isLocal ? "computer" : "browser"}.
        </small>
      )}
    </>
  );
}
