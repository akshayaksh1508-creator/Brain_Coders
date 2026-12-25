"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type Dispatch } from "react";
import { interpretReply } from "@/lib/answers";
import { boardReducer, viewBoard, type Action, type Board, type BoardView, type CardView, type SentenceView } from "@/lib/board";
import { CHOICE_GUIDES, choiceTopicFor, type ChoiceOption, type ChoiceTopic } from "@/lib/choices";
import { blocksToText, boardToMarkdown, copyBlocks, copyOptions, plural, type CopyBlock, type CopyKind } from "@/lib/copy";
import { matchReplies } from "@/lib/replies";
import { MESSAGE_LIMIT } from "@/lib/review";
import { hedgeSpan } from "@/lib/trace";
import type { Column, Span } from "@/lib/types";
import { CardTile, EditFields, Tag, WaysOut, type Draft } from "./CardTile";
import { MessageList } from "./MessagePanel";
import { MessageThreads, type SourceLink } from "./MessageThreads";
import { Sheet, Tick } from "./Sheet";
import { useBoardDrop } from "./useBoardDrop";
import { BriefPrinter } from "./BriefPrinter";

const NARROW = "(max-width: 899px)";
/** Below this there is no room for four columns, so the questions lead. */
const COMPACT = "(max-width: 1239px)";
const useMedia = (media: string) =>
  useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(media);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(media).matches,
    () => false,
  );

