"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type Dispatch } from "react";
import { boardReducer, viewBoard, type Action, type Board, type BoardView, type CardView, type SentenceView } from "@/lib/board";
import { blocksToText, copyBlocks, copyOptions, plural, type CopyBlock, type CopyKind } from "@/lib/copy";
import { interpretReply, matchReplies } from "@/lib/replies";
import { hedgeSpan } from "@/lib/trace";
import type { Column, Reading, Span } from "@/lib/types";
import { CardTile, EditFields, Tag, WaysOut, type Draft } from "./CardTile";
import { MessageList } from "./MessagePanel";
import { Sheet, Tick } from "./Sheet";
import { useBoardDrop } from "./useBoardDrop";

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
  const [sheet, setSheet] = useState<"copy" | "message" | "replies" | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyOverrides, setReplyOverrides] = useState<Record<number, { cardId?: string; column?: Column }>>({});
  const [result, setResult] = useState<{ kind: CopyKind; ok: boolean; blocks: CopyBlock[]; title: string; about: string } | null>(null);
  const [focus, setFocus] = useState<{ card?: string; sentence?: string } | null>(null);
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
  const written = [...board.cards].sort((a, b) => (a.card.evidence[0]?.start ?? Infinity) - (b.card.evidence[0]?.start ?? Infinity));
  const { board: main, dropping } = useBoardDrop(arriving, narrow, written.map((view) => view.card.id));

  const lit = (view: CardView) => focus?.card === view.card.id || Boolean(focus?.sentence && board.sentences.find((entry) => entry.sentence.id === focus.sentence)?.cards.includes(view));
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
    setSheet(null);
    setResult({ kind, ok, blocks, title: option?.title ?? "", about: option?.done ?? "" });
  };

  const openCopy = () => {
    save();
    setSheet("copy");
  };

  const openReplies = () => {
    save();
    setReplyText("");
    setReplyOverrides({});
    setSheet("replies");
  };

  const replyPlan = useMemo(() => (sheet === "replies" ? matchReplies(replyText, board) : { matches: [], unmatched: [] }), [sheet, replyText, board]);

  const effectiveReplies = useMemo(() => {
    return replyPlan.matches.map((match, index) => {
      const override = replyOverrides[index];
      const targetView = override?.cardId ? board.columns.ask.find((v) => v.card.id === override.cardId) : board.columns.ask.find((v) => v.card.id === match.cardId);
      const base = override?.cardId && targetView ? { ...match, cardId: targetView.card.id, questionNumber: targetView.number, questionText: targetView.question ?? targetView.title, ...interpretReply(match.segment.text, targetView) } : match;
      const column = override?.column ?? base.column;
      const reading: Reading = column === "excluded" ? "exclusion" : column === "ask" ? "unclear" : "confirmed";
      return { ...base, column, reading };
    });
  }, [replyPlan.matches, replyOverrides, board.columns.ask]);

  const applyReplies = () => {
    if (!effectiveReplies.length) return;
    dispatch({
      type: "applyReplies",
      updates: effectiveReplies.map((item) => ({
        cardId: item.cardId,
        title: item.title,
        quote: item.segment.text,
        column: item.column,
        reading: item.reading,
        note: item.column === "ask" ? item.note : undefined,
      })),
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
  const list = <MessageList board={board} message={state.review.message} marks={marks} cue={cue} dispatch={dispatch} onPick={pick} picked={focus?.sentence ?? null} />;
  const { notice } = state;

  return (
    <div className="app app-board">
      <header className="topbar">
        <span className="logo" aria-hidden="true">B</span>
        <span className="brand">BriefReady</span>
        <span className="divider" />
        {renaming === null ? (
          <div className="project">
            <h1><button type="button" onClick={() => setRenaming(state.client ?? "")} title="Change the client’s name">{voice.project}</button></h1>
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
        {!narrow && (
          <aside id="source" className="message" inert={collapsed} aria-label={messageTitle}>
            <h2>{messageTitle}</h2>
            <p className="hint">Exactly as sent. Each underline matches its column.</p>
            {list}
          </aside>
        )}
        <main ref={main} className={`board${dropping ? " board-dropping" : ""}`}>
          <p className="visually-hidden" role="status">{spoken}</p>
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
            {dropping && !narrow && Array.from({ length: 5 }, (_, index) => <span key={index} className="slab" aria-hidden="true" />)}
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
                          setFocus({ card: entry.card.id });
                          if (narrow) setSheet("message");
                        }}
                        onCopyLine={writeClipboard}
                        lit={lit(view)}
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
              maxLength={4000}
              placeholder={"1. Yes, take £20 deposits on the site.\n2. Live by 15 March 2027.\n3. Around £2,000."}
              value={replyText}
              onChange={(event) => {
                setReplyText(event.target.value);
                setReplyOverrides({});
              }}
            />
          </div>
          {replyText.trim() && (
            <div className="reply-preview">
              {effectiveReplies.length > 0 ? (
                <ul className="reply-list">
                  {effectiveReplies.map((item, index) => (
                    <li key={`${item.cardId}-${index}`} className="reply-item">
                      <div className="reply-head">
                        <span className="tag tag-asking">
                          {item.questionNumber ? `Q${item.questionNumber}` : "Question"} · {item.matchedBy === "number" ? "Matched by number" : item.matchedBy === "topic" ? "Matched by topic" : "Matched by order"}
                        </span>
                        <select
                          aria-label={`Target column for reply ${index + 1}`}
                          value={item.column}
                          onChange={(event) => setReplyOverrides((prev) => ({ ...prev, [index]: { ...prev[index], column: event.target.value as Column } }))}
                        >
                          <option value="confirmed">→ Confirmed</option>
                          <option value="provides">→ {voice.provides}</option>
                          <option value="ask">→ Keep in Ask</option>
                          <option value="excluded">→ Not included</option>
                        </select>
                      </div>
                      <select
                        className="reply-question-select"
                        aria-label={`Matched question for reply ${index + 1}`}
                        value={item.cardId}
                        onChange={(event) => setReplyOverrides((prev) => ({ ...prev, [index]: { ...prev[index], cardId: event.target.value } }))}
                      >
                        {board.columns.ask.map((q) => (
                          <option key={q.card.id} value={q.card.id}>
                            {q.number ? `${q.number}. ` : ""}{q.question ?? q.title}
                          </option>
                        ))}
                      </select>
                      <p className="quote">{voice.wrote} “{item.segment.text}”</p>
                      <p className="reply-result">Card: <strong>{item.title}</strong></p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="menu-note">Couldn’t match any lines to your open questions yet. Try numbering them (1., 2., …) or mentioning the topic.</p>
              )}
              {replyPlan.unmatched.length > 0 && effectiveReplies.length > 0 && (
                <p className="hint">Left unmatched: {replyPlan.unmatched.map((line) => `“${line}”`).join(", ")}</p>
              )}
            </div>
          )}
          <div className="row row-end">
            <button type="button" className="button ghost" onClick={() => setSheet(null)}>Cancel</button>
            <button type="button" className="button primary" disabled={!effectiveReplies.length} onClick={applyReplies}>Apply to board</button>
          </div>
        </Sheet>
      )}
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
