"use client";

import { useReducer, useState } from "react";
import { boardReducer } from "@/lib/board";
import { BoardScreen } from "./BoardScreen";
import { PasteScreen } from "./PasteScreen";

export function App() {
  const [message, setMessage] = useState("");
  const [state, dispatch] = useReducer(boardReducer, null);
  const [screen, setScreen] = useState<"paste" | "board">("paste");

  if (screen === "board" && state) return <BoardScreen state={state} dispatch={dispatch} onNew={() => setScreen("paste")} />;

  return (
    <div className="app">
      <header className="topbar">
        <span className="logo" aria-hidden="true">B</span>
        <span className="brand">BriefReady</span>
        <span className="divider" />
        <span className="project"><span className="project-sub">New brief</span></span>
        {state && (
          <span className="actions always">
            <button type="button" className="button soft" onClick={() => setScreen("board")}>Back to your board</button>
          </span>
        )}
      </header>
      <PasteScreen
        message={message}
        onChange={setMessage}
        onSort={() => {
          if (!state || state.review.message !== message) dispatch({ type: "sort", message });
          setScreen("board");
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
