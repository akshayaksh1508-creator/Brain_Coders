"use client";

import { useReducer, useState } from "react";
import { boardReducer } from "@/lib/board";
import type { ProjectType } from "@/lib/templates";
import { BoardScreen } from "./BoardScreen";
import { KeynoteIntro } from "./KeynoteIntro";
import { PasteScreen } from "./PasteScreen";

export function App() {
  const [message, setMessage] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("website");
  const [state, dispatch] = useReducer(boardReducer, null);
  const [screen, setScreen] = useState<"paste" | "board">("paste");
  const [arriving, setArriving] = useState(false);
  const [introState, setIntroState] = useState<"pending" | "revealed">("pending");

  const clearHash = () => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  if (screen === "board" && state) {
    return (
      <BoardScreen
        state={state}
        dispatch={dispatch}
        arriving={arriving}
        onNew={() => {
          clearHash();
          setScreen("paste");
        }}
      />
    );
  }

  return (
    <div className={`app intro-${introState}`}>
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
        onSort={() => {
          clearHash();
          const fresh = !state || state.review.message !== message || (state.projectType ?? "website") !== projectType;
          if (fresh) dispatch({ type: "sort", message, projectType });
          setArriving(fresh);
          setScreen("board");
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