/** The group being read, so its shortcut can stand out. */
function useCurrentGroup(groups: Column[], active: boolean): [Column, (group: Column) => void] {
  const [current, setCurrent] = useState<Column>(groups[0]);
  const chosen = useRef<Column | null>(null);
  const order = groups.join();
  useEffect(() => {
    if (!active) return;
    const read = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const top = (order.split(",") as Column[]).find((group) => (document.getElementById(`column-${group}`)?.getBoundingClientRect().bottom ?? 0) > 180);
      setCurrent((atEnd && window.scrollY > 0 && chosen.current) || top || groups[0]);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [active, order, groups]);
  return [current, (group) => { chosen.current = group; setCurrent(group); }];
}

const WIDE_ORDER: Column[] = ["confirmed", "provides", "ask", "excluded"];
const COMPACT_ORDER: Column[] = ["ask", "confirmed", "provides", "excluded"];

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function summary(board: BoardView, short: boolean): string {
  const cards = plural(board.cards.length, "card");
  const review = board.cards.filter((view) => view.finding).length;
  if (review) return `${cards}. ${review} ${review === 1 ? "needs" : "need"} review.`;
  const ideas = board.cards.filter((view) => view.label === "proposed").length;
  if (ideas) return `${cards}. ${ideas} ${ideas === 1 ? "is your idea" : "are your ideas"}.`;
  if (board.waiting) return `${cards}. ${short ? board.waiting : plural(board.waiting, "sentence")} not used yet.`;
  return `${cards}. Every sentence is sorted.`;
}

interface Props {
  state: Board;
  dispatch: Dispatch<Action>;
  /** The message was sorted just now, so the cards drop onto the board. */
  arriving: boolean;
  onNew: () => void;
}

export function BoardScreen({ state, dispatch, arriving, onNew }: Props) {
  const board = useMemo(() => viewBoard(state), [state]);
  const { voice } = board;
  const narrow = useMedia(NARROW);
  const order = useMedia(COMPACT) ? COMPACT_ORDER : WIDE_ORDER;
  const [current, setCurrent] = useCurrentGroup(order, narrow);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"copy" | "message" | "replies" | "choices" | null>(null);
  const [choiceView, setChoiceView] = useState<{ topic: ChoiceTopic; cardId?: string; picked?: string } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyOverrides, setReplyOverrides] = useState<Record<number, { cardId?: string; keepOpen?: boolean; approved?: boolean }>>({});
  const [result, setResult] = useState<{ kind: CopyKind; ok: boolean; blocks: CopyBlock[]; title: string; about: string } | null>(null);
  const [focus, setFocus] = useState<{ card?: string; sentence?: string; source?: SourceLink } | null>(null);
  const [preview, setPreview] = useState<SourceLink | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<Column | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(0), 1800);
    return () => window.clearTimeout(timer);
  }, [saved]);
  const [spoken, setSpoken] = useState("");
  const copyButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that opened the board is gone, so the keyboard and screen readers carry on from its name.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const written = [...board.cards].sort((a, b) => (a.card.evidence[0]?.start ?? Infinity) - (b.card.evidence[0]?.start ?? Infinity));
  const { board: main, dropping, stage, finish } = useBoardDrop(arriving, written.map((view) => view.card.id));

  const canTrace = !narrow && !collapsed && !dropping && !dragging && !sheet && !draft && !checking && !result;
  const active = canTrace ? preview ?? focus?.source : undefined;
  const fromCard = (view: CardView): SourceLink | undefined => {
    const evidence = view.card.evidence[0];
    if (!evidence) return;
    const clause = board.sentences.flatMap(row => row.sentence.clauses)
      .find(part => part.start <= evidence.start && part.end > evidence.start);
    return { start: clause?.start ?? evidence.start, ids: [view.card.id], reverse: true };
  };
  useEffect(() => {
    if (!canTrace) setPreview(null);
  }, [canTrace, board]);
  useEffect(() => {
    if (!preview && !focus?.source) return;
    const clear = () => {
      setPreview(null);
      setFocus(current => current?.source ? null : current);
    };
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest("[data-source]"))) clear();
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") clear(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [preview, focus?.source]);
  const pin = (source: SourceLink) => {
    setPreview(null);
    if (focus?.source?.start === source.start) return setFocus(null);
    setFocus({ source });
    setSheet(null);
    requestAnimationFrame(() => document.getElementById(`tile-${source.ids[0]}`)?.scrollIntoView({ block: narrow ? "center" : "nearest" }));
  };
  const lit = (view: CardView) => Boolean(!active && focus?.source?.ids.includes(view.card.id)) || focus?.card === view.card.id || Boolean(focus?.sentence && board.sentences.find((entry) => entry.sentence.id === focus.sentence)?.cards.includes(view));
  const marks: Span[] = focus?.card ? (board.cards.find((view) => view.card.id === focus.card)?.card.evidence ?? []) : focus?.sentence ? board.sentences.filter((entry) => entry.sentence.id === focus.sentence).map((entry) => entry.sentence) : [];
  /** The exact tentative word inside what is marked, if it can be found for certain. */
  const pickedSentence = focus?.sentence ? board.sentences.find((entry) => entry.sentence.id === focus.sentence) : undefined;
  const cue = focus?.card
    ? hedgeSpan(state.review.message, board.cards.filter((view) => view.card.id === focus.card).map((view) => view.card))
    : pickedSentence
      ? hedgeSpan(state.review.message, pickedSentence.cards.map((view) => view.card), pickedSentence.sentence)
      : null;

  useEffect(() => {
    if (focus?.card && !narrow) document.querySelector(".message mark")?.scrollIntoView({ block: "nearest" });
  }, [focus, narrow]);

  const showCard = (id: string) => {
    setFocus({ card: id });
    requestAnimationFrame(() => {
      const tile = document.getElementById(`tile-${id}`);
      tile?.scrollIntoView({ block: "center" });
      tile?.focus({ preventScroll: true });
    });
  };

  const save = (): Board => {
    if (!draft) return state;
    const action: Action = { type: "edit", id: draft.id, text: draft.text, question: draft.question };
    const next = boardReducer(state, action) as Board;
    dispatch(action);
    setDraft(null);
    return next;
  };

  const saveAndCheck = () => {
    if (!draft) return;
    const { id } = draft;
    const view = viewBoard(save()).cards.find((entry) => entry.card.id === id);
    setSpoken(view?.finding ? `${view.finding.level === "review" ? "Needs review" : "Check this"}. ${view.finding.reason}` : "Card saved.");
    if (!view?.finding) setSaved((count) => count + 1);
    if (view?.finding && narrow) setChecking(id);
    else requestAnimationFrame(() => document.getElementById(`tile-${id}`)?.focus({ preventScroll: true }));
  };

  const copy = async (kind: CopyKind) => {
    // An edit still being typed is checked first, so it can never slip into the copy unmarked.
    const current = viewBoard(save());
    const blocks = copyBlocks(kind, current);
    const option = copyOptions(current).find((entry) => entry.kind === kind);
    const ok = await writeClipboard(blocksToText(blocks));
    if (kind === "questions" || kind === "everything") dispatch({ type: "questionsCopied" });
    setSheet(null);
    setResult({ kind, ok, blocks, title: option?.title ?? "", about: option?.done ?? "" });
  };

  const openCopy = () => {
    save();
    setSheet("copy");
  };

  const openReplies = () => {
    save();
    // What was pasted stays until it is applied. The board may have changed since, so nothing stays approved.
    setReplyOverrides({});
    setSheet("replies");
  };

  const replyPlan = useMemo(() => (sheet === "replies" ? matchReplies(replyText, board) : { matches: [], unmatched: [] }), [sheet, replyText, board]);

  const effectiveReplies = useMemo(() => {
    return replyPlan.matches.map((match, index) => {
      const override = replyOverrides[index];
      const target = board.columns.ask.find((view) => view.card.id === (override?.cardId ?? match.cardId));
      const read = target && override?.cardId ? interpretReply(match.segment.text, target, board.voice) : match;
      const open = override?.keepOpen || read.column === "ask";
      return {
        ...match, cardId: target?.card.id ?? match.cardId, approved: Boolean(override?.approved),
        /** The only column the client's words support. Keeping the question open is always allowed. */
        supports: read.column,
        column: open ? ("ask" as const) : read.column,
        title: open ? (target?.title ?? read.title) : read.title,
        note: read.note,
      };
    });
  }, [replyPlan.matches, replyOverrides, board]);

  const approvedReplies = effectiveReplies.filter((item) => item.approved);
  const taken = (item: (typeof effectiveReplies)[number]) => !item.approved && approvedReplies.some((other) => other.cardId === item.cardId);
  /** Two answers to one question. Only the user can say which one counts. */
  const twice = (item: (typeof effectiveReplies)[number]) => effectiveReplies.filter((other) => other.cardId === item.cardId).length > 1;
  /** Answers that only match by their place in the reply wait for a closer look. */
  const clearReplies = effectiveReplies.filter((item) => item.column !== "ask" && item.matchedBy !== "order" && !item.approved && !twice(item));
  const replyHint = (item: (typeof effectiveReplies)[number]) => {
    if (taken(item)) return "You’ve already approved an answer to this question.";
    if (item.column === "ask") return item.note ?? "The question stays open.";
    if (twice(item) && !item.approved) return "There’s more than one answer to this question. Approve the one that counts.";
    return item.matchedBy === "order" ? "Check that this is the right question." : "";
  };
  const setReply = (index: number, change: { cardId?: string; keepOpen?: boolean; approved?: boolean }) => setReplyOverrides((prev) => ({ ...prev, [index]: { ...prev[index], ...change } }));

  const applyReplies = () => {
    if (!approvedReplies.length) return;
    dispatch({
      type: "applyReplies",
      updates: approvedReplies.map((item) => ({ cardId: item.cardId, quote: item.segment.text, column: item.column })),
    });
    setSheet(null);
    setReplyText("");
    setReplyOverrides({});
  };

  const pick = (view: SentenceView) => {
    setFocus({ sentence: view.sentence.id });
    setSheet(null);
    const first = view.cards[0];
    if (first) requestAnimationFrame(() => document.getElementById(`tile-${first.card.id}`)?.scrollIntoView({ block: narrow ? "center" : "nearest" }));
  };

  const groups: { key: Column; name: string; about: string; empty: string }[] = [
    { key: "confirmed", name: "Confirmed", about: `${voice.subject} asked for it.`, empty: "Nothing is settled yet. Start with the questions." },
    { key: "provides", name: voice.provides, about: "Assets supplied by the client.", empty: `${voice.subject} hasn’t offered to supply anything.` },
    { key: "ask", name: voice.ask, about: "Settle these before you quote.", empty: "No open questions. Review the confirmed items before quoting." },
    { key: "excluded", name: "Not included", about: `${voice.subject} ruled it out.`, empty: "Nothing has been ruled out." },
  ];

  const columns = order.map((key) => groups.find((group) => group.key === key)!);

  const editingView = draft && board.cards.find((view) => view.card.id === draft.id);
  const checkingView = checking ? board.cards.find((view) => view.card.id === checking && view.finding) : null;
  const options = copyOptions(board);
  const flagged = board.cards.filter((view) => view.finding).length;
  const ideas = board.cards.filter((view) => view.label === "proposed").length;
  const messageTitle = `${voice.possessiveStart} message`;
  const list = <MessageList board={board} message={state.review.message} marks={marks} cue={cue} dispatch={dispatch} onPick={pick} picked={focus?.sentence ?? null} active={active?.start} preview={setPreview} pin={pin} />;
  const { notice } = state;

  return (
    <div className="app app-board">
      {dropping && <BriefPrinter stage={stage} board={board} message={state.review.message} finish={finish} />}
      <header className="topbar">
        <span className="logo" aria-hidden="true">B</span>
        <span className="brand">BriefReady</span>
        <span className="divider" />
        {renaming === null ? (
          <div className="project">
            <h1 ref={heading} tabIndex={-1}><button type="button" onClick={() => setRenaming(state.client ?? "")} title="Change the client’s name">{voice.project}</button></h1>
            <p className="project-sub">{draft ? `${plural(board.cards.length, "card")}. Editing 1.` : summary(board, narrow)}</p>
          </div>
        ) : (
          <form
            className="rename"
            onSubmit={(event) => {
              event.preventDefault();
              dispatch({ type: "rename", name: renaming });
              setRenaming(null);
            }}
          >
            <label htmlFor="client-name">Client’s name</label>
            <input id="client-name" autoFocus maxLength={40} value={renaming} onChange={(event) => setRenaming(event.target.value)} onKeyDown={(event) => event.key === "Escape" && setRenaming(null)} />
            <button type="submit" className="button soft small">Save</button>
          </form>
        )}
        <div className="actions">
          {!narrow && (
            <button type="button" className="button ghost source-toggle" aria-controls="source"
              aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? "Show original message" : "Hide original message"}
              title={collapsed ? "Show original message" : "Hide original message"}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="2" y="3" width="16" height="14" rx="2" /><path d="M8 3v14" />
              </svg>
            </button>
          )}
          <button type="button" className="button ghost small" onClick={onNew}>New brief</button>
          <button type="button" className="button soft wide-only" onClick={() => copy("questions")} disabled={!board.questions.length}>Copy questions</button>
          <button type="button" className="button soft wide-only" onClick={openReplies} disabled={!board.columns.ask.length}>Paste replies</button>
          <button type="button" ref={copyButton} className="button primary wide-only" onClick={openCopy} aria-haspopup="dialog">
            Copy
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
          </button>
        </div>
      </header>

      <div className={`message-row narrow-only${board.waiting ? " message-row-waiting" : ""}`}>
        <p>{board.waiting ? `${plural(board.waiting, "sentence")} ${board.waiting === 1 ? "isn’t" : "aren’t"} used yet.` : "Every sentence is sorted."}</p>
        <button type="button" className={`button small ${board.waiting ? "soft" : "ghost"}`} onClick={() => setSheet("message")}>{board.waiting ? "Review" : "View"}</button>
      </div>
      <nav className="jump narrow-only" aria-label="Jump to a group">
        {columns.map((column) => (
          <a key={column.key} href={`#column-${column.key}`} aria-current={current === column.key ? "true" : undefined} onClick={() => setCurrent(column.key)}><i className={`dot dot-${column.key}`} />{column.name}<span className="count-pill">{board.columns[column.key].length}</span></a>
        ))}
      </nav>

      <div className="workspace">
        {active && <MessageThreads source={active} board={board} />}
        {!narrow && (
          <aside id="source" className="message" inert={collapsed} aria-label={messageTitle}>
            <h2>{messageTitle}</h2>
            <p className="hint">Hover over underlined words to trace them. Click to keep the connection.</p>
            {list}
          </aside>
        )}
        <main ref={main} className={`board${dropping ? " board-dropping" : ""}`}
          onPointerOver={event => {
            if (!canTrace || event.pointerType === "touch" || !(event.target instanceof Element)) return;
            const quote = event.target.closest(".quote-link");
            if (!quote || (event.relatedTarget instanceof Node && quote.contains(event.relatedTarget))) return;
            const tile = quote.closest(".card");
            const view = board.cards.find(item => tile?.id === "tile-" + item.card.id);
            if (view) setPreview(fromCard(view) ?? null);
          }}
          onPointerOut={event => {
            if (!(event.target instanceof Element)) return;
            const quote = event.target.closest(".quote-link");
            if (quote && !(event.relatedTarget instanceof Node && quote.contains(event.relatedTarget))) setPreview(null);
          }}
        >
          <p className="visually-hidden" role="status">{spoken}</p>
          {state.signedOff && board.changedSinceSignOff.length > 0 && (
            <div className="notice notice-plain" role="status">
              <p>{plural(board.changedSinceSignOff.length, "change")} since v{state.signedOff.version} sign-off — needs a fresh client decision.</p>
              <button type="button" className="button soft small" onClick={() => dispatch({ type: "lockVersion" })}>Lock v{(state.versions?.length ?? 0) + 1}</button>
            </div>
          )}
          <div role="status">
            {notice && (
              <div className={`notice notice-${notice.tone}`}>
                <Tick />
                <p>{notice.text}</p>
                <div className="row">
                  {notice.cardId && narrow && <button type="button" className="button soft small" onClick={() => showCard(notice.cardId!)}>Show the card</button>}
                  {notice.offerQuestions && <button type="button" className="button soft small" onClick={() => copy("questions")}>Copy questions</button>}
                  {notice.undo && <button type="button" className="button soft small" onClick={() => dispatch({ type: "undoLast" })}>Undo</button>}
                  <button type="button" className="button ghost small" onClick={() => dispatch({ type: "dismiss" })}>Dismiss</button>
                </div>
              </div>
            )}
          </div>
          {narrow && board.context.length > 0 && (
            <section className="context-card" aria-label="Project context">
              <p className="context-title">Project context</p>
              {board.context.map((entry) => (
                <div key={entry.clauseId}>
                  <p className="context-line">{entry.line}</p>
                  {entry.line !== entry.quote && <p className="quote">“{entry.quote}”</p>}
                </div>
              ))}
              <p className="went">Background only. Not a task, not on the checklist.</p>
            </section>
          )}
          <div className="columns">
            {columns.map((column) => (
              <section
                key={column.key}
                id={`column-${column.key}`}
                className={`column column-${column.key}${dragging && over === column.key ? " column-over" : ""}`}
                aria-labelledby={`title-${column.key}`}
                onDragOver={(event) => {
                  if (!dragging) return;
                  event.preventDefault();
                  setOver(column.key);
                }}
                onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(null)}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragging) dispatch({ type: "move", id: dragging, to: column.key });
                  setDragging(null);
                  setOver(null);
                }}
              >
                <h2 id={`title-${column.key}`}><i className={`dot dot-${column.key}`} />{column.name}<span className="count-pill">{board.columns[column.key].length}</span></h2>
                <p className="hint">{column.about}</p>
                {board.columns[column.key].length ? (
                  <ul className="cards">
                    {board.columns[column.key].map((view) => (
                      <CardTile
                        key={view.card.id}
                        view={view}
                        board={board}
                        state={state}
                        dispatch={dispatch}
                        draft={narrow ? null : draft}
                        setDraft={setDraft}
                        onSave={saveAndCheck}
                        onEdit={(entry) => {
                          if (draft) save();
                          setCollapsed(false);
                          setFocus({ card: entry.card.id });
                          setDraft({ id: entry.card.id, text: entry.title, question: entry.question ?? "" });
                        }}
                        onShowQuote={(entry) => {
                          setCollapsed(false);
                          setFocus({ card: entry.card.id, source: fromCard(entry) });
                          if (narrow) setSheet("message");
                        }}
                        onCopyLine={writeClipboard}
                        onSeeOptions={(entry) => {
                          const topic = choiceTopicFor(entry.card);
                          if (!topic) return;
                          setChoiceView({ topic, cardId: entry.card.id });
                          setSheet("choices");
                        }}
                        changedSinceSignOff={state.signedOff && board.changedSinceSignOff.includes(view.card.id) ? state.signedOff.version : null}
                        lit={lit(view)}
                        traced={active?.ids.includes(view.card.id)}
                        setDragging={setDragging}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="empty">{column.empty}</p>
                )}
              </section>
            ))}
          </div>
        </main>
      </div>

      {saved > 0 && <div key={saved} className="save-toast" aria-hidden="true">
        <Tick /> Card saved
      </div>}
      <div className="copybar narrow-only">
        <button type="button" className="button soft" onClick={() => copy("questions")} disabled={!board.questions.length}>Copy questions</button>
        <button type="button" className="button soft" onClick={openReplies} disabled={!board.columns.ask.length}>Paste replies</button>
        <button type="button" className="button primary" onClick={openCopy} aria-haspopup="dialog">Copy</button>
      </div>

      {narrow && sheet === "message" && (
        <Sheet title={messageTitle} onClose={() => setSheet(null)} action={<button type="button" className="button ghost small" onClick={() => setSheet(null)}>Close</button>}>{list}</Sheet>
      )}
      {narrow && draft && editingView && (
        <Sheet title="Edit card" onClose={() => setDraft(null)}>
          <Tag view={editingView} />
          <EditFields view={editingView} board={board} draft={draft} setDraft={setDraft} onSave={saveAndCheck} onCancel={() => setDraft(null)} />
        </Sheet>
      )}
      {checkingView && (
        <Sheet title="Check this edit" onClose={() => setChecking(null)}>
          <div className={`card card-${checkingView.label}`}>
            <Tag view={checkingView} />
            <h3>{checkingView.title}</h3>
            <p className="quote">{checkingView.quotes.length ? `${voice.wrote} ${checkingView.quotes.map((quote) => `“${quote}”`).join(" and ")}` : voice.notMentioned}</p>
            <p className="warning">{checkingView.finding?.reason}</p>
          </div>
          <WaysOut view={checkingView} board={board} dispatch={dispatch} onDone={() => { setChecking(null); window.scrollTo({ top: 0 }); }} />
        </Sheet>
      )}
      {sheet === "replies" && (
        <Sheet title={`Paste ${voice.possessive} replies`} onClose={() => setSheet(null)}>
          <p className="hint">Paste all of {voice.possessive} answers at once — numbered or unnumbered. We’ll match each one to its question.</p>
          <div className="reply-form">
            <label htmlFor="client-replies">Client’s replies</label>
            <textarea
              id="client-replies"
              autoFocus
              rows={5}
              maxLength={MESSAGE_LIMIT}
              placeholder={"1. Yes, take £20 deposits on the site.\n2. Live by 15 March 2027.\n3. Around £2,000."}
              value={replyText}
              onChange={(event) => {
                setReplyText(event.target.value);
                setReplyOverrides({});
              }}
            />
            {replyText.length >= MESSAGE_LIMIT && <p className="hint">This box holds {MESSAGE_LIMIT.toLocaleString("en-IN")} characters, so the end may be cut off. Apply these answers, then paste the rest.</p>}
          </div>
          {replyText.trim() && (
            <div className="reply-preview">
              {effectiveReplies.length > 0 ? (
                <ul className="reply-list">
                  {effectiveReplies.map((item, index) => (
                    <li key={`${item.cardId}-${index}`} className={`reply-item${item.approved ? " reply-approved" : ""}`}>
                      <div className="reply-head">
                        <span className="tag tag-asking">
                          {item.matchedBy === "number" ? `Answer ${item.segment.number} · Matched by number` : item.matchedBy === "topic" ? "Matched by topic" : "Matched by order"}
                        </span>
                        <select
                          aria-label={`Target column for reply ${index + 1}`}
                          value={item.column}
                          onChange={(event) => setReply(index, { keepOpen: event.target.value === "ask" })}
                        >
                          <option value="confirmed" disabled={item.supports !== "confirmed"}>→ Confirmed</option>
                          <option value="provides" disabled={item.supports !== "provides"}>→ {voice.provides}</option>
                          <option value="ask">→ Keep in Ask</option>
                          <option value="excluded" disabled={item.supports !== "excluded"}>→ Not included</option>
                        </select>
                      </div>
                      <select
                        className="reply-question-select"
                        aria-label={`Matched question for reply ${index + 1}`}
                        value={item.cardId}
                        onChange={(event) => setReply(index, { cardId: event.target.value, keepOpen: false, approved: false })}
                      >
                        {board.columns.ask.map((q) => (
                          <option key={q.card.id} value={q.card.id}>
                            {q.number ? `${q.number}. ` : ""}{q.question ?? q.title}
                          </option>
                        ))}
                      </select>
                      <p className="quote">{voice.wrote} “{item.segment.text}”</p>
                      <p className="reply-result">Card: <strong>{item.title}</strong></p>
                      <div className="row">
                        <button
                          type="button"
                          className={`button small ${item.approved ? "primary" : "outline"}`}
                          aria-pressed={item.approved}
                          disabled={taken(item)}
                          onClick={() => setReply(index, { approved: !item.approved })}
                        >
                          {item.column === "ask" ? (item.approved ? "Note added" : "Add as a note") : item.approved ? "Approved" : "Approve"}
                        </button>
                        <span className="hint">{replyHint(item)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="menu-note">Couldn’t match any lines to your open questions yet. Try numbering them (1., 2., …) or mentioning the topic.</p>
              )}
              {replyPlan.unmatched.length > 0 && effectiveReplies.length > 0 && (
                <p className="hint">Left unmatched: {replyPlan.unmatched.map((line) => `“${line}”`).join(", ")}. To match one, put the number of an open question in front.</p>
              )}
            </div>
          )}
          <div className="row row-end">
            {clearReplies.length > 0 && (
              <button
                type="button"
                className="button soft"
                onClick={() => effectiveReplies.forEach((item, index) => clearReplies.includes(item) && setReply(index, { approved: true }))}
              >
                Approve clear answers
              </button>
            )}
            <button type="button" className="button ghost" onClick={() => setSheet(null)}>Cancel</button>
            <button type="button" className="button primary" disabled={!approvedReplies.length} onClick={applyReplies}>
              Apply {approvedReplies.length ? `${approvedReplies.length} ` : ""}to board
            </button>
          </div>
        </Sheet>
      )}
      {sheet === "choices" && choiceView && (() => {
        const guide = CHOICE_GUIDES[choiceView.topic];
        const pickedOpt: ChoiceOption | undefined = guide.options.find((opt) => opt.id === choiceView.picked);
        return (
          <Sheet title={guide.heading} onClose={() => { setSheet(null); setChoiceView(null); }}>
            <p className="hint">{guide.intro}</p>
            <div className="choice-grid">
              {guide.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`choice-card${choiceView.picked === opt.id ? " choice-picked" : ""}`}
                  aria-pressed={choiceView.picked === opt.id}
                  onClick={() => setChoiceView({ ...choiceView, picked: opt.id })}
                >
                  <div className="reply-head">
                    <strong>{opt.label}</strong>
                    <span className="count-pill">{opt.effort}</span>
                  </div>
                  <p>{opt.summary}</p>
                  <p className="hint"><strong>Client provides:</strong> {opt.clientProvides}</p>
                </button>
              ))}
            </div>
            <div className="row row-end">
              <button type="button" className="button ghost" onClick={() => { setSheet(null); setChoiceView(null); }}>Leave open</button>
              <button
                type="button"
                className="button primary"
                disabled={!pickedOpt || !choiceView.cardId}
                onClick={() => {
                  if (!pickedOpt || !choiceView.cardId) return;
                  dispatch({ type: "edit", id: choiceView.cardId, text: pickedOpt.proposedTitle });
                  dispatch({ type: "keepIdea", id: choiceView.cardId });
                  setSheet(null);
                  setChoiceView(null);
                }}
              >
                Propose as our idea
              </button>
            </div>
          </Sheet>
        );
      })()}
      {sheet === "copy" && (
        <Sheet title={narrow ? "Copy" : `Copy for your quote or for ${voice.inline}`} kind="menu" onClose={() => setSheet(null)}>
          <div className="options">
            {options.map((option) => (
              <button key={option.kind} type="button" className="option" disabled={option.empty} onClick={() => copy(option.kind)}>
                <strong>{option.title}</strong>
                <span>{option.about}</span>
              </button>
            ))}
          </div>
          {flagged > 0 && <p className="menu-note menu-note-review">{plural(flagged, "card")} {flagged === 1 ? "needs review. It copies" : "need review. They copy"} with a warning label, never as confirmed.</p>}
          {ideas > 0 && <p className="menu-note menu-note-idea">{plural(ideas, "card")} {ideas === 1 ? "is your idea. It copies" : "are your ideas. They copy"} as [Proposed by us], never as {voice.possessive} request.</p>}
          {board.waiting > 0 && <p className="menu-note">{plural(board.waiting, "sentence")} of {voice.possessive} message {board.waiting === 1 ? "isn’t used yet, so it" : "aren’t used yet, so they"} won’t be in the copy.</p>}
          <div className="row export-row">
            <button
              type="button"
              className="button outline small"
              onClick={() => {
                const md = boardToMarkdown(board);
                const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                const slug = (voice.project || "briefready").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                a.href = url;
                a.download = `${slug || "brief"}.md`;
                a.click();
                URL.revokeObjectURL(url);
                setSheet(null);
              }}
            >
              Download .md
            </button>
            <button
              type="button"
              className="button outline small"
              onClick={() => {
                dispatch({ type: "lockVersion" });
                setSheet(null);
              }}
            >
              {state.signedOff ? `Lock v${(state.versions?.length ?? 0) + 1}` : "Lock v1 sign-off"}
            </button>
            <button
              type="button"
              className="button outline small"
              onClick={() => {
                setSheet(null);
                requestAnimationFrame(() => window.print());
              }}
            >
              Print / PDF
            </button>
          </div>
          <button type="button" className="button ghost narrow-only" onClick={() => setSheet(null)}>Cancel</button>
        </Sheet>
      )}
      {result && (
        <Sheet
          title={result.ok ? `${result.title} copied` : `Copy ${result.title.toLowerCase()} yourself`}
          copied={result.ok}
          onClose={() => {
            setResult(null);
            copyButton.current?.focus();
          }}
        >
          <p className="hint">{result.ok ? result.about : "Your browser blocked copying. The text is selected below, so press Ctrl+C, or Cmd+C on a Mac."}</p>
          {result.ok ? (
            <div className="preview" tabIndex={0} role="region" aria-label="What you copied">
              {result.blocks.map((block, index) => (
                <div key={index}>
                  {block.heading && <h3>{block.heading}</h3>}
                  {block.lines.map((line, at) => <p key={at}>{line}</p>)}
                </div>
              ))}
            </div>
          ) : (
            <textarea className="preview" readOnly rows={12} aria-label="Text to copy" value={blocksToText(result.blocks)} ref={(field) => { field?.focus(); field?.select(); }} />
          )}
          <div className="row row-end">
            <button type="button" className="button primary" onClick={() => { setResult(null); copyButton.current?.focus(); }}>Done</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
