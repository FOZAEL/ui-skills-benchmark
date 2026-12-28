"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signed, slot, type Board, type BoardSkill } from "@/lib/types";
import { ModeSwitch } from "./mode";
import { PageShot } from "./shot";
import { UseTable, UseTag } from "./usage";
import { Wipe } from "./wipe";

const none = <div className="none">Not made yet</div>;
export const liftText = (s: BoardSkill) => (s.baseline ? "Baseline" : s.lift === null ? "No rating yet" : `Lift ${signed(s.lift)}`);

function Detail({ board, skill, model, type, link, close }: { board: Board; skill: string; model: string; type: string; link?: boolean; close: () => void }) {
  const base = board.skills.find((s) => s.baseline), s = board.skills.find((x) => x.slug === skill)!, m = board.models.find((x) => x.slug === model)!, t = board.types.find((x) => x.slug === type)!;
  const without = base && board.shots[slot(base.slug, model, type)], withSkill = s.baseline ? undefined : board.shots[slot(skill, model, type)], title = `${t.name} by ${m.name}`, box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest" }); }, []);
  const [a, b] = [s.baseline ? (board.skills.find((x) => !x.baseline)?.slug ?? skill) : skill, base?.slug ?? skill];
  return (
    <div className="opened">
      <section className="detail" aria-label={title} ref={box}>
        <Wipe key={`${skill}/${model}/${type}`} name={s.name} page={title} withSkill={withSkill} without={without} />
        <div className="side">
          <h3 style={{ fontSize: 26, letterSpacing: "-0.026em", lineHeight: 1.2 }}>{title}</h3>
          <p><span className="mut" style={{ display: "block" }}>Prompt</span>{t.prompt}</p>
          <p className="mut">{s.baseline ? "This is what the model made on its own." : withSkill && without ? `Drag across the picture to see what the model made without ${s.name}.` : withSkill ? "The page without a skill is not made yet." : "This page is not made yet."}</p>
          <UseTable cols={s.baseline ? [["No skill", without]] : [["With skill", withSkill], ["No skill", without]]} />
          <div className="acts">
            {link && !s.baseline && <Link className="btn primary" href={`/skills/${skill}`}>See it on every model</Link>}
            <Link className={`btn ${link && !s.baseline ? "" : "primary"}`} href={`/compare?type=${type}&a=${a}/${model}&b=${b}/${model}`}>Open the live pages</Link>
            <button type="button" className="btn" onClick={close}>Close</button>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Home: skills in rows, page types in columns. */
export function SkillsByType({ board, start }: { board: Board; start: string }) {
  const [model, setModel] = useState(start), [open, setOpen] = useState<{ s: string; t: string } | null>(null);
  const cols = { display: "grid", gridTemplateColumns: `172px repeat(${board.types.length}, minmax(108px, 1fr))`, gap: 12 };
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Skills by page type</h2><p className="mut hint">Under each page: the time it took and the tokens it used.</p></div>
        <div className="tools">
          <div className="seg" role="group" aria-label="AI model">{board.models.map((m) => <button key={m.slug} type="button" aria-pressed={m.slug === model} onClick={() => setModel(m.slug)}>{m.name}</button>)}</div>
          <ModeSwitch />
        </div>
      </div>
      <div className="scroll">
        <div style={{ minWidth: 220 + board.types.length * 120 }}>
          <div className="grid-head" style={cols}><span>Skill</span>{board.types.map((t) => <span key={t.slug}>{t.name}</span>)}</div>
          {board.skills.map((s) => (
            <div className="row" key={s.slug}>
              <div style={{ ...cols, padding: "14px 24px" }}>
                <div className="who">
                  {s.baseline ? <b>{s.name}</b> : <Link href={`/skills/${s.slug}`}>{s.name}</Link>}
                  <span>{s.baseline ? "The model on its own" : `by ${s.author}`}</span>
                  <em className={s.lift === null && !s.baseline ? "mut" : ""}>{liftText(s)}</em>
                </div>
                {board.types.map((t) => {
                  const shot = board.shots[slot(s.slug, model, t.slug)], on = open?.s === s.slug && open.t === t.slug;
                  return shot ? <div key={t.slug}><button type="button" className="cell" aria-expanded={on} aria-label={`Open ${s.name}, ${t.name}`} onClick={() => setOpen(on ? null : { s: s.slug, t: t.slug })}><PageShot shot={shot} alt="" /></button><UseTag use={shot.use} /></div> : <div key={t.slug}>{none}</div>;
                })}
              </div>
              {open?.s === s.slug && <Detail key={open.t} board={board} skill={s.slug} type={open.t} model={model} link close={() => setOpen(null)} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A skill's own page: page types in rows, AI models in columns. */
export function TypesByModel({ board, skill, lifts }: { board: Board; skill: string; lifts: Record<string, number | null> }) {
  const base = board.skills.find((s) => s.baseline), [shown, setShown] = useState(skill), [open, setOpen] = useState<{ t: string; m: string } | null>(null);
  const cols = { display: "grid", gridTemplateColumns: `210px repeat(${board.models.length}, minmax(0, 1fr))`, gap: 20 }, name = board.skills.find((s) => s.slug === shown)?.name;
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Page types by AI model</h2><p className="mut hint">Under each page: the time it took and the tokens it used.</p></div>
        <div className="tools">
          {base && <div className="seg" role="group" aria-label="Version"><button type="button" aria-pressed={shown === skill} onClick={() => setShown(skill)}>With the skill</button><button type="button" aria-pressed={shown === base.slug} onClick={() => setShown(base.slug)}>Without it</button></div>}
          <ModeSwitch />
        </div>
      </div>
      <div className="scroll">
        <div style={{ minWidth: 240 + board.models.length * 200 }}>
          <div className="grid-head" style={cols}><span>Page type</span>{board.models.map((m) => <div key={m.slug} className="between" style={{ gap: 12 }}><span style={{ color: "var(--ink)", fontWeight: 600 }}>{m.name}</span><span className="num" style={{ fontWeight: 400 }}>{lifts[m.slug] == null ? "No rating yet" : `Lift ${signed(lifts[m.slug]!)}`}</span></div>)}</div>
          {board.types.map((t) => (
            <div className="row" key={t.slug}>
              <div style={{ ...cols, padding: "20px 24px" }}>
                <div><h3>{t.name}</h3><p className="mut" style={{ marginTop: 6, fontSize: 15, lineHeight: 1.5 }}>{t.prompt}</p></div>
                {board.models.map((m) => {
                  const shot = board.shots[slot(shown, m.slug, t.slug)], on = open?.t === t.slug && open.m === m.slug;
                  return shot ? <div key={m.slug}><button type="button" className="cell" aria-expanded={on} aria-label={`Open ${name}, ${t.name} by ${m.name}`} onClick={() => setOpen(on ? null : { t: t.slug, m: m.slug })}><PageShot shot={shot} alt="" /></button><UseTag use={shot.use} /></div> : <div key={m.slug}>{none}</div>;
                })}
              </div>
              {open?.t === t.slug && <Detail key={open.m} board={board} skill={skill} type={t.slug} model={open.m} close={() => setOpen(null)} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
