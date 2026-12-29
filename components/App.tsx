"use client";

import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { askAi, type AiPoint, type AiState } from "@/lib/ai";
import { projects, saveProject } from "@/lib/agreement";
import { Sheet } from "./Sheet";
import { boardReducer, type Board } from "@/lib/board";
import { keepTab, readTab } from "@/lib/tab";
import type { ProjectType } from "@/lib/templates";
import { BoardScreen } from "./BoardScreen";
import { KeynoteIntro } from "./KeynoteIntro";
import { PasteScreen } from "./PasteScreen";
import { ThemeToggle } from "./ThemeToggle";

/** The first words of a message, cut between words. */
const opening = (message: string) => {
  const line = message.trim().replace(/\s+/g, " ");
  return line.length <= 60 ? line : `${line.slice(0, 60).replace(/\s+\S*$/, "")}…`;
};

export function App({ aiReady = false }: { aiReady?: boolean }) {
  const [message, setMessage] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("website");
  const [state, dispatch] = useReducer(boardReducer, null);
  const [screen, setScreen] = useState<"paste" | "board">("paste");
  const [arriving, setArriving] = useState(false);
  const [introState, setIntroState] = useState<"pending" | "revealed">("pending");

  const [useAi, setUseAi] = useState(false);
  const [ai, setAi] = useState<AiState>({ state: "off" });
  const asking = useRef<AbortController | null>(null);
  useEffect(() => () => asking.current?.abort(), []);
  /** Answers from this visit, so sorting the same message again costs nothing. */
  const answers = useRef(new Map<string, AiPoint[]>());

  const [restored, setRestored] = useState(false);
  useLayoutEffect(() => {
    setRestored(true);
    delete document.documentElement.dataset.opening;
    const work = readTab();
    const early = document.querySelector<HTMLTextAreaElement>(".paste textarea")?.value;
    // Something new was typed while the page loaded, so that wins over the last visit.
    if (!work || (early && early !== work.message)) return;
    setMessage(work.message);
    setProjectType(work.projectType);
    setUseAi(aiReady && work.useAi);
    setAi(aiReady ? work.ai : { state: "off" });
    if (work.board) {
      dispatch({ type: "openProject", board: work.board });
      setScreen(work.screen);
    }
  }, [aiReady]);
  useEffect(() => {
    if (restored) keepTab({ message, projectType, screen, board: state, useAi, ai });
  }, [restored, message, projectType, screen, state, useAi, ai]);

  /** The board is already on screen. AI only offers suggestions when it answers. */
  const readWithAi = async (source = message, project = projectType) => {
    asking.current?.abort();
    if (!aiReady || !useAi) return setAi({ state: "off" });
    const asked = `${project}\n${source}`;
    const known = answers.current.get(asked);
    if (known) return setAi({ state: "done", points: known });
    const current = (asking.current = new AbortController());
    setAi({ state: "reading" });
    const points = await askAi(source, project, current.signal);
    if (current.signal.aborted) return;
    if (points && !Array.isArray(points)) return setAi({ state: "limited", retryAt: points.retryAt });
    if (points) answers.current.set(asked, points);
    setAi(points ? { state: "done", points } : { state: "failed" });
  };

  const [saved,setSaved]=useState<Board[]>([]);
  const [library,setLibrary]=useState(false);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    try {
      if(state?.projectId)saveProject(state);
      setSaved(projects());
      setStorageError(false);
    } catch { setStorageError(true); }
  },[state]);
  /** The board gets its own place in the browser's history, so Back returns to the message and not to another site. */
  const showBoard = () => {
    if (!window.history.state?.briefBoard) window.history.pushState({ briefBoard: true }, "");
    setScreen("board");
  };
  useEffect(() => {
    const moved = () => {
      // A jump to a column on a phone also counts as a move, but it stays on the board.
      if (window.location.hash) return;
      setArriving(false);
      setScreen(window.history.state?.briefBoard && state ? "board" : "paste");
      window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [state]);
  const clearHash = () => {
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  };

  if (screen === "board" && state) {
    return (
      <BoardScreen
        storageError={storageError}
        state={state}
        dispatch={dispatch}
        arriving={arriving}
        ai={ai}
        onRetryAi={useAi ? () => void readWithAi(state.review.message, state.projectType ?? "website") : undefined}
        onNew={() => {
          clearHash();
          asking.current?.abort();
          if (ai.state === "reading") setAi({ state: "off" });
          setScreen("paste");
        }}
      />
    );
  }

  return (
    <div className={`app app-paste intro-${introState}`}>
      <KeynoteIntro onRevealStart={() => setIntroState("revealed")} />
      {library&&<Sheet title="Saved projects" onClose={()=>setLibrary(false)} action={<button className="button ghost small" onClick={()=>setLibrary(false)}>Done</button>}>
        <div className="br-review">
          <p>These briefs and their version histories are stored on this browser only. Anyone with access to this browser can read them.</p>
          {saved.map(b=><article key={b.projectId}>
            <strong>{b.client||opening(b.review.message)}</strong>
            <p>{b.projectType} · {b.versions?.length??0} locked {b.versions?.length===1?"version":"versions"}</p>
            <button className="button primary small" onClick={()=>{
              setLibrary(false);setArriving(false);setAi({state:"off"});setUseAi(false);
              setMessage(b.review.message);setProjectType(b.projectType??"website");
              dispatch({type:"openProject",board:b});showBoard();
            }}>Open project</button>
            <button className="button ghost small" onClick={()=>{
              if(!window.confirm("Remove this saved project and its local version history?"))return;
              try{
                localStorage.removeItem("br.project."+b.projectId);
                if(state?.projectId===b.projectId)dispatch({type:"closeProject"});
                setSaved(projects());if(saved.length===1)setLibrary(false);
              }catch{setStorageError(true);}
            }}>Remove</button>
          </article>)}
        </div>
      </Sheet>}
      <header className="topbar">
        <span className="logo" aria-hidden="true">B</span>
        <span className="brand">BriefReady</span>
        <span className="divider" />
        <span className="project"><span className="project-sub">New brief</span></span>
        {saved.length>0&&<button className="button ghost small br-library" onClick={()=>setLibrary(true)}>Saved ({saved.length})</button>}
        {state && (
          <span className="actions always">
            <button type="button" className="button soft" onClick={() => { setArriving(false); showBoard(); }}>Back to your board</button>
          </span>
        )}
        <ThemeToggle />
      </header>
      <PasteScreen
        message={message}
        onChange={setMessage}
        projectType={projectType}
        onProjectType={setProjectType}
        aiReady={aiReady}
        useAi={useAi}
        onUseAi={setUseAi}
        onSort={() => {
          clearHash();
          const fresh = !state || state.review.message !== message || (state.projectType ?? "website") !== projectType;
          if (fresh) dispatch({ type: "sort", message, projectType });
          if (fresh || (useAi && ai.state !== "done" && ai.state !== "reading")) void readWithAi();
          setArriving(fresh);
          showBoard();
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
