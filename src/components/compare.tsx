"use client";
import { useState } from "react";
import { plural, sentence, slot, type Board } from "@/lib/types";
import { Big, KEYS, type Key } from "./big";
import { ModelName } from "./names";
import { Prompt } from "./prompt";
import { LivePage, PageShot } from "./shot";
import { spent, UseTag } from "./usage";

export type Side = { skill: string; model: string };
const same = (x: Side, y: Side) => x.skill === y.skill && x.model === y.model;

export function Compare({ board, start }: { board: Board; start: { type: string; a: Side; b: Side } }) {
  const [type, setType] = useState(start.type), [sides, setSides] = useState({ a: start.a, b: start.b }), [next, setNext] = useState<Key>("a"), [big, setBig] = useState<Key | null>(null);
  const t = board.types.find((x) => x.slug === type)!, n = board.skills.reduce((c, s) => c + board.models.filter((m) => board.shots[slot(s.slug, m.slug, type)]).length, 0);
  const title = (s: Side) => `${board.skills.find((x) => x.slug === s.skill)!.name} on ${board.models.find((x) => x.slug === s.model)!.name}`;
  const shotOf = (s: Side) => board.shots[slot(s.skill, s.model, type)];
  const keep = (ty: string, s: { a: Side; b: Side }) => window.history.replaceState(null, "", `/compare?type=${ty}&a=${s.a.skill}/${s.a.model}&b=${s.b.skill}/${s.b.model}`);
  const cols = { gridTemplateColumns: `160px repeat(${board.models.length}, minmax(0, 1fr))` }, bigShot = big && shotOf(sides[big]);
  return (
    <div className="wrap page compare">
      <h1>Compare any two outputs</h1>
      <div className="tabs lined" role="group" aria-label="Page type">{board.types.map((x) => <button key={x.slug} type="button" aria-pressed={x.slug === type} onClick={() => (setType(x.slug), keep(x.slug, sides))}>{x.name}</button>)}</div>
      <Prompt line text={t.prompt} note="The prompt we gave the AI, the same with every skill and with no skill" />
      <div className="outs">
        {KEYS.map((k) => {
          const s = sides[k], shot = shotOf(s);
          return (
            <section key={k} aria-label={`Output ${k.toUpperCase()}`}>
              {shot ? <LivePage key={shot.id} src={`/o/${shot.id}`} title={`${t.name}, ${title(s)}`} /> : <div className="none">This page is not made yet</div>}
              <div className={`cap is-${k}`}><b className="letter" aria-hidden>{k.toUpperCase()}</b><div><h2>{title(s)}</h2><p className="num">{spent(shot?.use) || (shot ? "Time and tokens were not recorded" : "")}</p></div>{shot && <button type="button" onClick={() => setBig(k)}>Enlarge</button>}</div>
            </section>
          );
        })}
      </div>
      <section aria-labelledby="all">
        <div className="between pick-top">
          <div><h2 id="all">{n ? `Pick from ${n === 1 ? "one result" : `all ${n} results`}` : "No results for this page type yet"}</h2><p className="lead">{sentence(plural(board.skills.length, "version"))} of the same page on {plural(board.models.length, "AI model")}.</p></div>
          <div className="tools" role="group" aria-label="Which side to change"><span className="mut">Your next click changes</span><div className="pair ab">{KEYS.map((k) => <button key={k} type="button" className={`is-${k}`} aria-pressed={next === k} aria-label={`Change ${k.toUpperCase()}`} onClick={() => setNext(k)}>{k.toUpperCase()}</button>)}</div></div>
        </div>
        <div className="scroll bleed"><div className="sheet" style={{ minWidth: 176 + board.models.length * 190 }}>
          <div className="sheet-row sheet-head" style={cols}><span />{board.models.map((m) => <ModelName key={m.slug} m={m} />)}</div>
          {board.skills.map((s) => (
            <div className="sheet-row" key={s.slug} style={cols}>
              <h3>{s.name}</h3>
              {board.models.map((m) => {
                const me = { skill: s.slug, model: m.slug }, shot = shotOf(me), a = same(sides.a, me), b = same(sides.b, me);
                if (!shot) return <div key={m.slug} className="none">Not made yet</div>;
                return (
                  <div key={m.slug}>
                    <button type="button" className={`cell ${a ? "is-a" : b ? "is-b" : ""}`} aria-label={`Show ${title(me)} as ${next.toUpperCase()}`} onClick={() => {
                      const now = { ...sides, [next]: me };
                      setSides(now); setNext(next === "a" ? "b" : "a"); keep(type, now);
                    }}><PageShot shot={shot} alt="" />{(a || b) && <span className="corner">{a && b ? "A B" : a ? "A" : "B"}</span>}</button>
                    <UseTag use={shot.use} />
                  </div>
                );
              })}
            </div>
          ))}
        </div></div>
      </section>
      {big && bigShot && <Big src={`/o/${bigShot.id}`} title={title(sides[big])} names={[title(sides.a), title(sides.b)]} at={big} pick={(k) => shotOf(sides[k]) && setBig(k)} close={() => setBig(null)} back="Back to both" />}
    </div>
  );
}
