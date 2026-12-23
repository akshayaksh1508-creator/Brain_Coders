import { useState as state } from "react";
import { ArrowRight, Check, CircleAlert, RotateCcw, X } from "lucide-react";
import { sample } from "./engine";
import { check } from "./rules";
import { OptIn } from "./ui";

const examples = [
  {
    label: "Bakery",
    client: "Crumb & Co.",
    name: "Bakery website",
    text: sample,
  },
  {
    label: "Yoga studio",
    client: "FitLife Yoga Studio",
    name: "Studio website",
    text: "Hi, I'm Rahul. I run a yoga studio called FitLife Yoga Studio in Bengaluru.\n\nCurrently, most of our customers contact us through Instagram or phone calls. People should be able to see our classes, trainers and membership plans.\n\nIt would be nice if customers could book classes on the website. I'm also thinking about online payments, but I'm not completely sure about that yet.\n\nI want to be able to change class timings and prices myself.\n\nMy budget is somewhere around 40–50k. Ideally, I'd like the website ready before April.",
  },
  {
    label: "One vague line",
    client: "",
    name: "",
    text: "Build a modern website quickly. Budget is flexible.",
  },
];
export function guessClient(text: string) {
  const m = text.match(
    /\b(?:called|named)\s+((?:[A-Z][\w&'’.-]*)(?:\s+(?:&\s+)?[A-Z][\w&'’-]*){0,4})/,
  );
  return m ? m[1].replace(/[.]+$/, "") : "New client";
}

const said = "We might need online ordering.";
// The real checker runs here, so visitors can test the main idea at once.
function OneWord() {
  const [line, edit] = state(said);
  const change = check(said, line),
    changed = line !== said;
  const promise = line.replace(/\b(?:might|may|could)\s+/i, "");
  return (
    <aside className="oneWord" aria-label="Try the promise check">
      <h2>Delete one word. See who just promised it.</h2>
      <p className="who">The client wrote</p>
      <blockquote>
        We <mark>might</mark> need online ordering.
      </blockquote>
      <label className="who" htmlFor="oneWord">
        Your brief says
      </label>
      <input
        id="oneWord"
        value={line}
        maxLength={160}
        onChange={(e) => edit(e.target.value)}
      />
      <div className={"verdict " + (change ? "stop" : "calm")} role="status">
        {change ? <CircleAlert /> : <Check />}
        <p>
          {change ? (
            <>
              <b>{change.label}.</b> {change.reason}
            </>
          ) : (
            <>
              <b>Matches the client’s words.</b> It’s still a maybe, so it
              becomes a question for the client.
            </>
          )}
        </p>
      </div>
      <p className="offlist">
        <X /> Online ordering stays off the build checklist
      </p>
      {changed ? (
        <button className="outline" onClick={() => edit(said)}>
          <RotateCcw /> Put the word back
        </button>
      ) : (
        <button className="outline" onClick={() => edit(promise)}>
          Delete “might”
        </button>
      )}
    </aside>
  );
}

export function Start(p: {
  compact: boolean;
  busy: boolean;
  error: string;
  msg: string;
  paste: (s: string) => void;
  customer: string;
  setCustomer: (s: string) => void;
  name: string;
  rename: (s: string) => void;
  clients: string[];
  ai: boolean;
  allow: (b: boolean) => void;
  create: () => void;
}) {
  const tooLong = p.msg.length > 6000;
  const ready = p.msg.trim().length > 2 && !tooLong;
  return (
    <section className={"start" + (p.compact ? " returning" : "")}>
      <div className="pasteSide">
        {p.compact ? (
          <h1>Review another request</h1>
        ) : (
          <>
            <h1>Your client said “might”. Don’t build it as “will”.</h1>
            <p className="lead">
              Paste a client’s message. See what they confirmed, what is still
              unclear and what they forgot, with questions ready to send back.
            </p>
          </>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            p.create();
          }}
        >
          <label htmlFor="request">Client’s message</label>
          <textarea
            id="request"
            rows={p.compact ? 4 : 7}
            required
            minLength={3}
            placeholder="Paste the WhatsApp message or email here"
            value={p.msg}
            onChange={(e) => p.paste(e.target.value)}
          />
          {tooLong && (
            <p className="warn" role="alert">
              This message is {(p.msg.length - 6000).toLocaleString("en-IN")}{" "}
              characters over the 6,000 limit. Shorten it, or review it in two
              parts.
            </p>
          )}
          <div className="samples">
            <span>Try one:</span>
            {examples.map((x) => (
              <button
                type="button"
                key={x.label}
                onClick={() => {
                  p.paste(x.text);
                  p.setCustomer(x.client);
                  p.rename(x.name);
                }}
              >
                {x.label}
              </button>
            ))}
            <small>{p.msg.length} / 6000</small>
          </div>
          {ready && (
            <div className="names">
              <label>
                Client <span>(optional)</span>
                <input
                  maxLength={90}
                  list="clients"
                  value={p.customer}
                  placeholder={guessClient(p.msg)}
                  onChange={(e) => p.setCustomer(e.target.value)}
                />
                <datalist id="clients">
                  {p.clients.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label>
                Project <span>(optional)</span>
                <input
                  maxLength={70}
                  value={p.name}
                  placeholder="Website brief"
                  onChange={(e) => p.rename(e.target.value)}
                />
              </label>
            </div>
          )}
          {p.error && (
            <p className="warn" role="alert">
              {p.error}
            </p>
          )}
          <button className="dark big" disabled={p.busy || !ready}>
            {p.busy && ready ? "Reviewing…" : "Review this request"}
            <ArrowRight />
          </button>
          {ready && <OptIn ai={p.ai} allow={p.allow} text={p.msg} />}
        </form>
      </div>
      {!p.compact && <OneWord />}
    </section>
  );
}
