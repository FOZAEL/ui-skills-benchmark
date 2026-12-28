"use client";
import { useEffect, useRef, useState } from "react";
import { slot, type Board } from "@/lib/types";
import { Enlarge } from "./icons";
import { ModeSwitch } from "./mode";
import { LivePage, PageShot } from "./shot";
import { UseLine, UseTag } from "./usage";

export type Side = { skill: string; model: string };
type Key = "a" | "b";
const same = (x: Side, y: Side) => x.skill === y.skill && x.model === y.model;

/** Fills the window with one live page. The browser's own dialog handles focus and the Escape key. */
export function Big({ src, title, names, at, pick, close }: { src: string; title: string; names: [string, string]; at: Key; pick: (k: Key) => void; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="modal" aria-label={title} onClose={close}>
      <div className="top">
        <div className="seg" role="group" aria-label="Page shown">{(["a", "b"] as const).map((k, i) => <button key={k} type="button" aria-pressed={k === at} onClick={() => pick(k)}>{names[i]}</button>)}</div>
        <div className="tools"><ModeSwitch /><button type="button" className="btn primary" onClick={() => box.current?.close()}>Close</button></div>
      </div>
      <div className="view"><LivePage key={src} src={src} title={title} /></div>
    </dialog>
  );
}

export function Compare({ board, start }: { board: Board; start: { type: string; a: Side; b: Side } }) {
  const [type, setType] = useState(start.type), [sides, setSides] = useState({ a: start.a, b: start.b }), [next, setNext] = useState<Key>("a"), [big, setBig] = useState<Key | null>(null);
  const t = board.types.find((x) => x.slug === type)!, n = board.skills.reduce((c, s) => c + board.models.filter((m) => board.shots[slot(s.slug, m.slug, type)]).length, 0);
  const skillName = (s: Side) => board.skills.find((x) => x.slug === s.skill)!.name, modelName = (s: Side) => board.models.find((x) => x.slug === s.model)!.name, title = (s: Side) => `${skillName(s)} on ${modelName(s)}`;
  const shotOf = (s: Side) => board.shots[slot(s.skill, s.model, type)];
  const keep = (ty: string, s: { a: Side; b: Side }) => window.history.replaceState(null, "", `/compare?type=${ty}&a=${s.a.skill}/${s.a.model}&b=${s.b.skill}/${s.b.model}`);
  const cols = { display: "grid", gridTemplateColumns: `180px repeat(${board.models.length}, minmax(0, 1fr))`, gap: 20 };
  const bigShot = big && shotOf(sides[big]);
  return (
    <div className="wrap page">
      <div className="between"><div><h1>Compare any two outputs</h1><p className="sub">Prompt: <span style={{ color: "var(--ink)" }}>{t.prompt}</span></p></div><ModeSwitch /></div>
      <div className="tabs" role="group" aria-label="Page type">{board.types.map((x) => <button key={x.slug} type="button" aria-pressed={x.slug === type} onClick={() => (setType(x.slug), keep(x.slug, sides))}>{x.name}</button>)}</div>
      <div className="duo">
        {(["a", "b"] as const).map((k) => {
          const s = sides[k], shot = shotOf(s);
          return (
            <section key={k} className="card" aria-label={`Output ${k.toUpperCase()}`}>
              <div className="bar"><span className={`badge ${k}`}>{k.toUpperCase()}</span><h2>{skillName(s)} <span>on {modelName(s)}</span></h2>{shot && <button type="button" className="ghost" onClick={() => setBig(k)}><Enlarge />Enlarge</button>}</div>
              {shot ? <LivePage key={shot.id} src={`/o/${shot.id}`} title={`${t.name}, ${title(s)}`} /> : <div className="none" style={{ borderRadius: 0, fontSize: 16 }}>This page is not made yet</div>}
              {shot && <UseLine use={shot.use} />}
            </section>
          );
        })}
      </div>
      <section className="card" aria-label="All results" style={{ marginTop: 28 }}>
        <div className="card-head"><h2>{n ? `Pick from ${n === 1 ? "one result" : `all ${n} results`}` : "No results for this page type yet"}</h2><div className="tools" role="group" aria-label="Which side to change"><span className="mut">Your next click changes</span><div className="seg sides">{(["a", "b"] as const).map((k) => <button key={k} type="button" className={k} aria-pressed={next === k} aria-label={`Change ${k.toUpperCase()}`} onClick={() => setNext(k)}>{k.toUpperCase()}</button>)}</div></div></div>
        <div className="scroll"><div style={{ minWidth: 220 + board.models.length * 190 }}>
          <div className="grid-head" style={cols}><span>Skill</span>{board.models.map((m) => <span key={m.slug} style={{ color: "var(--ink)", fontWeight: 600 }}>{m.name}</span>)}</div>
          {board.skills.map((s) => (
            <div className="row" key={s.slug} style={{ ...cols, padding: "18px 24px" }}>
              <h3>{s.name}</h3>
              {board.models.map((m) => {
                const me = { skill: s.slug, model: m.slug }, shot = shotOf(me), a = same(sides.a, me), b = same(sides.b, me);
                if (!shot) return <div key={m.slug} className="none">Not made yet</div>;
                return (
                  <div key={m.slug} className="pick">
                    {a && <span className="badge a">A</span>}{b && <span className="badge b">B</span>}
                    <button type="button" className={`cell ${a ? "is-a" : b ? "is-b" : ""}`} aria-label={`Show ${title(me)} as ${next.toUpperCase()}`} onClick={() => {
                      const now = { ...sides, [next]: me };
                      setSides(now); setNext(next === "a" ? "b" : "a"); keep(type, now);
                    }}><PageShot shot={shot} alt="" /></button>
                    <UseTag use={shot.use} />
                  </div>
                );
              })}
            </div>
          ))}
        </div></div>
      </section>
      {big && bigShot && <Big src={`/o/${bigShot.id}`} title={title(sides[big])} names={[title(sides.a), title(sides.b)]} at={big} pick={(k) => shotOf(sides[k]) && setBig(k)} close={() => setBig(null)} />}
    </div>
  );
}
