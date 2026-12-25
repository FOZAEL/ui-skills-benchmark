"use client";
import { useState, type CSSProperties } from "react";
import type { Shot } from "@/lib/types";
import { Grip } from "./icons";
import { PageShot } from "./shot";

/** One page with a skill and the same page without it, on a slider. */
export function Wipe({ name, page, withSkill, without, start = 50 }: { name: string; page: string; withSkill?: Shot; without?: Shot; start?: number }) {
  const [at, setAt] = useState(start);
  if (!withSkill || !without) {
    const only = withSkill ?? without;
    return (
      <div>
        <div className="wipe-top"><span>{withSkill ? `With ${name}` : "No skill"}</span></div>
        <div className="wipe">{only ? <PageShot shot={only} alt={page} /> : <div className="none">Not made yet</div>}</div>
      </div>
    );
  }
  return (
    <div>
      <div className="wipe-top"><span>With {name}</span><span className="mut">No skill</span></div>
      <div className="wipe" style={{ "--at": `${at}%` } as CSSProperties}>
        <PageShot shot={without} alt={`${page}, made with no skill`} />
        <div className="over"><PageShot shot={withSkill} alt={`${page}, made with ${name}`} /></div>
        <div className="bar" aria-hidden><span><Grip /></span></div>
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Slide between the page made with the skill and the page made without it" />
      </div>
    </div>
  );
}
