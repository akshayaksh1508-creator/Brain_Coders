"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

interface Props {
  title: string;
  /** A menu hangs under the Copy button on wide screens. Every kind is a bottom sheet on a phone. */
  kind?: "dialog" | "menu";
  copied?: boolean;
  onClose: () => void;
  action?: ReactNode;
  children: ReactNode;
}

export function Sheet({ title, kind = "dialog", copied, onClose, action, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const pressed = useRef(false);

  // Closing before the dialog leaves the page lets the browser return focus to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`sheet sheet-${kind}`}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClickCapture={(event) => {
        // The second half of a double-click on the button that opened this lands in here. It isn't meant for anything here.
        if (event.detail > 1 && !pressed.current) {
          event.preventDefault();
          event.stopPropagation();
        } else pressed.current = true;
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="sheet-body">
        <div className="sheet-head">
          {copied && <Tick className="tick tick-round" />}
          <h2 id={heading}>{title}</h2>
          {action}
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Tick({ className = "tick" }: { className?: string }) {
  return (
    <span className={className} aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3.5 8.5 3 3 6-7" />
      </svg>
    </span>
  );
}
