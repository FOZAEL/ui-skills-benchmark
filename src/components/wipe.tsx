"use client";
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { Shot } from "@/lib/types";
import { Grip } from "./icons";
import { PageShot } from "./shot";

const STEP: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, Home: -100, End: 100 };
export const REST = 54;

/** A page that fills the box. Behind the prompt, its top edge is stretched upwards so the picture seems to start higher. */
function Layer({ shot, alt }: { shot?: Shot; alt: string }) {
  if (!shot) return <><div /><div className="none">Not made yet</div></>;
  return <><div className="stretch" aria-hidden>{shot.thumbs && <div><PageShot shot={shot} alt="" /></div>}</div><PageShot shot={shot} alt={alt} /></>;
}

/** Two pages for one prompt on a slider, with the prompt cut out of the corner. */
export function Wipe({ left, right, names, page, children }: { left?: Shot; right?: Shot; names: [string, string]; page: string; children: ReactNode }) {
  const [at, setAt] = useState(REST), [ease, setEase] = useState(false);
  const keys = (e: KeyboardEvent) => {
    const d = STEP[e.key];
    if (!d) return;
    e.preventDefault(); setEase(true); setAt(Math.max(0, Math.min(100, at + d)));
  };
  return (
    <div className={`wipe ${ease ? "ease" : ""}`} style={{ "--at": `${at}%` } as CSSProperties}>
      <div className="layer"><Layer shot={right} alt={`${page} made with ${names[1]}`} /></div>
      <div className="layer over"><Layer shot={left} alt={`${page} made with ${names[0]}`} /></div>
      <div className="lid" aria-hidden><i /></div>
      <div className="cut"><i aria-hidden /><i aria-hidden />{children}</div>
      <div className="room" aria-hidden />
      <div className="bar" aria-hidden><span><Grip /></span></div>
      <input type="range" min={0} max={100} value={at} aria-valuetext={`${at}% ${names[0]}, ${100 - at}% ${names[1]}`} onKeyDown={keys} onChange={(e) => { setEase(false); setAt(Number(e.target.value)); }} aria-label="Slide between the left page and the right page" />
    </div>
  );
}
