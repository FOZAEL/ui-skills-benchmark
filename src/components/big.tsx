"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { ModeSwitch } from "./mode";
import { LivePage } from "./shot";

export type Key = "a" | "b";
export const KEYS = ["a", "b"] as const;

/** Fills the window with one live page. The browser's own dialog handles focus and the Escape key. */
export function Big({ src, title, names, at, pick, close, back, children }: { src: string; title: string; names: [string, string]; at: Key; pick: (k: Key) => void; close: () => void; back: string; children?: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="modal" aria-label={title} onClose={close}>
      <div className="top">
        <div className="pair" role="group" aria-label="Page shown">{KEYS.map((k, i) => <button key={k} type="button" aria-pressed={k === at} onClick={() => pick(k)}>{names[i]}</button>)}</div>
        <div className="tools"><ModeSwitch /><button type="button" className="btn primary" onClick={() => box.current?.close()}>{back}</button></div>
      </div>
      <div className="fill"><LivePage key={src} src={src} title={title} /></div>
      {children}
    </dialog>
  );
}
