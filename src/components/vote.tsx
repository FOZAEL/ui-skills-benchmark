"use client";
import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { Next, Pair, Reveal } from "@/lib/pairs";
import type { Round } from "@/lib/people";
import { post } from "@/lib/post";
import type { Choice } from "@/lib/types";
import { Big, KEYS, type Key } from "./big";
import { Details } from "./details";
import { ModeSwitch, useMode } from "./mode";
import { Prompt } from "./prompt";
import { LivePage } from "./shot";
import { spent } from "./usage";

type View = { at: "loading" | "closed" | "empty" | "done" } | { at: "error"; text: string } | { at: "pair"; pair: Pair; round: Round; choice?: Choice; reveal?: Reveal; problem?: string }
  | { at: "submit"; round: Round } | { at: "sent"; votes: number; as: string };
const BY_KEY: Record<string, Choice> = { 1: "a", 2: "b", 3: "tie", 4: "bad" };
const OTHER = {
  loading: ["Finding two pages", "This takes a moment."], closed: ["Voting is paused", "You can still look at every result."],
  empty: ["There is nothing to vote on yet", "Pairs appear here once two pages answer the same prompt."], done: ["You have voted on every pair", "Thank you. New pairs appear when new pages are added."],
} as const;

export function Vote() {
  const { mode } = useMode(), [view, setView] = useState<View>({ at: "loading" }), [busy, setBusy] = useState(false), [big, setBig] = useState<Key | null>(null), go = useRef<HTMLButtonElement>(null);
  const next = useCallback(async (skip?: string) => {
    try {
      const v = await post<Next>("/api/pair", { skip });
      setView(v.state === "pair" ? { at: "pair", pair: v.pair, round: v.round } : v.state === "submit" ? { at: "submit", round: v.round } : { at: v.state });
    } catch (e) {
      setView({ at: "error", text: (e as Error).message });
    }
    setBusy(false);
  }, []);
  useEffect(() => {
    // The first pair is asked for once the page is open.
    const t = setTimeout(() => void next(), 0);
    return () => clearTimeout(t);
  }, [next]);

  const vote = async (choice: Choice) => {
    if (view.at !== "pair" || view.reveal || busy) return;
    setBusy(true);
    try {
      const reveal = await post<Reveal>("/api/vote", { pair: view.pair.id, choice, mode });
      setView({ ...view, choice, reveal, problem: undefined });
      setBig(null);
    } catch (e) {
      setView({ ...view, problem: (e as Error).message });
    }
    setBusy(false);
  };
  const shown = view.at === "pair" && !!view.reveal;
  useEffect(() => { if (shown) go.current?.focus({ preventScroll: true }); }, [shown]);
  // 1 to 4 vote from anywhere on the page. A and B change the page in the large view.
  const press = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || view.at !== "pair" || view.reveal) return;
    const c = BY_KEY[e.key], k = e.key.toLowerCase();
    if (c) { e.preventDefault(); void vote(c); } else if (big && (k === "a" || k === "b")) setBig(k);
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => press(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  if (view.at === "submit") return <Details round={view.round} skip={view.round.ask === "optional" || view.round.as || view.round.done < view.round.size ? () => { setView({ at: "loading" }); void next(); } : undefined} sent={(votes, as) => { setView({ at: "sent", votes, as }); window.scrollTo({ top: 0 }); }} />;
  if (view.at === "sent")
    return (
      <div className="wrap says-one" aria-live="polite">
        <h1>Thank you, @{view.as}</h1><p className="lead">{view.votes === 1 ? "Your vote counts" : `Your ${view.votes} votes count`} in the ranking now. New votes from this browser are linked to you as well.</p>
        <div className="tools"><button type="button" className="btn primary" onClick={() => void next()}>Vote on more pairs</button><Link className="btn" href="/ranking">See the ranking</Link></div>
      </div>
    );
  if (view.at !== "pair") {
    const [h, p] = view.at === "error" ? ["The next pair did not load", view.text] : OTHER[view.at];
    return <div className="wrap says-one" aria-live="polite"><h1>{h}</h1><p className="lead">{p}</p><div className="tools">{view.at === "error" && <button type="button" className="btn primary" onClick={() => void next()}>Try again</button>}{view.at !== "loading" && <Link className="btn" href="/compare">Compare the pages</Link>}</div></div>;
  }
  const { pair, round, choice, reveal, problem } = view;
  // A visitor who is not known yet works through a round and gives their details after its last vote.
  const asks = round.ask !== "off" && !round.as, done = round.done + (reveal ? 1 : 0), full = done >= round.size, mine = done === 1 ? "my vote" : `my ${done} votes`;
  const submit = () => { setView({ at: "submit", round: { ...round, done } }); window.scrollTo({ top: 0 }); };
  const more = (skip?: string) => { setBusy(true); setBig(null); window.scrollTo({ top: 0 }); void next(skip); };
  const why = reveal && (reveal.a.model === reveal.b.model ? `Both came from ${reveal.a.model}, so the skill made the difference.` : `Both used ${reveal.a.baseline ? "no skill" : reveal.a.skill}, so the model made the difference.`);
  const ballot = !reveal && (
    <div>
      <div className="votes" role="group" aria-label="Your vote">
        {([["a", "A is better", 1], ["tie", "Tie", 3], ["bad", "Both are bad", 4], ["b", "B is better", 2]] as const).map(([c, name, key]) => <button key={c} type="button" className={`v-${c}`} aria-label={name} aria-keyshortcuts={String(key)} disabled={busy} onClick={() => vote(c)}>{name}<kbd aria-hidden>{key}</kbd></button>)}
      </div>
      <div className="after" role="alert">{problem && <><span>{problem}</span><button type="button" className="btn small" onClick={() => more()}>Get another pair</button></>}</div>
      {!problem && <div className="after"><button type="button" className="plain" disabled={busy} onClick={() => more(pair.id)}>Skip this pair</button></div>}
    </div>
  );
  return (
    <div className="wrap vote-page">
      {asks ? (
        <div className="round"><b className="num">Pair {Math.min(round.done + 1, round.size)} of {round.size}</b>{round.size <= 20 && <span className="steps" aria-hidden>{Array.from({ length: round.size }, (_, i) => <i key={i} className={i < done ? "on" : ""} />)}</span>}
          <span>{round.ask === "required" ? "After the last pair you add your email and X username. Your votes count once you do." : "After the last pair you can add your email and X username, so your votes are linked to you."}</span>
          {done > 0 && !full && <button type="button" className="text" disabled={busy} onClick={submit}>Finish early</button>}</div>
      ) : round.as && round.ask !== "off" && <div className="round"><span>Your votes are linked to @{round.as}.</span><button type="button" className="text" onClick={submit}>Change</button></div>}
      <h1>Which page answers this prompt better?</h1>
      <Prompt line text={pair.prompt} note="The prompt we gave the AI, the same for both pages"><ModeSwitch /></Prompt>
      <div className="outs">
        {KEYS.map((k) => (
          <section key={k} aria-label={`Output ${k.toUpperCase()}`}>
            <div className="bar-top"><span className="badge" aria-hidden>{k.toUpperCase()}</span><h2>Output {k.toUpperCase()}</h2><button type="button" onClick={() => setBig(k)}>Enlarge</button></div>
            <LivePage key={pair.id} src={`/pair/${pair.id}/${k}`} title={`Output ${k.toUpperCase()}`} />
            {reveal && <div className={`told ${choice === k ? "mine" : ""}`}><h3>{reveal[k].skill} on {reveal[k].model}</h3><p className="num">{spent(reveal[k].use) ? `Made in ${spent(reveal[k].use, " with ")}` : "Time and tokens were not recorded"}</p><p className="yours">{choice === k && "Your pick"}</p></div>}
          </section>
        ))}
      </div>
      {!big && ballot}
      {reveal && <div className="result"><p aria-live="polite"><b>{reveal.waits ? "Vote saved." : "Vote counted."}</b> {why}</p><button ref={go} type="button" className="btn primary" disabled={busy} onClick={asks && full ? submit : () => more()}>{!asks || !full ? "Next pair" : round.ask === "required" ? `Submit ${mine}` : `Link ${mine} to me`}</button></div>}
      {big && <Big src={`/pair/${pair.id}/${big}`} title={`Output ${big.toUpperCase()}`} names={["Output A", "Output B"]} at={big} pick={setBig} close={() => setBig(null)} back="Back to the pair">{ballot}</Big>}
    </div>
  );
}
