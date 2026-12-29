"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { plural, sentence, slot, type Board, type Shot } from "@/lib/types";
import { Mark } from "./icons";
import { ModeSwitch } from "./mode";
import { By, ModelLogo } from "./names";
import { Prompt } from "./prompt";
import { PageShot } from "./shot";
import { spent } from "./usage";
import { Wipe } from "./wipe";

type Side = "left" | "right";
const SIDES = ["left", "right"] as const, other = (s: Side): Side => (s === "left" ? "right" : "left");
const Pic = ({ shot }: { shot?: Shot }) => (shot ? <PageShot shot={shot} alt="" /> : <span className="none">Not made yet</span>);

/** Home: two skills on one prompt, with every page of this model below to pick from. */
export function Stage({ board, model, start }: { board: Board; model: string; start: { type: string; left: string; right: string } }) {
  const [type, setType] = useState(start.type), [on, setOn] = useState<Record<Side, string>>({ left: start.left, right: start.right }), [side, setSide] = useState<Side>("left"), [turn, setTurn] = useState(0);
  const t = board.types.find((x) => x.slug === type)!, m = board.models.find((x) => x.slug === model)!, shot = (skill: string, ty = type) => board.shots[slot(skill, model, ty)];
  const nameOf = (slug: string) => board.skills.find((s) => s.slug === slug)!.name, said = (slug: string) => (board.skills.find((s) => s.slug === slug)!.baseline ? "no skill" : nameOf(slug));
  /** Puts a skill on a side. When it already stands on the other side, the two change places. */
  const put = (skill: string, to: Side) => setOn((now) => (now[other(to)] === skill ? { [to]: skill, [other(to)]: now[to] } as Record<Side, string> : { ...now, [to]: skill }));
  const made = Object.keys(board.shots).filter((k) => k.split("/")[1] === model).length;
  return (
    <>
      <section id="stage" className="stage" aria-label="One prompt, two skills compared">
        <div className="wrap">
          <div className="stage-top">
            <div className="tabs" role="group" aria-label="Page type">{board.types.map((x) => <button key={x.slug} type="button" aria-pressed={x.slug === type} onClick={() => setType(x.slug)}>{x.name}</button>)}</div>
            <ModeSwitch />
          </div>
          <div className="stage-main">
            <div className="view">
              <Wipe key={turn} left={shot(on.left)} right={shot(on.right)} names={[said(on.left), said(on.right)]} page={t.name}><Prompt text={t.prompt} note="The prompt we gave the AI, the same with every skill and with no skill" /></Wipe>
              <div className="caps num">{SIDES.map((s) => <div key={s}><b>{nameOf(on[s])}</b><span>{spent(shot(on[s])?.use)}</span></div>)}</div>
            </div>
            <div className="picks" role="group" aria-label="Skill">
              <div role="group" aria-label="Side to change">
                <span className="for">Choose a skill for</span>
                <div className="slots">{SIDES.map((s) => <button key={s} type="button" className={`side-${s}`} aria-pressed={side === s} onClick={() => setSide(s)}><span><Mark size={15} only={s} />{sentence(s)}</span><b>{nameOf(on[s])}</b></button>)}</div>
              </div>
              {board.skills.map((s) => {
                const at = SIDES.find((x) => on[x] === s.slug);
                return (
                  <button key={s.slug} type="button" className={`pick ${at ? `side-${at}` : ""}`} aria-pressed={on[side] === s.slug} onClick={() => put(s.slug, side)}>
                    <span className="thumb"><Pic shot={shot(s.slug)} /></span>
                    <span className="name"><b>{s.name}</b><By who={s} /></span>
                    {at && <Mark size={24} only={at} label={`On the ${at}`} />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      <section className="wrap wall-top" aria-labelledby="wall">
        <div className="between">
          <div><h2 id="wall">{sentence(plural(board.skills.length, "way"))} to answer each prompt</h2><p className="lead with-logo"><ModelLogo maker={m.maker} /><span>{made === 1 ? "The one page" : `All ${made} pages`} made by {m.name}. Pick one to open it above.</span></p></div>
          {board.models.length > 1 && <Link className="btn" href="/compare">Compare other models</Link>}
        </div>
        <div className="wall" role="region" aria-label={`All ${made} pages, scroll sideways for more`} tabIndex={0}>
          <div className="wall-row wall-head" style={{ "--n": board.types.length } as CSSProperties}><span />{board.types.map((x) => <span key={x.slug}>{x.name}</span>)}</div>
          {board.skills.map((s) => (
            <div key={s.slug} className="wall-row" style={{ "--n": board.types.length } as CSSProperties}>
              <b>{s.baseline ? s.name : <Link href={`/skills/${s.slug}`}>{s.name}</Link>}</b>
              {board.types.map((x) => shot(s.slug, x.slug)
                ? <a key={x.slug} className="cell" href="#stage" aria-label={`Open ${s.name}, ${x.name}`} onClick={() => { setType(x.slug); put(s.slug, "left"); setTurn(turn + 1); }}><Pic shot={shot(s.slug, x.slug)} /></a>
                : <Pic key={x.slug} />)}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
