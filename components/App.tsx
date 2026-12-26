"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { askAi, type AiState } from "@/lib/ai";
import { boardReducer } from "@/lib/board";
import type { ProjectType } from "@/lib/templates";
import { BoardScreen } from "./BoardScreen";
import { KeynoteIntro } from "./KeynoteIntro";
import { PasteScreen } from "./PasteScreen";
import { StudioBackdrop } from "./StudioBackdrop";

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
  const readWithAi = async () => {
    asking.current?.abort();
    if (!aiReady || !useAi) return setAi({ state: "off" });
    const current = (asking.current = new AbortController());
    setAi({ state: "reading" });
    const points = await askAi(message, projectType, current.signal);
    if (current.signal.aborted) return;
    if (points) dispatch({ type: "aiNoticed", points });
    setAi(points ? { state: "done", points } : { state: "failed" });
  };

  const clearHash = () => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  if (screen === "board" && state) {
    return (
      <BoardScreen
        state={state}
        dispatch={dispatch}
        arriving={arriving}
        ai={ai}
        onNew={() => {
          clearHash();
          setScreen("paste");
        }}
      />
    );
  }

  return (
    <div className={`app app-paste intro-${introState}`}>
      <StudioBackdrop />
      <KeynoteIntro onRevealStart={() => setIntroState("revealed")} />
      <header className="topbar">
        <span className="logo" aria-hidden="true">B</span>
        <span className="brand">BriefReady</span>
        <span className="divider" />
        <span className="project"><span className="project-sub">New brief</span></span>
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
