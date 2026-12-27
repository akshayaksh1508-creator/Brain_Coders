"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { askAi, type AiState } from "@/lib/ai";
import { projects, saveProject } from "@/lib/agreement";
import { Sheet } from "./Sheet";
import { boardReducer, type Board } from "@/lib/board";
import type { ProjectType } from "@/lib/templates";
import { BoardScreen } from "./BoardScreen";
import { KeynoteIntro } from "./KeynoteIntro";
import { PasteScreen } from "./PasteScreen";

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

  /** The board is already on screen. AI only adds advice when it answers. */
  const readWithAi = async (source = message, project = projectType) => {
    asking.current?.abort();
    if (!aiReady || !useAi) return setAi({ state: "off" });
    const current = (asking.current = new AbortController());
    setAi({ state: "reading" });
    const points = await askAi(source, project, current.signal);
    if (current.signal.aborted) return;
    if (points && !Array.isArray(points)) return setAi({ state: "limited", retryAt: points.retryAt });
    if (points) dispatch({ type: "aiNoticed", points });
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
  const clearHash = () => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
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
    <div className={`app intro-${introState}`}>
      <KeynoteIntro onRevealStart={() => setIntroState("revealed")} />
      {library&&<Sheet title="Saved projects" onClose={()=>setLibrary(false)} action={<button className="button ghost small" onClick={()=>setLibrary(false)}>Done</button>}>
        <div className="br-review">
          <p>These briefs and their version histories are stored on this browser only. Anyone with access to this browser can read them.</p>
          {saved.map(b=><article key={b.projectId}>
            <strong>{b.client||b.review.message.slice(0,55)}</strong>
            <p>{b.projectType} · {b.versions?.length??0} locked versions</p>
            <button className="button primary small" onClick={()=>{
              setLibrary(false);setArriving(false);setAi({state:"off"});setUseAi(false);
              setMessage(b.review.message);setProjectType(b.projectType??"website");
              dispatch({type:"openProject",board:b});setScreen("board");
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
            <button type="button" className="button soft" onClick={() => { setArriving(false); setScreen("board"); }}>Back to your board</button>
          </span>
        )}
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
          setScreen("board");
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
