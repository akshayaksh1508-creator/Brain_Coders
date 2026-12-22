"use client";

import { useId, useRef, useState } from "react";
import { MESSAGE_LIMIT } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";

interface Props {
  message: string;
  onChange: (message: string) => void;
  onSort: () => void;
}

export function PasteScreen({ message, onChange, onSort }: Props) {
  const [tried, setTried] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [fieldId, hintId, errorId] = [useId(), useId(), useId()];
  const over = message.length - MESSAGE_LIMIT;
  const error = over > 0 ? `That’s ${over.toLocaleString("en-IN")} characters too long. Trim it to ${MESSAGE_LIMIT.toLocaleString("en-IN")} and nothing will be cut off.` : tried && !message.trim() ? "Paste what your client sent you, even if it’s one line." : "";

  const sort = () => {
    setTried(true);
    if (!message.trim() || over > 0) field.current?.focus();
    else onSort();
  };

  return (
    <main className="paste">
      <h1>Paste your client’s message</h1>
      <p className="lede">BriefReady sorts every sentence onto a board: what’s confirmed, what the client provides, what to ask and what’s ruled out.</p>
      <form
        className="paste-box"
        onSubmit={(event) => {
          event.preventDefault();
          sort();
        }}
      >
        <label htmlFor={fieldId}>Client’s message</label>
        <textarea
          id={fieldId}
          ref={field}
          autoFocus
          rows={5}
          value={message}
          aria-invalid={Boolean(error)}
          aria-describedby={`${hintId}${error ? ` ${errorId}` : ""}`}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => (event.metaKey || event.ctrlKey) && event.key === "Enter" && sort()}
        />
        {error && <p className="error" id={errorId} role="alert">{error}</p>}
        <div className="paste-foot">
          <p id={hintId}>
            Paste an email, a chat or your call notes. It stays in this tab.
            {message.length > MESSAGE_LIMIT * 0.75 && <span className="count"> {message.length.toLocaleString("en-IN")} of {MESSAGE_LIMIT.toLocaleString("en-IN")}</span>}
          </p>
          <button type="submit" className="button primary">Sort into a board</button>
        </div>
      </form>
      <div className="samples" role="group" aria-label="Fictional examples">
        <span>Or try a made-up one:</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.name}
            type="button"
            className="button outline small"
            onClick={() => {
              onChange(sample.text);
              field.current?.focus();
            }}
          >
            {sample.name}
          </button>
        ))}
      </div>
    </main>
  );
}
