import React, {
  useState as state,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CircleDashed,
  CircleAlert,
  ClipboardCheck,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Globe,
  HelpCircle,
  Inbox,
  Layers,
  LayoutList,
  ListChecks,
  LockKeyhole,
  Mail,
  MessageSquareText,
  MessagesSquare,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  StickyNote,
  X,
  CalendarDays,
  Wallet,
  Image,
  PanelsTopLeft,
  Lightbulb,
  Undo2,
  BookOpen,
  Search,
  History,
  FolderOpen,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  sample,
  read,
  questions,
  tasks,
  warning,
  safe,
  exportBrief,
  audit,
  capital,
  existingProduct,
  wording,
  dismissAi,
  leftover,
  statement,
  title as titleFor,
  question as questionFor,
  unclearReason,
  type Item,
} from "./engine";
import { Bakery } from "./Bakery";
import { isLocal, request } from "./transport";
import {
  answerFor,
  cleanReply,
  applyAnswers,
  planReply,
  reconcilePlan,
  reanalyseSaved,
  refineScope,
} from "./replies";
import {
  Badge,
  Brand,
  Modal,
  OptIn,
  date,
  statusOf,
  suggestions,
  type Session,
  type Tab,
  type Version,
} from "./ui";
import { noDecision } from "./facts";
import type { Project } from "./records";

const tabs = {
  Review: LayoutList,
  "Brief editor": FileText,
  Checklist: ListChecks,
  Questions: MessagesSquare,
  Reply: Inbox,
  "Draft check": FileCheck2,
  History,
};
const icons = {
  Pages: PanelsTopLeft,
  Features: Layers,
  Content: Image,
  Deadline: CalendarDays,
  Budget: Wallet,
  Hosting: Globe,
  Handover: ClipboardCheck,
  Style: Palette,
  Other: StickyNote,
};
const statuses = ["All", "Confirmed", "Unclear", "Missing"] as const;
type Filter = (typeof statuses)[number];
type Part = { text: string; item?: Item };
// Splits the client's message at every quote, so each one can be selected.
function spans(source: string, items: Item[], first?: string): Part[] {
  const out: Part[] = [];
  let at = 0;
  const list = items
    .filter((i) => !i.reply && i.at >= 0 && i.quote)
    .sort(
      (a, b) => a.at - b.at || Number(b.id === first) - Number(a.id === first),
    );
  for (const item of list) {
    if (item.at < at) {
      // Two points can share one sentence. The selected one takes the space.
      const same = out.find((p) => p.item?.at === item.at);
      if (same && item.id === first) same.item = item;
      continue;
    }
    if (item.at > at) out.push({ text: source.slice(at, item.at) });
    at = item.at + item.quote.length;
    out.push({ text: source.slice(item.at, at), item });
  }
  out.push({ text: source.slice(at) });
  return out;
}

