"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { mask } from "@/lib/mask";
import { MESSAGE_LIMIT } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import { PROJECT_TYPES, type ProjectType } from "@/lib/templates";
import { PRINTER } from "./BriefPrinter";
import { ExampleArt } from "./ExampleArt";

interface Props {
  message: string;
  onChange: (message: string) => void;
  projectType: ProjectType;
  onProjectType: (projectType: ProjectType) => void;
  aiReady: boolean;
  useAi: boolean;
  onUseAi: (useAi: boolean) => void;
  onSort: () => void;
}

const HELP = "Paste an email, chat or call notes here.\n\nYou’ll see what’s confirmed, what the client provides, what to ask and what’s ruled out.\n\nYour message stays in this tab.";

export function PasteScreen({ message, onChange, projectType, onProjectType, aiReady, useAi, onUseAi, onSort }: Props) {
  const [tried, setTried] = useState(false);
  const [example, setExample] = useState(() => Math.max(0, SAMPLES.findIndex((sample) => sample.text === message)));
  const [picked, setPicked] = useState(false);
  /** Counts the picks, so picking the same example again starts its picture again. */
  const [turn, setTurn] = useState(0);
  const [typing, setTyping] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [fieldId, errorId] = [useId(), useId()];
  const over = message.length - MESSAGE_LIMIT;
  const error = over > 0 ? `That’s ${over.toLocaleString("en-IN")} ${over === 1 ? "character" : "characters"} too long. Trim it to ${MESSAGE_LIMIT.toLocaleString("en-IN")} and nothing will be cut off.` : tried && !message.trim() ? "Paste what your client sent you, even if it’s one line." : "";
  const sample = SAMPLES[example];
  const own = message.trim() !== "" && !SAMPLES.some((entry) => entry.text === message);

  // Words pasted while the page was still loading are in the box already, so take them over before a redraw wipes them.
  useLayoutEffect(() => {
    const early = field.current?.value;
    if (early && early !== message) onChange(early);
  }, []);

  // The printer comes next, so its picture is fetched while the message is being pasted.
  useEffect(() => { new Image().src = PRINTER; }, []);

  const sort = () => {
    setTried(true);
    if (!message.trim() || over > 0) field.current?.focus();
    else onSort();
  };

  const pick = (index: number) => {
    setExample(index);
    setPicked(true);
    setTurn((now) => now + 1);
    setTyping(false);
    // Someone's own message is never replaced just by looking at an example.
    if (!own) onChange(SAMPLES[index].text);
  };

  return (
    <main className="paste">
      {/* As a dialog form, pressing Sort while the page is still loading can't reload it and lose the message. */}
      <form
        className="paste-form"
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          sort();
        }}
      >
        <h1>Paste your client’s message</h1>
        <label className="visually-hidden" htmlFor={fieldId}>Client’s message</label>
        {/* The help lives in the empty box. Once there is a message, the choices about it take the bottom row. The box fits its words and grows with a longer message. */}
        <div className={`composer${error ? " composer-error" : ""}`}>
          <textarea
            id={fieldId}
            ref={field}
            autoFocus
            placeholder={HELP}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            value={message}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setTyping(true);
              onChange(event.target.value);
            }}
            onKeyDown={(event) => (event.metaKey || event.ctrlKey) && event.key === "Enter" && sort()}
          />
          {message.trim() && (
            <div className="composer-row">
              <div className="template-picks" role="group" aria-label="Project type">
                {PROJECT_TYPES.map((type) => (
                  <button key={type.id} type="button" aria-pressed={projectType === type.id} onClick={() => onProjectType(type.id)}>{type.label}</button>
                ))}
              </div>
              {aiReady && (
                <label className="ai-choice">
                  <input type="checkbox" checked={useAi} onChange={(event) => onUseAi(event.target.checked)} />
                  Also ask AI
                </label>
              )}
            </div>
          )}
        </div>
        {error && <p className="error" id={errorId} role="alert">{error}</p>}
        {!error && message.length > MESSAGE_LIMIT * 0.75 && <p className="paste-hint">{message.length.toLocaleString("en-IN")} of {MESSAGE_LIMIT.toLocaleString("en-IN")} characters</p>}
        {aiReady && useAi && message.trim() && (
          <div className="ai-copy">
            <p>Only this copy goes to Groq, which runs the AI. Take out anything private you can still see.</p>
            <p className="ai-masked" tabIndex={0} role="region" aria-label="Copy that will be sent">{mask(message)}</p>
          </div>
        )}
        <button type="submit" className="button primary paste-sort">
          Sort into a board
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M2 9h14m-6-6 6 6-6 6" />
          </svg>
        </button>
      </form>
      <section className="example" aria-label="Fictional examples">
        <div className="example-head">
          <p>Try an example</p>
          <div className="example-picks">
            {SAMPLES.map((entry, index) => (
              <button key={entry.name} type="button" aria-pressed={index === example} onClick={() => pick(index)}>{entry.name}</button>
            ))}
          </div>
        </div>
        <ExampleArt key={`${sample.name}-${turn}`} sample={sample} busy={typing} picked={picked} />
        {picked && own && (
          <p className="example-own">
            Your own message is still in the box.{" "}
            <button type="button" className="link" onClick={() => { setTyping(false); onChange(sample.text); }}>Replace it with this example</button>
          </p>
        )}
      </section>
    </main>
  );
}
