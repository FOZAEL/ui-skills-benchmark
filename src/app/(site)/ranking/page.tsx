import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Down } from "@/components/icons";
import { PageShot } from "@/components/shot";
import { TypeSelect } from "@/components/type-select";
import { setting } from "@/lib/db";
import { activeModels, activeTypes, board, costs, testedSkills } from "@/lib/queries";
import { rateModels, rateSkills } from "@/lib/rating";
import { signed, slot, type Mode } from "@/lib/types";
import { clock, many, times } from "@/lib/usage";

export const metadata: Metadata = { title: "Ranking" };

const RAMP = [["#F1F3F6", "#0E1116"], ["#E3EBFD", "#0E1116"], ["#C9D8FB", "#0E1116"], ["#9DB8F6", "#0E1116"], ["#3E6FE4", "#FFFFFF"], ["#2657D3", "#FFFFFF"], ["#1A47B5", "#FFFFFF"], ["#12327F", "#FFFFFF"]];
const tint = (v: number) => (v < 0 ? { background: "#FBE3D3", color: "#8A2F0A" } : { background: RAMP[Math.min(7, Math.round(v / 20))][0], color: RAMP[Math.min(7, Math.round(v / 20))][1] });

export default async function Ranking({ searchParams }: PageProps<"/ranking">) {
  const q = await searchParams, types = activeTypes(), models = activeModels(), skills = testedSkills(), base = skills.find((s) => s.baseline), b = board();
  const type = types.find((t) => t.slug === q.type), mode: Mode | undefined = q.mode === "light" || q.mode === "dark" ? q.mode : undefined, by = q.by === "models" ? "models" : "skills", sort = q.sort === "votes" ? "votes" : "rating", cut = q.cut === "model" ? "model" : "type", least = q.least === "tokens" ? "tokens" : "seconds";
  const now: Record<string, string | undefined> = { by: by === "models" ? by : undefined, type: type?.slug, mode, sort: sort === "votes" ? sort : undefined, cut: cut === "model" ? cut : undefined, least: least === "tokens" ? least : undefined };
  const href = (change: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...now, ...change }).filter((e): e is [string, string] => !!e[1])).toString();
    return p ? `/ranking?${p}` : "/ranking";
  };
  const seg = (label: string, items: [string, boolean, Record<string, string | undefined>][]): ReactNode => <div className="seg" role="group" aria-label={label}>{items.map(([name, on, to]) => <Link key={name} href={href(to)} scroll={false} aria-current={on ? "true" : undefined}>{name}</Link>)}</div>;

  const f = { typeId: type?.id, mode }, sk = by === "skills", pic = (type ? [type] : types).map((t) => t.slug);
  const shotFor = (list: [string, string][]) => list.flatMap(([s, m]) => pic.map((t) => b.shots[slot(s, m, t)])).find(Boolean);
  const rows = (sk
    ? (base ? rateSkills(skills.map((s) => s.id), base.id, f) : []).map((r) => { const s = skills.find((x) => x.id === r.id)!; return { ...r, name: s.name, by: s.baseline ? "The model on its own" : `by ${s.author}`, href: s.baseline ? null : `/skills/${s.slug}`, shot: shotFor(models.map((m) => [s.slug, m.slug])) }; })
    : rateModels(models.map((m) => m.id), f).map((r) => { const m = models.find((x) => x.id === r.id)!; return { ...r, name: m.name, by: m.maker ? `by ${m.maker}` : "", href: null, shot: shotFor(skills.map((s) => [s.slug, m.slug])) }; })
  ).sort((x, y) => (y.rating ?? -1e9) - (x.rating ?? -1e9));
  const real = rows.filter((r) => r.rating !== null && (!base || !sk || r.id !== base.id)), anyRated = real.length > 0;
  if (!anyRated && sk) rows.sort((x, y) => Number(x.id === base?.id) - Number(y.id === base?.id));
  const place = new Map(rows.filter((r) => r.rating !== null && anyRated).map((r, i) => [r.id, i + 1]));
  if (sort === "votes") rows.sort((x, y) => y.votes - x.votes);
  const ends = [1000, ...rows.flatMap((r) => (r.rating === null ? [] : [r.rating - r.margin, r.rating + r.margin]))], lo = Math.min(...ends) - 20, hi = Math.max(...ends) + 20, x = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(1)}%`;

  const cols = cut === "type" ? types.map((t) => ({ key: t.slug, name: t.name, f: { typeId: t.id, mode } })) : models.map((m) => ({ key: m.slug, name: m.name, f: { modelId: m.id, mode } }));
  const cells = base ? cols.map((c) => new Map(rateSkills(skills.map((s) => s.id), base.id, c.f).map((r) => [r.id, r]))) : [], heat = skills.filter((s) => !s.baseline), anyHeat = cells.some((c) => heat.some((s) => c.get(s.id)?.rating != null));
  const spent = costs(by, type?.id).filter((c) => c.pages).sort((p, r) => (p[least] ?? 1e15) - (r[least] ?? 1e15)), most = { seconds: Math.max(1, ...spent.map((c) => c.seconds ?? 0)), tokens: Math.max(1, ...spent.map((c) => c.tokens ?? 0)) };
  const nameOf = (id: number) => (sk ? skills : models).find((v) => v.id === id)!.name;
  const meter = (v: number | null, top: number, text: string) => <td>{v === null ? <span className="mut">Not recorded</span> : <div className="meter"><span className="num">{text}</span><i><b style={{ width: `${((v / top) * 100).toFixed(1)}%` }} /></i></div>}</td>;
  const sorter = (name: string, on: boolean, to: Record<string, string | undefined>) => <Link className="sort" href={href(to)} scroll={false} aria-current={on ? "true" : undefined}><Down />{name}</Link>;
  return (
    <>
      <section className="wrap page" style={{ paddingBottom: 72 }}>
        <div><h1>Which skills earn their install</h1><p className="sub">Ratings come from blind votes. Lift shows how far a skill beats the same model working without one.</p></div>
        {!anyRated && <div className="note between" style={{ alignItems: "center" }}><p>Nothing is rated yet{type || mode ? " for this choice" : ""}. A rating appears once a {sk ? "skill" : "model"} has {setting("min_votes")} blind votes.</p><Link className="btn primary small" href="/vote">Vote on a pair</Link></div>}
        <div className="card">
          <div className="card-head" style={{ padding: "16px 24px" }}>
            {seg("Rank by", [["Skills", sk, { by: undefined }], ["AI models", !sk, { by: "models" }]])}
            <div className="tools">
              <TypeSelect value={type?.slug ?? ""} options={[{ name: "All page types", value: "", href: href({ type: undefined }) }, ...types.map((t) => ({ name: t.name, value: t.slug, href: href({ type: t.slug }) }))]} />
              {seg("Count votes cast in", [["Both", !mode, { mode: undefined }], ["Light", mode === "light", { mode: "light" }], ["Dark", mode === "dark", { mode: "dark" }]])}
            </div>
          </div>
          <div className="scroll"><table className="table rank" style={{ minWidth: 980, tableLayout: "fixed" }}>
            <thead><tr><th scope="col" style={{ width: "7%" }}>Rank</th><th scope="col" style={{ width: "29%" }}>{sk ? "Skill" : "AI model"}</th><th scope="col" style={{ width: "32%" }}>Range we are 95% sure of</th><th scope="col" className="right" style={{ width: "12%" }}>{sorter("Rating", sort === "rating", { sort: undefined })}</th><th scope="col" className="right" style={{ width: "9%" }}>{sk ? "Lift" : "Margin"}</th><th scope="col" className="right" style={{ width: "11%" }}>{sorter("Votes", sort === "votes", { sort: "votes" })}</th></tr></thead>
            <tbody>{rows.map((r) => {
              const rated = r.rating !== null && anyRated, isBase = sk && r.id === base?.id;
              return (
                <tr key={r.id}>
                  <td className="mut num" style={{ fontSize: 17 }}>{place.get(r.id) ?? "\u2013"}</td>
                  <th scope="row" style={{ fontWeight: 400 }}><div className="tools" style={{ flexWrap: "nowrap", gap: 16 }}>
                    <div style={{ flex: "none", width: 88, borderRadius: 6, overflow: "hidden", boxShadow: "0 0 0 1px var(--line)" }}>{r.shot ? <PageShot shot={r.shot} alt="" only={mode} /> : <span className="none" />}</div>
                    <span style={{ lineHeight: 1.35 }}>{r.href ? <Link className="quiet" style={{ display: "block", fontSize: 17, fontWeight: 600, textDecoration: "none" }} href={r.href}>{r.name}</Link> : <span style={{ display: "block", fontSize: 17, fontWeight: 600 }}>{r.name}</span>}<span className="mut" style={{ fontSize: 15 }}>{r.by}</span></span>
                  </div></th>
                  <td style={{ padding: "0 28px 0 12px" }} title={rated ? `${r.name}: ${r.rating}, between ${r.rating! - r.margin} and ${r.rating! + r.margin}` : undefined}>{rated ? <div className="range"><i style={{ left: x(1000) }} /><b style={{ left: x(r.rating! - r.margin), width: `${((2 * r.margin) / (hi - lo)) * 100}%` }} /><u style={{ left: x(r.rating!) }} /></div> : <span className="mut" style={{ display: "flex", alignItems: "center", height: 80, fontSize: 15 }}>Not enough votes yet</span>}</td>
                  <td className="right num" style={{ fontSize: 17, fontWeight: 600 }}>{rated ? r.rating!.toLocaleString("en-US") : "\u2013"}</td>
                  <td className="right num" style={{ fontSize: 17 }}>{rated ? (sk ? (isBase ? "0" : signed(r.rating! - 1000)) : `\u00b1${r.margin}`) : "\u2013"}</td>
                  <td className="right num mut" style={{ fontSize: 17 }}>{r.votes.toLocaleString("en-US")}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </div>
        <p className="mut">{sk ? "The dashed line is the same model with no skill." : "The dashed line is the average of all the models."} If two ranges overlap, treat the order as undecided.</p>
      </section>
      {spent.length > 0 && (
        <section className="wrap" aria-labelledby="spent" style={{ paddingBottom: 72, display: "flex", flexDirection: "column", gap: 28 }}>
          <div><h2 id="spent">Time and tokens for one page</h2><p className="mut" style={{ marginTop: 8, maxWidth: 820 }}>The middle value of all pages {sk ? "each skill" : "each model"} made{type ? ` for ${type.name}` : ""}. Time runs from the prompt to the finished page, so a busy AI service makes it longer. Tokens count everything the model read and wrote, including text it read again.</p></div>
          <div className="card scroll"><table className="table spent" style={{ minWidth: 980, tableLayout: "fixed" }}>
            <thead><tr><th scope="col" style={{ width: "20%" }}>{sk ? "Skill" : "AI model"}</th><th scope="col">{sorter("Time", least === "seconds", { least: undefined })}</th><th scope="col">{sorter("Tokens used", least === "tokens", { least: "tokens" })}</th><th scope="col" className="right" style={{ width: "13%" }}>Tokens written</th>{sk && <th scope="col" className="right" style={{ width: "17%" }}>Against no skill</th>}<th scope="col" className="right" style={{ width: "8%" }}>Pages</th></tr></thead>
            <tbody>{spent.map((c) => (
              <tr key={c.id}>
                <th scope="row">{nameOf(c.id)}</th>
                {meter(c.seconds, most.seconds, clock(c.seconds ?? 0))}
                {meter(c.tokens, most.tokens, many(c.tokens ?? 0))}
                <td className="right num">{c.written === null ? "\u2013" : many(c.written)}</td>
                {sk && <td className="right num">{c.id === base?.id ? <span className="mut">Baseline</span> : c.slower && c.heavier ? <>{times(c.slower)} time<br />{times(c.heavier)} tokens</> : "\u2013"}</td>}
                <td className="right num mut">{c.pages}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
      <section className="band"><div className="wrap page" style={{ paddingTop: 72 }}>
        <div className="between"><div><h2>Where each skill helps, and where it hurts</h2><p className="mut" style={{ marginTop: 8 }}>Points of lift over the same model with no skill. Darker blue means more lift. Orange means the skill made the result worse.</p></div>{seg("Columns", [["By page type", cut === "type", { cut: undefined }], ["By AI model", cut === "model", { cut: "model" }]])}</div>
        {anyHeat ? (
          <div className="card scroll"><table className="table heat" style={{ minWidth: 1000, tableLayout: "fixed" }}>
            <thead><tr><th scope="col" style={{ width: "17%" }}>Skill</th>{cols.map((c) => <th key={c.key} scope="col" style={{ padding: "11px 8px", textAlign: "center" }}>{c.name}</th>)}</tr></thead>
            <tbody>{heat.map((s) => <tr key={s.id}><th scope="row">{s.name}</th>{cols.map((c, i) => { const r = cells[i].get(s.id); return r?.rating != null ? <td key={c.key} title={`${s.name}, ${c.name}: ${r.votes} votes`} style={tint(r.rating - 1000)}>{signed(r.rating - 1000)}</td> : <td key={c.key} className="empty" title={`${r?.votes ?? 0} votes so far`}><span className="sr">Not enough votes</span><span aria-hidden>&ndash;</span></td>; })}</tr>)}</tbody>
          </table></div>
        ) : <p className="note">This map fills in as votes come in. Each square needs {setting("min_votes")} votes.</p>}
      </div></section>
    </>
  );
}
