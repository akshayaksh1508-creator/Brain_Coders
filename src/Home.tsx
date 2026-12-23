import { useEffect, useState as state } from "react";
import {
  ArrowRight,
  ChevronRight,
  MessagesSquare,
  Search,
  ShieldCheck,
} from "lucide-react";
import { read, sample } from "./engine";
import { Bakery } from "./Bakery";
import { Start, guessClient } from "./Start";
import { isLocal, request, temporary } from "./transport";
import {
  Brand,
  date,
  suggestions,
  type Session,
  type Summary,
  type Tab,
} from "./ui";
import { App } from "./Project";

export function Home() {
  const [current, open] = state<Session | null>(null),
    [rows, fill] = state<Summary[]>([]),
    [loading, wait] = state(true),
    [error, fail] = state("");
  const [query, search] = state(""),
    [filter, choose] = state("All"),
    [client, select] = state("");
  const [customer, setCustomer] = state(""),
    [name, rename] = state(""),
    [msg, paste] = state(""),
    [ai, allow] = state(false);
  const clients = [...new Set(rows.map((x) => x.client))].sort();
  async function load(id = "", startTab: Tab = "Review") {
    wait(true);
    fail("");
    try {
      const res = await request(id ? "open" : "list", { id });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (id) open({ ...data, startTab });
      else {
        fill(data);
        open(null);
      }
    } catch {
      fail(
        "Could not open the project library. Check that BriefReady is running and retry.",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function create() {
    if (loading || msg.trim().length < 3 || msg.length > 6000) return;
    wait(true);
    fail("");
    try {
      const source = msg.trim(),
        points = await suggestions(source, ai);
      const res = await request("create", {
        client: customer.trim() || guessClient(source),
        value: {
          name: name.trim() || "Website brief",
          source,
          mode: points ? "AI assisted" : "Limited review",
          items: read(source, points || []),
          pending: [],
          omit: [],
          done: [],
        },
      });
      if (!res.ok) throw Error();
      open({ ...(await res.json()), aiSkipped: ai && !points });
      paste("");
      setCustomer("");
      rename("");
      allow(false);
      window.scrollTo(0, 0);
      choose("All");
      search("");
      select("");
    } catch {
      fail("Project could not be saved. Check that BriefReady is running.");
    } finally {
      wait(false);
    }
  }
  if (current)
    return (
      <>
        <App
          key={current.id}
          initial={current}
          back={() => {
            window.scrollTo(0, 0);
            open(null);
            load();
          }}
        />
      </>
    );
  const matches = rows.filter(
    (x) =>
      (!client || client === x.client) &&
      (x.name + " " + x.client)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const by = (f: string) =>
    matches.filter((x) => f === "All" || (f === "Completed") === x.completed);
  const visible = by(filter),
    recent = visible.find((x) => !x.completed);
  return (
    <>
      <header>
        <div className="frame top solo">
          <Brand />
          <span className="muted">
            <ShieldCheck />
            {isLocal
              ? "Encrypted on this computer"
              : temporary
                ? "Not saved: this browser blocks storage"
                : "Saved only in this browser"}
          </span>
        </div>
      </header>
      <main className="frame library">
        <Start
          compact={rows.length > 0}
          busy={loading}
          error={error}
          msg={msg}
          paste={paste}
          customer={customer}
          setCustomer={setCustomer}
          name={name}
          rename={rename}
          clients={clients}
          ai={ai}
          allow={allow}
          create={create}
        />
        {!!rows.length && (
          <div className="row homeTitle">
            <h2>My projects</h2>
            <p className="muted">
              {rows.length} {rows.length === 1 ? "project" : "projects"} ·{" "}
              {clients.length} {clients.length === 1 ? "client" : "clients"}
            </p>
          </div>
        )}
        {recent && !query && !client && filter === "All" && (
          <section className="resume">
            <div>
              <small>CONTINUE WITH · {recent.client}</small>
              <h2>{recent.name}</h2>
              <div className="actions">
                <button
                  disabled={loading}
                  className="outline"
                  onClick={() => load(recent.id)}
                >
                  Open project <ArrowRight />
                </button>
                <button
                  disabled={loading}
                  className="link"
                  onClick={() => load(recent.id, "Reply")}
                >
                  <MessagesSquare />
                  {recent.pending ? "Review changes" : "Paste reply"}
                </button>
              </div>
            </div>
            {recent.sample ? (
              <Bakery />
            ) : (
              <div className="nextUp">
                <small>
                  {recent.pending
                    ? "AWAITING REVIEW"
                    : recent.focus
                      ? "NEXT QUESTION"
                      : "CHECKLIST"}
                </small>
                <p>
                  {recent.pending
                    ? recent.pending + " proposed changes to review"
                    : recent.focus ||
                      recent.done + " of " + recent.total + " tasks complete"}
                </p>
              </div>
            )}
          </section>
        )}
        {!!rows.length && (
          <>
            <div className="tools">
              <div className="filters">
                {["All", "Active", "Completed"].map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => choose(f)}
                  >
                    {f} <span>{by(f).length}</span>
                  </button>
                ))}
              </div>
              <div className="find">
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label="Search projects"
                    placeholder="Search projects or clients"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Filter by client"
                  value={client}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">All clients</option>
                  {clients.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <section className="card records">
              <div className="record labels">
                <span>Project / Client</span>
                <span>Status</span>
                <span>Checklist</span>
                <span>Last updated</span>
                <span />
              </div>
              {visible.map((x) => (
                <button
                  className="record"
                  key={x.id}
                  disabled={loading}
                  onClick={() => load(x.id)}
                >
                  <span className="projectName">
                    <span className="monogram">
                      {x.client
                        .split(/\s+/)
                        .filter((w) => /\p{L}/u.test(w))
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase() || "•"}
                    </span>
                    <span>
                      <b>{x.name}</b>
                      <small>
                        {x.client}
                        {x.sample ? " · Sample" : ""}
                      </small>
                    </span>
                  </span>
                  <span className="rowStatus">
                    <b className={x.completed ? "finished" : ""}>
                      {x.completed ? "Completed" : "Active"}
                    </b>
                    <small>
                      {x.pending
                        ? x.pending + " changes to review"
                        : x.open
                          ? x.open + " open questions"
                          : "No open questions"}
                    </small>
                  </span>
                  <span className="progressCell">
                    <progress max={x.total || 1} value={x.done} />
                    <small>
                      {x.done} of {x.total} tasks
                    </small>
                  </span>
                  <span className="timestamp">
                    {date(x.updated)}
                    <small>
                      {x.revision} {x.revision === 1 ? "version" : "versions"}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              {!visible.length && (
                <p className="intro">
                  {loading
                    ? "Opening projects…"
                    : "No matching projects. Try another search or filter."}
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
