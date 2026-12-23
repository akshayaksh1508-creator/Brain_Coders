"use client";

import { useReducer, useState } from "react";
import { boardReducer } from "@/lib/board";
import { maskPII } from "@/lib/mask";
import { BoardScreen, type ReviewStatus } from "./BoardScreen";
import { PasteScreen } from "./PasteScreen";

export function App() {
  const [message, setMessage] = useState("");
  const [state, dispatch] = useReducer(boardReducer, null);
  const [screen, setScreen] = useState<"paste" | "board">("paste");
  const [arriving, setArriving] = useState(false);
  const [checkingAi, setCheckingAi] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus | null>(null);

  const clearHash = () => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  if (screen === "board" && state) {
    return (
      <BoardScreen
        state={state}
        dispatch={dispatch}
        arriving={arriving}
        reviewStatus={reviewStatus}
        onNew={() => {
          clearHash();
          setScreen("paste");
        }}
      />
    );
  }

  return (
    <div className="app">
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
        busy={checkingAi}
        onSort={async (options) => {
          clearHash();
          const projectType = options?.projectType ?? "website";
          const fresh = !state || state.review.message !== message || (state.projectType ?? "website") !== projectType;
          if (fresh) dispatch({ type: "sort", message, projectType });
          if (options?.useAi) {
            setCheckingAi(true);
            try {
              const { masked } = maskPII(message);
              const res = await fetch("/api/review", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text: masked, projectType }),
              });
              const data = await res.json();
              if (data.mode === "ai") {
                setReviewStatus({ mode: "ai", text: `AI checked (${data.accepted?.length ?? 0} verified, ${data.rejectedCount ?? 0} rejected). Local rules still set all labels.` });
              } else {
                setReviewStatus({ mode: "limited", text: `Limited review: ${data.reason ?? "AI reader unavailable. Using local rules."}` });
              }
            } catch {
              setReviewStatus({ mode: "limited", text: "Limited review: AI reader unreachable. Showing local rule-based review." });
            } finally {
              setCheckingAi(false);
            }
          } else if (fresh) {
            setReviewStatus(null);
          }
          setArriving(fresh);
          setScreen("board");
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