export function App({ initial, back }: { initial: Session; back: () => void }) {
  const seedItems = useRef(read(initial.project.source)).current;
  const seed = initial.project,
    source = seed.source,
    mode = seed.mode;
  const [name, setName] = state(seed.name),
    [items, set] = state(seed.items);
  const [tab, go] = state<Tab>(initial.startTab || "Review"),
    [filter, filterBy] = state<Filter>("All");

  const [selected, select] = state(
      seed.items.find((i) => i.at >= 0 && !safe(i))?.id ||
        seed.items[0]?.id ||
        "",
    ),
    [editing, edit] = state(""),
    [draft, write] = state(""),
    [modal, show] = state("");
  const [project, rename] = state(""),
    [ai, allow] = state(false),
    [busy, wait] = state(false);
  const [toast, notify] = state(
      initial.aiSkipped
        ? "AI was unavailable, so our own rules checked this request."
        : "",
    ),
    [manual, manualSet] = state(""),
    [done, tick] = state<string[]>(seed.done),
    [omit, skip] = state<string[]>(seed.omit);
  const [pending, queue] = state<Item[]>(seed.pending),
    [reply, typeReply] = state(""),
    [outside, typeOutside] = state(""),
    [compared, compare] = state(false);
  const [asked, askId] = state(""),
    [questionText, askText] = state(""),
    [idea, propose] = state(""),
    [ideaFor, ideaId] = state("");
  const chosen = items.find((i) => i.id === selected),
    work = tasks(items),
    qs = questions(items),
    included = qs.filter((i) => !omit.includes(i.id));
  // A reply replaces its question, but that sentence was still used.
  const everAsked = [
    ...items,
    ...seedItems.filter((i) => !items.some((x) => x.id === i.id)),
  ];
  const settled = items.filter((i) => statusOf(i) === "Confirmed").length;
  const brief = exportBrief(name, items),
    checklist = [
      name + " • Checklist",
      ...work.map(
        (t) => (done.includes(t.id) ? "[x] " : "[ ] ") + capital(t.text),
      ),
    ].join("\n");
  const questionList = included
    .map((q, j) => j + 1 + ". " + q.question)
    .join("\n");
  const update = (i: Item, p: Partial<Item>) =>
    set((list) => list.map((x) => (x.id === i.id ? { ...x, ...p } : x)));
  useEffect(() => {
    const m = document.querySelector<HTMLElement>(".original mark");
    if (m && m.parentElement) {
      const el = m.parentElement;
      el.scrollTop +=
        m.getBoundingClientRect().top -
        el.getBoundingClientRect().top -
        el.clientHeight / 3;
    }
  }, [selected, tab, source]);
  const close = () => {
    if (!busy) show("");
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 3300);
    return () => clearTimeout(t);
  }, [toast]);
  async function copy(text: string, action = "") {
    try {
      await navigator.clipboard.writeText(text);
      if (action) logEvent(action, text);
      show("");
      notify("Copied to clipboard");
    } catch {
      manualSet(text);
      show("Copy manually");
    }
  }
  function download(text: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    a.download =
      (name.replace(/[^a-z0-9]+/gi, "-") || "project") + "-brief.txt";
    a.click();
    logEvent("Exported brief", text);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    close();
    notify("Download started");
  }
  function navigate(t: Tab) {
    go(t);
    edit("");
    filterBy("All");
    show("");
    window.scrollTo(0, 0);
  }
  function openEdit(i: Item) {
    select(i.id);
    edit(i.id);
    write(i.text || i.idea || "");
  }
  function openQuestion(i: Item) {
    askText(i.question);
    askId(i.id);
    show("Ask the client");
  }
  function makeIdea(i?: Item) {
    ideaId(i?.id || "");
    propose(i ? (editing === i.id ? draft : i.idea || i.text) : "");
    show("My idea");
  }
  function pick(i: Item) {
    select(i.id);
    edit("");
    filterBy("All");
  }
  function sourcePanel() {
    const mark = chosen && chosen.at >= 0 && !chosen.reply ? chosen : null;
    const unused = leftover(source, everAsked);
    return (
      <aside className="card source">
        <div className="row">
          <h2>
            <MessageSquareText />
            Client request
          </h2>
          <span className="muted small">
            <LockKeyhole />
            Locked
          </span>
        </div>
        {source === sample && <Bakery />}
        <div className="original">
          {spans(source, items, mark?.id).map((part) =>
            !part.item ? (
              part.text
            ) : (
              // A real button cannot wrap across lines like the text around it.
              <span
                key={part.item.id}
                role="button"
                tabIndex={0}
                aria-pressed={part.item.id === chosen?.id}
                className={"phrase " + statusOf(part.item)}
                title={part.item.title + " · " + statusOf(part.item)}
                onClick={() => pick(part.item!)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  pick(part.item!);
                }}
              >
                {part.item.id === mark?.id ? (
                  <mark>{part.text}</mark>
                ) : (
                  part.text
                )}
              </span>
            ),
          )}
        </div>
        <p className="key">
          <span>
            <i className="Confirmed" /> Confirmed
          </span>
          <span>
            <i className="Unclear" /> Unclear
          </span>
          <span>Plain text was not used</span>
        </p>
        {chosen?.reply && (
          <p className="notice">
            Client reply
            <br />
            <mark>{chosen.quote}</mark>
          </p>
        )}
        {chosen?.status === "Missing" && (
          <p className="notice">
            {chosen.title} is missing from the original request.
          </p>
        )}
        {!!unused.length && (
          <details className="leftover">
            <summary>
              {unused.length === 1
                ? "1 sentence was left out"
                : unused.length + " sentences were left out"}
            </summary>
            <p>
              These read as background. If one matters, add it and ask the
              client about it.
            </p>
            {unused.map((x) => (
              <div className="row" key={x.at}>
                <q>{x.quote}</q>
                <button
                  className="outline"
                  aria-label={"Add to brief: " + x.quote}
                  onClick={() => {
                    const id = "Other-" + x.at;
                    set([
                      ...items,
                      {
                        id,
                        area: "Other",
                        at: x.at,
                        quote: x.quote,
                        text: x.quote,
                        title: titleFor("Other", x.quote),
                        question: questionFor("Other", x.quote),
                        status: "Unclear",
                        asked: true,
                      },
                    ]);
                    select(id);
                    notify("Added as an open point");
                  }}
                >
                  Add
                </button>
              </div>
            ))}
          </details>
        )}
        <div className="foot">
          <ShieldCheck />{" "}
          {mode === "Limited review"
            ? isLocal
              ? "Checked on this computer · Encrypted history"
              : "Checked in this browser"
            : "Contact details masked for AI"}
        </div>
      </aside>
    );
  }
  function editor(i: Item) {
    const change = warning({ ...i, text: draft });
    return (
      <div className="edit">
        {i.quote && <small>Client’s words · {i.quote}</small>}
        <textarea
          autoFocus
          aria-label="Edit requirement"
          value={draft}
          maxLength={1200}
          onChange={(e) => write(e.target.value)}
        />
        {change && (
          <p role="alert" className="warn">
            <CircleAlert />
            <strong>{change.label}</strong> {change.reason}
          </p>
        )}
        {!change && i.status !== "Confirmed" && (
          <p className="small">This stays open until the client confirms it.</p>
        )}
        <div className="actions">
          <button
            onClick={() => {
              write(wording(i));
              update(i, { text: wording(i), asked: false });
              edit("");
              notify("Restored the original wording");
            }}
          >
            <Undo2 />
            Undo
          </button>
          <button onClick={() => openQuestion(i)}>Ask the client</button>
          <button disabled={!draft.trim()} onClick={() => makeIdea(i)}>
            Keep as our idea
          </button>
          <button onClick={() => edit("")}>Cancel</button>
          {i.quote && (
            <button
              disabled={!draft.trim()}
              className="dark"
              onClick={() => {
                update(i, { text: draft.trim() });
                edit("");
                filterBy("All");
                notify(change ? "Saved for review" : "Edit saved");
              }}
            >
              Save edit
            </button>
          )}
        </div>
      </div>
    );
  }
  function review() {
    const list = items.filter(
      (i) => filter === "All" || statusOf(i) === filter,
    );
    return (
      <div className="columns">
        {sourcePanel()}
        <section className="card review">
          <div className="row">
            <h2>
              {tab === "Review" ? "Requirements" : "Brief editor"}{" "}
              <span className="number">{items.length}</span>
            </h2>

            <button className="link" onClick={() => makeIdea()}>
              <Plus />
              Add idea
            </button>
          </div>
          {tab === "Review" && existingProduct(source) && (
            <p className="notice">
              This reads like a bug report or a change to an existing product.
              BriefReady checks requests for new websites, so some Missing
              points may not apply. Select one to remove it.
            </p>
          )}
          <div className="meter">
            <div
              role="img"
              aria-label={settled + " of " + items.length + " points settled"}
            >
              {(["Confirmed", "Unclear", "Missing"] as const).map((k) => (
                <span
                  key={k}
                  className={k}
                  style={{
                    flexGrow: items.filter((i) => statusOf(i) === k).length,
                  }}
                />
              ))}
            </div>
            <div className="next">
              <small>
                {settled === items.length
                  ? "Every point is settled. This brief is ready to build."
                  : settled + " of " + items.length + " points settled"}
              </small>
              {!!qs.length && (
                <button className="link" onClick={() => navigate("Questions")}>
                  {qs.length === 1
                    ? "Ask the client 1 question"
                    : "Ask the client " + qs.length + " questions"}
                  <ArrowRight />
                </button>
              )}
            </div>
          </div>
          {mode === "AI assisted" && tab === "Review" && (
            <p className="aiLine">
              <Sparkles />
              {items.some((i) => i.ai)
                ? "AI raised " +
                  items.filter((i) => i.ai).length +
                  " of these points. It cannot confirm anything, so check each one."
                : "AI also read a masked copy. None of its points are open now."}
            </p>
          )}
          {tab === "Review" ? (
            <div className="filters">
              {statuses.map((s) => (
                <button
                  key={s}
                  aria-pressed={filter === s}
                  onClick={() => {
                    filterBy(s);
                    edit("");
                    select(
                      items.find((i) => s === "All" || statusOf(i) === s)?.id ||
                        "",
                    );
                  }}
                >
                  {s !== "All" && <i className={s} />} {s}{" "}
                  <span>
                    {s === "All"
                      ? items.length
                      : items.filter((i) => statusOf(i) === s).length}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="intro">
              Select a line to edit it. Only supported wording reaches the
              checklist.
            </p>
          )}
          {list.map((i) => {
            const I = icons[i.area],
              active = selected === i.id;
            return (
              <div key={i.id} className={"item " + (active ? "active" : "")}>
                <div className="line">
                  <button
                    className="pick"
                    aria-pressed={active}
                    onClick={() => {
                      select(i.id);
                      if (tab === "Brief editor") openEdit(i);
                      else edit("");
                    }}
                  >
                    <span className="icon">
                      <I />
                    </span>
                    <span className="detail">
                      <b>{i.title}</b>
                      <span>{capital(statement(i)) || "To be confirmed"}</span>
                      {statusOf(i) === "Unclear" && !warning(i) && (
                        <span className="why">
                          {i.asked
                            ? "Waiting for the client’s answer."
                            : i.note ||
                              unclearReason(i.area, wording(i)) ||
                              "The client hasn’t settled this yet."}
                        </span>
                      )}
                      {i.ai && (
                        <span className="byAi">
                          <Sparkles />
                          {i.ai === "found"
                            ? "Found by AI"
                            : "AI doubts this. The rules had confirmed it."}
                        </span>
                      )}
                    </span>
                    <Badge item={i} />
                  </button>
                  {
                    <button
                      aria-label={"Edit " + i.title}
                      className="pencil"
                      onClick={() => openEdit(i)}
                    >
                      <Pencil />
                    </button>
                  }
                </div>
                {active && i.quote && (
                  <div className="mobileEvidence">Source · {i.quote}</div>
                )}
                {i.idea && (
                  <div className="idea">
                    <Lightbulb /> My idea · {i.idea}
                    {
                      <>
                        <button onClick={() => makeIdea(i)}>Edit idea</button>
                        <button
                          onClick={() => {
                            if (i.id.startsWith("idea-"))
                              set(items.filter((x) => x !== i));
                            else update(i, { idea: undefined });
                          }}
                        >
                          Remove
                        </button>
                      </>
                    }
                  </div>
                )}
                {active && i.ai && editing !== i.id && (
                  <div className="aiChoice">
                    <button
                      className="outline"
                      onClick={() => {
                        const next = dismissAi(items, i, source);
                        set(next);
                        if (!next.some((x) => x.id === i.id))
                          select(next[0]?.id || "");
                        notify(
                          i.ai === "found"
                            ? "Removed from the brief"
                            : "Confirmed again from the client’s words",
                        );
                      }}
                    >
                      {i.ai === "found"
                        ? "Not a requirement"
                        : "The wording is clear"}
                    </button>
                    <button className="link" onClick={() => openQuestion(i)}>
                      Ask the client <ArrowRight />
                    </button>
                  </div>
                )}
                {active && editing !== i.id && i.status === "Missing" && (
                  <div className="missingChoice">
                    <button className="link" onClick={() => openQuestion(i)}>
                      Ask about {i.title.toLowerCase()} <ArrowRight />
                    </button>
                    {!i.idea && (
                      <button
                        onClick={() => {
                          set(items.filter((x) => x !== i));
                          select("");
                          notify(i.title + " removed from this brief");
                        }}
                      >
                        Doesn’t apply here
                      </button>
                    )}
                  </div>
                )}
                {active && editing !== i.id && warning(i) && (
                  <p className="notice">{warning(i)?.reason}</p>
                )}
                {editing === i.id && editor(i)}
              </div>
            );
          })}
          {!list.length && (
            <p className="intro">No requirements in this group.</p>
          )}
          <div className="bar">
            <button
              onClick={() =>
                navigate(tab === "Review" ? "Brief editor" : "Checklist")
              }
              className="dark"
            >
              {tab === "Review" ? "Edit brief" : "Open checklist"}
              <ArrowRight />
            </button>
          </div>
        </section>
      </div>
    );
  }
  const [lastQuestions, showQuestions] = state(initial.lastQuestions || "");
  const [completed, finish] = state(initial.completed);
  const [sync, setSync] = state("Saved"),
    [issue, setIssue] = state(""),
    [retry, setRetry] = state(0);
  const [event, log] = state<{ action: string; detail: string } | null>(null);
  const [versions, history] = state<Version[]>([]),
    [version, chooseVersion] = state(0),
    [historyError, setHistoryError] = state(false);
  const rev = useRef(initial.revision),
    saving = useRef(false);
  const view = { name, source, mode, items, pending, omit, done };
  const snap = JSON.stringify({ value: view, completed });
  const last = useRef(snap),
    lastEvent = useRef(event);
  const changes = useRef<any[]>([]);
  function logEvent(action: string, detail: string) {
    if (action === "Copied questions") showQuestions(detail);
    log({ action, detail });
  }
  async function flush() {
    if (saving.current || !changes.current.length) return;
    saving.current = true;
    setSync("Saving…");
    setIssue("");
    try {
      while (changes.current.length) {
        const res = await request("save", {
          id: initial.id,
          revision: rev.current,
          ...changes.current[0],
        });
        if (res.status === 409) {
          setIssue(
            "This project changed in another tab. Copy unsaved edits before reloading.",
          );
          setSync("Unsaved");
          return;
        }
        if (!res.ok) throw Error();
        rev.current = (await res.json()).revision;
        changes.current.shift();
      }
      setSync("Saved");
    } catch {
      setIssue("Changes could not be saved. Keep this tab open and retry.");
      setSync("Unsaved");
    } finally {
      saving.current = false;
    }
  }
  useEffect(() => {
    if (last.current !== snap || lastEvent.current !== event) {
      changes.current.push({
        ...JSON.parse(snap),
        event: event === lastEvent.current ? null : event,
      });
      last.current = snap;
      lastEvent.current = event;
    }
    if (!issue) flush();
  }, [snap, event, retry]);
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (changes.current.length) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  useEffect(() => {
    if (tab !== "History" || sync !== "Saved" || changes.current.length) return;
    let live = true;
    setHistoryError(false);
    request("history", { id: initial.id })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const rows = await r.json();
        if (live) history(rows);
      })
      .catch(() => {
        if (live) setHistoryError(true);
      });
    return () => {
      live = false;
    };
  }, [tab, sync, retry, completed]);
  function historyView() {
    const e = versions.find((v) => v.number === version) || versions[0];
    if (historyError)
      return <button onClick={() => setRetry(retry + 1)}>Retry history</button>;
    if (!e) return <p className="intro">{issue || "Loading history…"}</p>;
    const v = e.value;
    return (
      <div className="columns timeline">
        <section className="card">
          <div className="row">
            <h2>
              <History />
              Project history
            </h2>
            <small>{versions.length} versions</small>
          </div>
          <div className="entries">
            {versions.map((r) => (
              <button
                key={r.number}
                aria-pressed={e === r}
                onClick={() => chooseVersion(r.number)}
              >
                <small>
                  V{r.number} · {date(r.time)}
                </small>
                <b>{r.action}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="row">
            <h2>{v.name}</h2>
            <small>
              Version {e.number} · {e.completed ? "Completed" : "Active"}
            </small>
          </div>
          <div className="inside">
            <b>{e.action}</b>
            {e.detail && <blockquote className="pre">{e.detail}</blockquote>}
            {v.pending.length > 0 && (
              <details open>
                <summary>{v.pending.length} proposed changes</summary>
                {v.pending.map((p) => (
                  <p key={p.id}>
                    {p.title} · {p.quote}
                  </p>
                ))}
              </details>
            )}
            <details open>
              <summary>Brief at this point</summary>
              <p className="pre">{exportBrief(v.name, v.items)}</p>
            </details>
            <details>
              <summary>Checklist</summary>
              {tasks(v.items).map((t) => (
                <p key={t.id}>
                  {v.done.includes(t.id) ? "✓" : "○"} {t.text}
                </p>
              ))}
            </details>
            <details>
              <summary>Selected questions</summary>
              {questions(v.items)
                .filter((q) => !v.omit.includes(q.id))
                .map((q) => (
                  <p key={q.id}>{q.question}</p>
                ))}
            </details>
            <details>
              <summary>Original request</summary>
              <p className="pre">{v.source}</p>
            </details>
            <button
              className="outline"
              onClick={() => copy(exportBrief(v.name, v.items))}
            >
              <Copy />
              Copy this version
            </button>
          </div>
        </section>
      </div>
    );
  }
  const [batch, remember] = state<{
    before: Project;
    after: Project;
    applied: Item[];
    raw: string;
    selected: string;
  } | null>(null);
  function install(
    result: Pick<Project, "items" | "done" | "pending" | "omit">,
  ) {
    set(result.items);
    queue(result.pending);
    skip(result.omit);
    tick(result.done);
    chooseVersion(0);
  }
  function undoReply() {
    if (!batch || JSON.stringify(view) !== JSON.stringify(batch.after)) return;
    install(batch.before);
    select(batch.selected);
    typeReply(batch.before.pending.length ? "" : batch.raw);
    remember(null);
    record(false);
    logEvent("Undid reply analysis", batch.raw);
    notify("Previous brief restored");
  }
  function applyAnalysis(
    raw: string,
    result: ReturnType<typeof reconcilePlan>,
    reason: string,
    notice = "",
  ) {
    const { applied, pending: remaining } = result;
    const next = {
      ...view,
      items: result.items,
      done: result.done,
      omit: result.omit,
      pending: remaining,
    };
    remember({ before: view, after: next, applied, raw, selected });
    install(next);
    if (applied.length) select(applied[0].id);
    record(true);
    aim("");
    typeReply("");
    allow(false);
    const summary =
      applied.length + " updated · " + remaining.length + " to review";
    logEvent(reason + " · " + summary, raw);
    notify(notice + summary);
  }
  async function analyse() {
    if (!reply.trim() || pending.length || busy) return;
    wait(true);
    try {
      const scope = refineScope(source, items);
      const points = await suggestions(
        cleanReply(reply),
        ai,
        scope.filter((i) => !safe(i)).slice(0, 12),
      );
      let plan = planReply(reply, scope, lastQuestions, omit, {}, points || []);
      const about = scope.find((i) => i.id === target);
      if (about && plan.length === 1)
        plan = [
          { ...plan[0], row: answerFor(plan[0].row, about), linked: true },
        ];
      applyAnalysis(
        reply,
        reconcilePlan(plan, scope, done, omit),
        "Analysed reply",
        ai && !points ? "AI unavailable. Local analysis. " : "",
      );
    } finally {
      wait(false);
    }
  }
  async function recheck() {
    if (busy || sync !== "Saved" || changes.current.length || reply.trim())
      return;
    wait(true);
    try {
      const res = await request("history", { id: initial.id });
      if (!res.ok) throw Error();
      const entries: Version[] = await res.json();
      if (entries[0]?.number !== rev.current) {
        notify("Reload this project to see its latest version.");
        return;
      }
      // Walk backwards past any undone analyses to recover the answer that
      // produced the current batch, even after a restart.
      let undone = 0;
      const index = entries.findIndex((e) => {
        if (e.action === "Undid reply analysis") {
          undone++;
          return false;
        }
        if (!/^(?:Reanalysed|Analysed) (?:WhatsApp )?reply ·/.test(e.action))
          return false;
        if (undone) {
          undone--;
          return false;
        }
        return true;
      });
      const saved = entries[index];
      if (!saved?.detail) {
        notify("No saved reply found. Paste the answer to analyse it.");
        return;
      }
      const skipped = entries
        .slice(0, index)
        .filter((e) => e.action.startsWith("Skipped change"))
        .map((e) => e.detail);
      const result = reanalyseSaved(
        source,
        items,
        saved.detail,
        done,
        omit,
        skipped,
        lastQuestions,
        pending,
      );
      applyAnalysis(saved.detail, result, "Reanalysed reply");
    } catch {
      notify("Could not load this project’s reply. Try again.");
    } finally {
      wait(false);
    }
  }
  const [target, aim] = state("");
  // The pending answer whose place is being changed by hand.
  const [placing, place] = state("");
  const [reviewed, record] = state(false);
  const complete = work.filter((t) => done.includes(t.id)).length;
  const proposals = items.filter((i) => i.idea);
  function checklistView() {
    return (
      <div className="columns">
        <aside className="card">
          <div className="row">
            <h2>
              <ClipboardCheck />
              Handoff progress
            </h2>
          </div>
          <div className="inside">
            <strong className="score">
              {complete} / {work.length}
            </strong>
            <p>Confirmed items checked</p>
            <progress max={work.length || 1} value={complete} />
            <p>
              {items.filter((i) => !safe(i)).length} open items remain outside
              this checklist.
            </p>
            <button className="link" onClick={() => navigate("Review")}>
              Review scope
              <ArrowRight />
            </button>
          </div>
          {!!proposals.length && (
            <div className="notice">
              <b>My idea</b>
              {proposals.map((i) => (
                <p key={i.id}>{i.idea}</p>
              ))}
            </div>
          )}
        </aside>
        <section className="card">
          <div className="row">
            <h2>
              <ListChecks />
              Build checklist
            </h2>
            <button
              className="outline"
              disabled={!work.length}
              onClick={() => copy(checklist)}
            >
              <Copy />
              Copy checklist
            </button>
          </div>
          <p className="intro">
            Check off delivery tasks, exclusions and client commitments as you
            verify them.
          </p>
          {work.map((t) => (
            <div className="block row" key={t.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={done.includes(t.id)}
                  onChange={() =>
                    tick(
                      done.includes(t.id)
                        ? done.filter((x) => x !== t.id)
                        : [...done, t.id],
                    )
                  }
                />
                <span className={done.includes(t.id) ? "strike" : ""}>
                  {capital(t.text)}
                </span>
              </label>
              <button
                className="link"
                onClick={() => {
                  select(t.source.id);
                  navigate("Review");
                }}
              >
                Source
                <ChevronRight />
              </button>
            </div>
          ))}
          {!work.length && (
            <p className="notice">
              No confirmed work yet. Review the client’s answers first.
            </p>
          )}
          <div className="bar">
            <button disabled={!complete} onClick={() => tick([])}>
              <RotateCcw />
              Reset checks
            </button>
            <button className="dark" onClick={() => navigate("Draft check")}>
              Check a draft
              <ArrowRight />
            </button>
          </div>
        </section>
      </div>
    );
  }
  function questionsView() {
    return (
      <div className="columns">
        <aside className="card">
          <div className="row">
            <h2>
              <Send />
              Message preview
            </h2>
          </div>
          <div className="inside">
            <p className="pre">
              {questionList || "Choose questions to include in your message."}
            </p>
            <button
              className="dark"
              disabled={!included.length}
              onClick={() => copy(questionList, "Copied questions")}
            >
              <Copy />
              Copy questions
            </button>
          </div>
        </aside>
        <section className="card">
          <div className="row">
            <h2>Questions for the client</h2>
            <small>{included.length} selected</small>
          </div>
          <p className="intro">
            Up to seven open questions, ordered by how much they could change
            the quote. Use Ask on a requirement to put it first.
          </p>
          {qs.map((i) => (
            <div className="block row" key={i.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!omit.includes(i.id)}
                  onChange={() =>
                    skip(
                      omit.includes(i.id)
                        ? omit.filter((x) => x !== i.id)
                        : [...omit, i.id],
                    )
                  }
                />
                {i.question}
              </label>
              <button
                aria-label={"Edit question for " + i.title}
                onClick={() => openQuestion(i)}
              >
                <Pencil />
              </button>
            </div>
          ))}
          {!qs.length && <p className="notice">There are no open questions.</p>}
          <div className="bar">
            <small>Send these to your client, then paste their reply.</small>
            <button className="dark" onClick={() => navigate("Reply")}>
              Paste reply <ArrowRight />
            </button>
          </div>
        </section>
      </div>
    );
  }
  function repliesView() {
    const justApplied =
      batch?.applied.filter((row) => items.some((x) => x.id === row.id)) || [];
    const canUndo =
      batch && JSON.stringify(view) === JSON.stringify(batch.after);
    const legacy =
      items.some((x) => x.reply) &&
      JSON.stringify(refineScope(source, items)) !== JSON.stringify(items);
    const p = pending[0],
      open = items.filter((i) => !safe(i));
    const match = p?.match;
    const related = items.find((i) => i.id === match);
    const approve = () => {
      // "Not decided yet" is not a new requirement. Keep the client's earlier
      // words and ask again.
      if (related && noDecision.test(p.quote)) {
        logEvent("Skipped change · " + p.title + ", still undecided", p.quote);
        install({
          items: items.map((i) => (i === related ? { ...i, asked: true } : i)),
          done,
          omit: omit.filter((id) => id !== related.id),
          pending: pending.slice(1),
        });
        notify("Kept as an open question");
        return;
      }
      const next = { ...p, idea: related?.idea, ai: undefined };
      logEvent("Applied reply · " + next.title, next.quote);
      install({
        ...applyAnswers(items, [next], done, omit),
        // Later answers about the same point follow it to its new line.
        pending: pending
          .slice(1)
          .map((x) =>
            related && x.match === related.id ? { ...x, match: next.id } : x,
          ),
      });
      select(next.id);
      notify(safe(next) ? "Added to the brief" : "Added as an open point");
    };
    return (
      <div className="columns">
        <section className="card">
          <div className="row">
            <h2>
              <Mail />
              Reply
            </h2>
          </div>
          <div className="inside">
            <p>
              Paste what <b>{initial.client}</b> sent back. Several messages
              together are fine.
            </p>
            {(p || legacy) && (
              <div className="reference">
                <p>
                  Check the last saved answer against this project again. The
                  original reply stays in History.
                </p>
                <button
                  type="button"
                  className="outline"
                  disabled={
                    busy || sync !== "Saved" || !!reply.trim() || !!issue
                  }
                  onClick={recheck}
                >
                  <RotateCcw />
                  Reanalyse saved reply
                </button>
              </div>
            )}
            {lastQuestions && (
              <details className="reference" open>
                <summary>Last copied questions</summary>
                <p
                  className="pre"
                  tabIndex={0}
                  aria-label="Last copied questions"
                >
                  {lastQuestions}
                </p>
              </details>
            )}
            <textarea
              rows={6}
              disabled={busy}
              value={reply}
              onChange={(e) => {
                typeReply(e.target.value);
                record(false);
              }}
              aria-label="Paste reply"
              placeholder={"1. Yes\n2. INR 60000, fixed\n3. No"}
            />
            {reply.length > 6000 && (
              <p className="warn">
                Paste up to 6,000 characters at a time. Split this conversation
                into shorter messages.
              </p>
            )}
            <label>
              Related question (optional, for one answer)
              <select value={target} onChange={(e) => aim(e.target.value)}>
                <option value="">Match by topic</option>
                {open.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title}
                  </option>
                ))}
              </select>
            </label>
            <OptIn ai={ai} allow={allow} reply text={cleanReply(reply)} />
            {p && (
              <small>
                Review the remaining changes or reanalyse the saved reply before
                pasting another answer.
              </small>
            )}
            <button
              className="dark"
              disabled={
                !reply.trim() || !!p || busy || !!issue || reply.length > 6000
              }
              onClick={analyse}
            >
              {busy ? "Analysing…" : "Analyse reply"}
              <ArrowRight />
            </button>
          </div>
        </section>
        <section className="card">
          <div className="row">
            <h2>Analysis results</h2>
            <small>{pending.length} pending</small>
          </div>
          {!!justApplied.length && (
            <>
              <div className="row block">
                <h2>
                  <CircleCheck />
                  Updated automatically
                </h2>
                {canUndo && (
                  <button
                    className="outline"
                    disabled={busy || !!issue}
                    onClick={undoReply}
                  >
                    <Undo2 />
                    Undo updates
                  </button>
                )}
              </div>
              {justApplied.map((row) => (
                <div className="block" key={row.id}>
                  <b>{row.title}</b>
                  <p>{statement(row)}</p>
                  {batch?.before.items.find((x) => x.id === row.match)
                    ?.text && (
                    <small>
                      Previously ·{" "}
                      {
                        batch?.before.items.find((x) => x.id === row.match)
                          ?.text
                      }
                    </small>
                  )}
                </div>
              ))}
            </>
          )}
          {p ? (
            <div className="inside">
              <p>
                <b>Needs review</b> ·{" "}
                {related
                  ? "We placed this answer for you. Check it before it goes in."
                  : "We couldn’t tell what this answers. Choose a place for it."}
              </p>
              <blockquote>{p.quote}</blockquote>
              {p.ai === "questioned" && p.note && (
                <p className="byAi">
                  <Sparkles /> AI doubts this answer. {p.note}
                </p>
              )}
              {related && placing !== p.id ? (
                <div className="placed">
                  <div>
                    <small>
                      {p.ai === "matched" ? (
                        <>
                          <Sparkles /> Place chosen by AI
                        </>
                      ) : (
                        <>
                          <Check /> Place chosen automatically
                        </>
                      )}
                    </small>
                    <b>{related.title}</b>
                    <p>
                      {related.quote
                        ? "Replaces “" + statement(related) + "”"
                        : "Fills a missing point"}
                    </p>
                  </div>
                  {safe(p) ? (
                    <small>Waiting for your approval</small>
                  ) : (
                    <Badge item={p} />
                  )}
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => place(p.id)}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <label>
                  Where does this belong?
                  <select
                    disabled={busy}
                    value={related?.id || ""}
                    onChange={(e) => {
                      const about = items.find((i) => i.id === e.target.value);
                      place(p.id);
                      queue([
                        about
                          ? { ...answerFor(p, about), ai: undefined }
                          : { ...p, match: "", ai: undefined },
                        ...pending.slice(1),
                      ]);
                    }}
                  >
                    <option value="">Add as a separate item</option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.title} · {statement(i) || "Missing"}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!safe(p) && (
                <p>
                  This wording is still unclear and will stay off the checklist.
                </p>
              )}
              <div className="actions">
                <button
                  onClick={() => {
                    if (busy) return;
                    logEvent("Skipped change · " + p.title, p.quote);
                    queue(pending.slice(1));
                  }}
                >
                  Skip
                </button>
                <button className="dark" disabled={busy} onClick={approve}>
                  <Check />
                  {safe(p)
                    ? "Approve change"
                    : noDecision.test(p.quote)
                      ? "Ask again later"
                      : "Keep open"}
                </button>
              </div>
            </div>
          ) : (
            <p className="intro">
              {justApplied.length
                ? "The brief, questions and checklist now reflect these answers."
                : reviewed
                  ? "No further changes. Vague or repeated answers leave the brief unchanged."
                  : "Short numbered answers such as “1. Yes” work too. Clear answers update the brief. Anything uncertain waits here for you."}
            </p>
          )}
          {!p && qs.length === 1 && (
            <p className="intro">
              <b>Still open</b> · {qs[0].question}
            </p>
          )}
          <div className="intro">
            {items.filter(safe).length} confirmed ·{" "}
            {items.filter((i) => !safe(i)).length} unresolved · {work.length}{" "}
            checklist tasks
          </div>
          <div className="bar">
            <button onClick={() => navigate("Questions")}>
              {qs.length} open {qs.length === 1 ? "question" : "questions"}
            </button>
            <button className="link" onClick={() => navigate("Review")}>
              Back to review <ArrowRight />
            </button>
          </div>
        </section>
      </div>
    );
  }
  function draftView() {
    const result = compared ? audit(items, outside) : null;
    return (
      <div className="columns">
        <section className="card">
          <div className="row">
            <h2>
              <FileText />
              Outgoing draft
            </h2>
          </div>
          <div className="inside">
            <p>
              Paste a plain-text draft. Put one statement per line or sentence.
            </p>
            <textarea
              aria-label="Outgoing draft"
              rows={9}
              value={outside}
              maxLength={9000}
              onChange={(e) => {
                typeOutside(e.target.value);
                compare(false);
              }}
            />
            <div className="actions">
              <button
                onClick={() => {
                  typeOutside("");
                  compare(false);
                }}
              >
                Clear
              </button>
              <button
                className="dark"
                disabled={!outside.trim()}
                onClick={() => {
                  compare(true);
                  logEvent("Checked outgoing draft", outside);
                }}
              >
                Compare draft
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>
        <section className="card">
          <div className="row">
            <h2>Differences</h2>
          </div>
          <p className="intro">
            Checks wording against confirmed lines. A rewrite can appear as both
            an omission and an addition.
          </p>
          {result && (
            <>
              {!result.missing.length && !result.extra.length ? (
                <p className="notice">All confirmed lines match.</p>
              ) : (
                <>
                  <div className="block">
                    <b>Added or changed · {result.extra.length}</b>
                    {result.extra.map((s, n) => (
                      <p key={n} className="warn">
                        {s}
                      </p>
                    ))}
                  </div>
                  <div className="block">
                    <b>Missing or rewritten · {result.missing.length}</b>
                    {result.missing.map((s, n) => (
                      <p key={n} className="notice">
                        {s}
                      </p>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          <div className="bar">
            <button onClick={() => navigate("Review")}>
              Review scope
              <ArrowRight />
            </button>
          </div>
        </section>
      </div>
    );
  }
  function content() {
    if (tab === "History") return historyView();
    switch (tab) {
      case "Checklist":
        return checklistView();
      case "Questions":
        return questionsView();
      case "Reply":
        return repliesView();
      case "Draft check":
        return draftView();
      default:
        return review();
    }
  }
  const activeQ = items.find((i) => i.id === asked);

  return (
    <>
      <header>
        <div className="frame top solo">
          <Brand />
          <div className="actions">
            <small className="muted">
              <ShieldCheck />
              {sync}
            </small>
            <button
              aria-label="How it works"
              onClick={() => show("How it works")}
            >
              <HelpCircle />
            </button>
            <button
              className="outline"
              disabled={sync !== "Saved" || busy}
              onClick={back}
            >
              <FolderOpen />
              Projects
            </button>
          </div>
        </div>
      </header>
      <main className="frame">
        {issue && (
          <div className="warn row" role="alert">
            {issue}
            <button onClick={() => location.reload()}>Reload</button>
            {issue.includes("could not") && (
              <button
                onClick={() => {
                  setIssue("");
                  setRetry(retry + 1);
                }}
              >
                Retry
              </button>
            )}
          </div>
        )}
        <div className="clientLine">
          <div className="projectPath">
            <button
              type="button"
              className="backProjects"
              disabled={sync !== "Saved" || busy}
              onClick={back}
            >
              <ArrowLeft aria-hidden="true" /> Back to projects
            </button>
            <span>{initial.client}</span>
          </div>
          <div className="actions">
            <button
              className="quietly"
              disabled={busy || sync !== "Saved"}
              onClick={() => show("Delete project")}
            >
              <Trash2 />
              Delete
            </button>
            <button
              onClick={() => {
                finish(!completed);
                chooseVersion(0);
              }}
              disabled={busy || !!issue}
            >
              {completed ? (
                <>
                  <RotateCcw />
                  Reopen project
                </>
              ) : (
                <>
                  <CircleCheck />
                  Mark complete
                </>
              )}
            </button>
          </div>
        </div>{" "}
        <div className="hero row">
          <div className="heading">
            <h1>{name}</h1>
            {completed && <span className="demo">Completed</span>}
            {
              <button
                aria-label="Rename project"
                onClick={() => {
                  rename(name);
                  show("Rename project");
                }}
              >
                <Pencil />
              </button>
            }
            {(source === sample || source === "sample") && (
              <span className="demo">Sample project</span>
            )}
          </div>
          {
            <div className="actions">
              <button className="mode" onClick={() => show("Review mode")}>
                <span className="dot" />
                {mode}
              </button>
              <button className="outline" onClick={() => show("Export brief")}>
                <Download />
                Export <ChevronDown />
              </button>
            </div>
          }
        </div>
        {
          <nav className="tabs" aria-label="Project">
            {(Object.keys(tabs) as Tab[]).map((t) => {
              const I = tabs[t];
              return (
                <button
                  key={t}
                  disabled={busy}
                  aria-pressed={tab === t}
                  onClick={() => navigate(t)}
                >
                  <I />
                  {t}
                  {t === "Reply" && pending.length > 0 && (
                    <span className="number">{pending.length}</span>
                  )}
                  {t === "Questions" && (
                    <span className="number">{qs.length}</span>
                  )}
                </button>
              );
            })}
          </nav>
        }
        {content()}
      </main>
      {toast && (
        <div className="toast" role="status">
          <CheckCheck />
          {toast}
        </div>
      )}
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Rename project" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setName(project.trim());
                close();
              }}
            >
              <label>
                Project name
                <input
                  autoFocus
                  required
                  value={project}
                  maxLength={70}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <button className="dark" disabled={!project.trim()}>
                Save name
              </button>
            </form>
          )}
          {modal === "Delete project" && (
            <>
              <p>
                This removes “{name}” and all {rev.current} saved versions. It
                can’t be undone.
              </p>
              <div className="actions">
                <button className="outline" onClick={close}>
                  Keep project
                </button>
                <button
                  className="dark danger"
                  onClick={async () => {
                    const res = await request("delete", { id: initial.id });
                    if (res.ok) back();
                    else {
                      close();
                      notify("The project could not be deleted.");
                    }
                  }}
                >
                  Delete project
                </button>
              </div>
            </>
          )}
          {modal === "My idea" && (
            <>
              <p>
                Ideas stay separate from confirmed work, including in the
                exported brief.
              </p>
              <label>
                Suggestion
                <textarea
                  autoFocus
                  value={idea}
                  maxLength={1200}
                  onChange={(e) => propose(e.target.value)}
                />
              </label>
              <button
                className="dark"
                disabled={!idea.trim()}
                onClick={() => {
                  const i = items.find((x) => x.id === ideaFor);
                  if (i)
                    update(i, {
                      idea: idea.trim(),
                      text: wording(i),
                      ...(i.id.startsWith("idea-")
                        ? {
                            question:
                              "Would you like us to include this suggestion? “" +
                              idea.trim() +
                              "”",
                          }
                        : {}),
                    });
                  else
                    set([
                      {
                        area: "Other",
                        title: "My suggestion",
                        text: "",
                        quote: "",
                        at: -1,
                        question:
                          "Would you like us to include this suggestion? “" +
                          idea.trim() +
                          "”",
                        status: "Missing",
                        idea: idea.trim(),
                        id: "idea-" + Date.now(),
                      },
                      ...items,
                    ]);
                  edit("");
                  filterBy("All");
                  close();
                  notify("Saved as a proposal");
                }}
              >
                Save idea
              </button>
            </>
          )}
          {modal === "Ask the client" && activeQ && (
            <>
              <p>
                This will put the item in your question list and keep it off the
                checklist.
              </p>
              <label>
                Question
                <textarea
                  value={questionText}
                  onChange={(e) => askText(e.target.value)}
                />
              </label>
              <button
                className="dark"
                disabled={!questionText.trim()}
                onClick={() => {
                  update(activeQ, {
                    asked: true,
                    question: questionText.trim(),
                  });
                  skip(omit.filter((x) => x !== asked));
                  navigate("Questions");
                }}
              >
                Add to questions
              </button>
            </>
          )}
          {modal === "Export brief" && (
            <>
              <p>
                Review the plain text before sharing. Unresolved items and
                suggestions keep their labels.
              </p>
              {settled < items.length && (
                <p className="warn">
                  <CircleAlert />
                  {items.length - settled} of {items.length} points are not
                  settled. They are labelled “To be confirmed” below.
                </p>
              )}
              <textarea
                aria-label="Brief preview"
                readOnly
                rows={12}
                value={brief}
              />
              <div className="actions">
                <button className="outline" onClick={() => download(brief)}>
                  <Download />
                  Download .txt
                </button>
                <button
                  className="dark"
                  onClick={() => copy(brief, "Copied brief")}
                >
                  <Copy />
                  Copy brief
                </button>
              </div>
            </>
          )}
          {modal === "Copy manually" && (
            <>
              <p>
                Clipboard access is unavailable. Select the text and copy it
                with Ctrl+C.
              </p>
              <textarea
                aria-label="Copy text"
                autoFocus
                readOnly
                onFocus={(e) => e.target.select()}
                rows={10}
                value={manual}
              />
            </>
          )}
          {modal === "Review mode" && (
            <>
              <p>
                {mode === "Limited review"
                  ? "Local rules checked the message. AI analysis was skipped or unavailable. Some wording may be missed."
                  : "AI looked for points that the rules missed. It can raise a point or doubt one. Only the rules, using the client’s own words, can confirm."}
              </p>

              <p>
                {isLocal
                  ? "Project history is encrypted on this computer. Anyone who can open this running app can view all projects."
                  : "Projects are saved in this browser only. Clearing the browser’s site data removes them, and anyone using this browser profile can open them."}
              </p>
            </>
          )}
          {modal === "How it works" && (
            <>
              <p>
                Select a requirement to see the client’s words. Edit the brief
                and tick off confirmed tasks in Checklist.
              </p>
              <p>
                Send the selected questions to your client. Paste their answer
                in Reply and choose Analyse reply. Clear matches update
                automatically. Review any remaining changes.
              </p>
              <p>
                If your client numbers their answers, such as “1. Yes 2. No”,
                each answer goes to the question with that number in the list
                you copied.
              </p>
              <p>
                History saves each version, including pasted answers and
                completed work. Return to Projects to switch clients.
              </p>
              <button className="dark" onClick={close}>
                Got it
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
