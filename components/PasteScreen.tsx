"use client";

import { useId, useMemo, useRef, useState } from "react";
import { maskPII, maskSummary } from "@/lib/mask";
import { MESSAGE_LIMIT } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import { PROJECT_TYPES, type ProjectType } from "@/lib/templates";
import { ExampleArt } from "./ExampleArt";

interface Props {
  message: string;
  onChange: (message: string) => void;
  onSort: (options?: { useAi?: boolean; projectType?: ProjectType }) => void;
  busy?: boolean;
}

export function PasteScreen({ message, onChange, onSort, busy }: Props) {
  const [tried, setTried] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [projectType, setProjectType] = useState<ProjectType>("website");
  const [example, setExample] = useState(() => Math.max(0, SAMPLES.findIndex((sample) => sample.text === message)));
  const [picked, setPicked] = useState(false);
  const [typing, setTyping] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [fieldId, hintId, errorId] = [useId(), useId(), useId()];
  const pii = useMemo(() => maskPII(message), [message]);
  const over = message.length - MESSAGE_LIMIT;
  const error = over > 0 ? `That’s ${over.toLocaleString("en-IN")} characters too long. Trim it to ${MESSAGE_LIMIT.toLocaleString("en-IN")} and nothing will be cut off.` : tried && !message.trim() ? "Paste what your client sent you, even if it’s one line." : "";
  const sample = SAMPLES[example];
  const own = message.trim() !== "" && !SAMPLES.some((entry) => entry.text === message);

  const sort = () => {
    setTried(true);
    if (!message.trim() || over > 0) field.current?.focus();
    else onSort({ useAi, projectType });
  };

  const pick = (index: number) => {
    setExample(index);
    setPicked(true);
    setTyping(false);
    // Someone's own message is never replaced just by looking at an example.
    if (!own) onChange(SAMPLES[index].text);
  };

  return (
    <main className="paste">
      <form
        className="paste-form"
        onSubmit={(event) => {
          event.preventDefault();
          sort();
        }}
      >
        <h1>Paste your client’s message</h1>
        <p className="lede">See what’s confirmed, what the client provides, what to ask and what’s ruled out.</p>
        <div className="template-picks" role="group" aria-label="Project type">
          {PROJECT_TYPES.map((type) => (
            <button
              key={type.id}
              type="button"
              className={`button small ${projectType === type.id ? "primary" : "outline"}`}
              aria-pressed={projectType === type.id}
              onClick={() => setProjectType(type.id)}
            >
              {type.label}
            </button>
          ))}
        </div>
        <label htmlFor={fieldId}>Client’s message</label>
        <textarea
          id={fieldId}
          ref={field}
          autoFocus
          rows={6}
          placeholder="Paste an email, chat or call notes here..."
          aria-keyshortcuts="Control+Enter Meta+Enter"
          value={message}
          aria-invalid={Boolean(error)}
          aria-describedby={`${hintId}${error ? ` ${errorId}` : ""}`}
          onChange={(event) => {
            setTyping(true);
            onChange(event.target.value);
          }}
          onKeyDown={(event) => (event.metaKey || event.ctrlKey) && event.key === "Enter" && sort()}
        />
        {error && <p className="error" id={errorId} role="alert">{error}</p>}
        <p className="paste-hint" id={hintId}>
          {useAi ? "Only masked text is sent to Groq AI." : "Your message stays in this tab."}
          {message.length > MESSAGE_LIMIT * 0.75 && <span className="count"> {message.length.toLocaleString("en-IN")} of {MESSAGE_LIMIT.toLocaleString("en-IN")}</span>}
        </p>
        <label className="consent-row">
          <input type="checkbox" checked={useAi} onChange={(event) => setUseAi(event.target.checked)} />
          <span>Also run AI reader (Groq · masked text only)</span>
        </label>
        {pii.total > 0 && (
          <details className="mask-preview">
            <summary>Privacy mask ready: {maskSummary(pii.counts)}</summary>
            <p className="hint">{pii.masked}</p>
          </details>
        )}
        <button type="submit" className="button primary paste-sort" disabled={busy}>
          {busy ? "Checking message…" : "Sort into a board"}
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
        <ExampleArt key={sample.name} sample={sample} busy={typing} picked={picked} />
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
