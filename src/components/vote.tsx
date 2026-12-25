"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Next, Pair, Reveal } from "@/lib/pairs";
import type { Choice } from "@/lib/types";
import { Big } from "./compare";
import { Enlarge } from "./icons";
import { ModeSwitch, useMode } from "./mode";
import { LivePage } from "./shot";

type View = { at: "loading" | "closed" | "empty" | "done" } | { at: "error"; text: string } | { at: "pair"; pair: Pair; choice?: Choice; reveal?: Reveal; problem?: string };
const post = async (url: string, body?: object) => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const v = await r.json().catch(() => null);
  if (!r.ok || !v) throw new Error(v?.error ?? "Something went wrong. Please try again.");
  return v;
};
const OTHER = {
  loading: ["Finding two pages", "This takes a moment."], closed: ["Voting is paused", "You can still look at every result."],
  empty: ["There is nothing to vote on yet", "Pairs appear here once two pages answer the same prompt."], done: ["You have voted on every pair", "Thank you. New pairs appear when new pages are added."],
} as const;

export function Vote() {
  const { mode } = useMode(), [view, setView] = useState<View>({ at: "loading" }), [busy, setBusy] = useState(false), [big, setBig] = useState<"a" | "b" | null>(null);
  const next = useCallback(async () => {
    try {
      const v: Next = await post("/api/pair");
      setView(v.state === "pair" ? { at: "pair", pair: v.pair } : { at: v.state });
    } catch (e) {
      setView({ at: "error", text: (e as Error).message });
    }
    setBusy(false);
  }, []);
  useEffect(() => {
    // The first pair is asked for once the page is open.
    const t = setTimeout(next, 0);
    return () => clearTimeout(t);
  }, [next]);

  if (view.at !== "pair") {
    const [h, p] = view.at === "error" ? ["The next pair did not load", view.text] : OTHER[view.at];
    return <div className="vote-page"><div className="wrap" style={{ minHeight: 520 }} aria-live="polite"><h1>{h}</h1><p className="mut">{p}</p><div className="tools">{view.at === "error" && <button type="button" className="btn primary" onClick={next}>Try again</button>}{view.at !== "loading" && <Link className="btn" href="/compare">Compare the pages</Link>}</div></div></div>;
  }
  const { pair, choice, reveal, problem } = view;
  const vote = async (c: Choice) => {
    setBusy(true);
    try {
      const v: Reveal = await post("/api/vote", { pair: pair.id, choice: c, mode });
      setView({ ...view, choice: c, reveal: v, problem: undefined });
    } catch (e) {
      setView({ ...view, problem: (e as Error).message });
    }
    setBusy(false);
  };
  const go = () => { setBusy(true); window.scrollTo({ top: 0 }); void next(); };
  const why = reveal && (reveal.a.model === reveal.b.model ? `Both came from ${reveal.a.model}, so the skill made the difference.` : `Both used ${reveal.a.baseline ? "no skill" : reveal.a.skill}, so the model made the difference.`);
  return (
    <div className="vote-page">
      <div className="wrap">
        <div className="between"><div className="stack" style={{ gap: 6 }}><p className="mut">Which page answers this prompt better?</p><h1>{pair.prompt}</h1></div><ModeSwitch /></div>
        <div className="duo">
          {(["a", "b"] as const).map((k) => (
            <section key={k} className="card" aria-label={`Output ${k.toUpperCase()}`}>
              <div className="bar"><span className={`badge ${k}`}>{k.toUpperCase()}</span><h2>{reveal ? <>{reveal[k].skill} <span>on {reveal[k].model}{choice === k ? ", your pick" : ""}</span></> : `Output ${k.toUpperCase()}`}</h2><button type="button" className="ghost" onClick={() => setBig(k)}><Enlarge />Enlarge</button></div>
              <LivePage key={pair.id} src={`/pair/${pair.id}/${k}`} title={`Output ${k.toUpperCase()}`} />
            </section>
          ))}
        </div>
        {reveal ? (
          <div className="between" style={{ alignItems: "center", minHeight: 54 }}><p aria-live="polite" style={{ fontSize: 17 }}><b style={{ fontWeight: 600 }}>Vote counted.</b> <span className="mut">{why}</span></p><button type="button" className="btn primary" style={{ minHeight: 50, padding: "0 26px" }} disabled={busy} onClick={go}>Next pair</button></div>
        ) : (
          <div>
            <div className="votes" role="group" aria-label="Your vote">
              <button type="button" className="btn" aria-label="A is better" disabled={busy} onClick={() => vote("a")}><span className="badge a" aria-hidden>A</span>A is better</button>
              <button type="button" className="btn" disabled={busy} onClick={() => vote("tie")}>Tie</button>
              <button type="button" className="btn" disabled={busy} onClick={() => vote("bad")}>Both are bad</button>
              <button type="button" className="btn" aria-label="B is better" disabled={busy} onClick={() => vote("b")}><span className="badge b" aria-hidden>B</span>B is better</button>
            </div>
            <div role="alert" className="tools" style={{ paddingTop: problem ? 14 : 0 }}>{problem && <><span>{problem}</span><button type="button" className="btn small" onClick={go}>Get another pair</button></>}</div>
          </div>
        )}
      </div>
      {big && <Big src={`/pair/${pair.id}/${big}`} title={`Output ${big.toUpperCase()}`} names={["Output A", "Output B"]} at={big} pick={setBig} close={() => setBig(null)} />}
    </div>
  );
}
