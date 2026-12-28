"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Next, Pair, Reveal } from "@/lib/pairs";
import type { Round } from "@/lib/people";
import { post } from "@/lib/post";
import type { Choice } from "@/lib/types";
import { Big } from "./compare";
import { Enlarge } from "./icons";
import { Details } from "./details";
import { ModeSwitch, useMode } from "./mode";
import { LivePage } from "./shot";
import { UseLine } from "./usage";

type View = { at: "loading" | "closed" | "empty" | "done" } | { at: "error"; text: string } | { at: "pair"; pair: Pair; round: Round; choice?: Choice; reveal?: Reveal; problem?: string }
  | { at: "submit"; round: Round } | { at: "sent"; votes: number; as: string };
const OTHER = {
  loading: ["Finding two pages", "This takes a moment."], closed: ["Voting is paused", "You can still look at every result."],
  empty: ["There is nothing to vote on yet", "Pairs appear here once two pages answer the same prompt."], done: ["You have voted on every pair", "Thank you. New pairs appear when new pages are added."],
} as const;

export function Vote() {
  const { mode } = useMode(), [view, setView] = useState<View>({ at: "loading" }), [busy, setBusy] = useState(false), [big, setBig] = useState<"a" | "b" | null>(null);
  const next = useCallback(async () => {
    try {
      const v = await post<Next>("/api/pair");
      setView(v.state === "pair" ? { at: "pair", pair: v.pair, round: v.round } : v.state === "submit" ? { at: "submit", round: v.round } : { at: v.state });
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

  if (view.at === "submit") return <Details round={view.round} skip={view.round.ask === "optional" || view.round.as || view.round.done < view.round.size ? () => { setView({ at: "loading" }); void next(); } : undefined} sent={(votes, as) => { setView({ at: "sent", votes, as }); window.scrollTo({ top: 0 }); }} />;
  if (view.at === "sent")
    return (
      <div className="vote-page"><div className="wrap" style={{ minHeight: 520 }} aria-live="polite">
        <h1>Thank you, @{view.as}</h1><p className="lead">{view.votes === 1 ? "Your vote counts" : `Your ${view.votes} votes count`} in the ranking now. New votes from this browser are linked to you as well.</p>
        <div className="tools"><button type="button" className="btn primary" onClick={next}>Vote on more pairs</button><Link className="btn" href="/ranking">See the ranking</Link></div>
      </div></div>
    );
  if (view.at !== "pair") {
    const [h, p] = view.at === "error" ? ["The next pair did not load", view.text] : OTHER[view.at];
    return <div className="vote-page"><div className="wrap" style={{ minHeight: 520 }} aria-live="polite"><h1>{h}</h1><p className="mut">{p}</p><div className="tools">{view.at === "error" && <button type="button" className="btn primary" onClick={next}>Try again</button>}{view.at !== "loading" && <Link className="btn" href="/compare">Compare the pages</Link>}</div></div></div>;
  }
  const { pair, round, choice, reveal, problem } = view;
  // A visitor who is not known yet works through a round and gives their details after its last vote.
  const asks = round.ask !== "off" && !round.as, done = round.done + (reveal ? 1 : 0), full = done >= round.size, mine = done === 1 ? "my vote" : `my ${done} votes`;
  const submit = () => { setView({ at: "submit", round: { ...round, done } }); window.scrollTo({ top: 0 }); };
  const vote = async (c: Choice) => {
    setBusy(true);
    try {
      const v = await post<Reveal>("/api/vote", { pair: pair.id, choice: c, mode });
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
        {asks ? (
          <div className="round"><b className="num">Pair {Math.min(round.done + 1, round.size)} of {round.size}</b><i aria-hidden><u style={{ width: `${(done / round.size) * 100}%` }} /></i>
            <span className="mut">{round.ask === "required" ? "After the last pair you add your email and X username. Your votes count once you do." : "After the last pair you can add your email and X username, so your votes are linked to you."}</span>
            {done > 0 && !full && <button type="button" className="text" disabled={busy} onClick={submit}>Finish early</button>}</div>
        ) : round.as && round.ask !== "off" && <div className="round"><span className="mut">Your votes are linked to @{round.as}.</span><button type="button" className="text" onClick={submit}>Change</button></div>}
        <div className="duo">
          {(["a", "b"] as const).map((k) => (
            <section key={k} className="card" aria-label={`Output ${k.toUpperCase()}`}>
              <div className="bar"><span className={`badge ${k}`}>{k.toUpperCase()}</span><h2>{reveal ? <>{reveal[k].skill} <span>on {reveal[k].model}{choice === k ? ", your pick" : ""}</span></> : `Output ${k.toUpperCase()}`}</h2><button type="button" className="ghost" onClick={() => setBig(k)}><Enlarge />Enlarge</button></div>
              <LivePage key={pair.id} src={`/pair/${pair.id}/${k}`} title={`Output ${k.toUpperCase()}`} />
              {reveal && <UseLine use={reveal[k].use} />}
            </section>
          ))}
        </div>
        {reveal ? (
          <div className="between" style={{ alignItems: "center", minHeight: 54 }}><p aria-live="polite" style={{ fontSize: 17 }}><b style={{ fontWeight: 600 }}>{reveal.waits ? "Vote saved." : "Vote counted."}</b> <span className="mut">{why}</span></p><button type="button" className="btn primary" style={{ minHeight: 50, padding: "0 26px" }} disabled={busy} onClick={asks && full ? submit : go}>{!asks || !full ? "Next pair" : round.ask === "required" ? `Submit ${mine}` : `Link ${mine} to me`}</button></div>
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
