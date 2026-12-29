import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Down } from "@/components/icons";
import { RankTable } from "@/components/rank";
import { TypeSelect } from "@/components/type-select";
import { setting } from "@/lib/db";
import { activeModels, activeTypes, costs, testedSkills } from "@/lib/queries";
import { rateSkills } from "@/lib/rating";
import { standings } from "@/lib/standings";
import { signed, type Mode } from "@/lib/types";
import { clock, many, times } from "@/lib/usage";

export const metadata: Metadata = { title: "Ranking" };

type Change = Record<string, string | undefined>;
/** Six shades of grey, one for every 30 points of lift. Stripes stand for less than nothing. */
const shade = (v: number) => (v < 0 ? "less" : `h${Math.min(5, Math.floor(v / 30))}`);

export default async function Ranking({ searchParams }: PageProps<"/ranking">) {
  const q = await searchParams, types = activeTypes(), models = activeModels(), skills = testedSkills(), base = skills.find((s) => s.baseline), need = Number(setting("min_votes")) || 20;
  const type = types.find((t) => t.slug === q.type), mode: Mode | undefined = q.mode === "light" || q.mode === "dark" ? q.mode : undefined, by = q.by === "models" ? "models" : "skills", sk = by === "skills", cut = q.cut === "model" ? "model" : "type", least = q.least === "tokens" ? "tokens" : "seconds", byVotes = q.sort === "votes";
  const now: Change = { by: sk ? undefined : by, type: type?.slug, mode, sort: byVotes ? "votes" : undefined, cut: cut === "model" ? cut : undefined, least: least === "tokens" ? least : undefined };
  const href = (change: Change) => {
    const p = new URLSearchParams(Object.entries({ ...now, ...change }).filter((e): e is [string, string] => !!e[1])).toString();
    return p ? `/ranking?${p}` : "/ranking";
  };
  const seg = (label: string, items: [string, boolean, Change][]): ReactNode => <div className="seg" role="group" aria-label={label}>{items.map(([name, on, to]) => <Link key={name} href={href(to)} scroll={false} aria-current={on ? "true" : undefined}>{name}</Link>)}</div>;
  const sorter = (name: string, on: boolean, to: Change) => <Link className="sort" href={href(to)} scroll={false} aria-current={on ? "true" : undefined}><Down />{name}</Link>;

  const { rows, rated } = standings(by, type, mode), filtered = !sk || !!type || !!mode;
  if (byVotes) rows.sort((x, y) => y.votes - x.votes);
  const cols = cut === "type" ? types.map((t) => ({ key: t.slug, name: t.name.replace(/ page$/, ""), f: { typeId: t.id, mode } })) : models.map((m) => ({ key: m.slug, name: m.name, f: { modelId: m.id, mode } }));
  const cells = base ? cols.map((c) => new Map(rateSkills(skills.map((s) => s.id), base.id, c.f).map((r) => [r.id, r]))) : [], heat = skills.filter((s) => !s.baseline), anyHeat = cells.some((c) => heat.some((s) => c.get(s.id)?.rating != null));
  const spent = costs(by, type?.id).filter((c) => c.pages).sort((p, r) => (p[least] ?? 1e15) - (r[least] ?? 1e15)), most = { seconds: Math.max(1, ...spent.map((c) => c.seconds ?? 0)), tokens: Math.max(1, ...spent.map((c) => c.tokens ?? 0)) };
  const pages = [...new Set(spent.map((c) => c.pages))], what = sk ? "skill" : "AI model";
  const meter = (v: number | null, top: number, text: string) => <td>{v === null ? <span className="mut">Not recorded</span> : <div className="meter num"><span>{text}</span><i aria-hidden><b style={{ width: `${((v / top) * 100).toFixed(1)}%` }} /></i></div>}</td>;
  return (
    <>
      <section className="wrap page">
        <div className="between"><div><h1>Which skills earn their install</h1><p className="lead">Ratings come from blind votes. Lift shows how far a skill beats the same model working without one.</p></div>{!rated && <Link className="btn primary" href="/vote">Vote on a pair</Link>}</div>
        {(rated || filtered) && (
          <div className="filters">
            {seg("Rank by", [["Skills", sk, { by: undefined }], ["AI models", !sk, { by: "models" }]])}
            <div className="tools">
              <TypeSelect value={type?.slug ?? ""} options={[{ name: "All page types", value: "", href: href({ type: undefined }) }, ...types.map((t) => ({ name: t.name, value: t.slug, href: href({ type: t.slug }) }))]} />
              {seg("Count votes cast in", [["Both", !mode, { mode: undefined }], ["Light", mode === "light", { mode: "light" }], ["Dark", mode === "dark", { mode: "dark" }]])}
            </div>
          </div>
        )}
        {!rated && <div className="soon-top"><h2>The first ratings appear at {need} votes</h2><p className="lead">Until then the order below shows votes{type || mode ? " for this choice" : ""}, not quality.</p></div>}
        <RankTable rows={rows} rated={rated} need={need} by={by} only={mode} heads={{ rating: sorter("Rating", !byVotes, { sort: undefined }), votes: sorter("Votes", byVotes, { sort: "votes" }) }} />
      </section>
      {spent.length > 0 && (
        <section className="soft" aria-labelledby="cost"><div className="wrap part">
          <h2 id="cost">{sk ? "What a skill costs for one page" : "What one page costs on each AI model"}</h2>
          <p className="lead">The middle value of {pages.length === 1 ? `the ${pages[0] === 1 ? "one page" : `${pages[0]} pages`}` : "all the pages"} each {what} made{type ? ` for the prompt “${type.prompt}”` : ""}. Time runs from the prompt to the finished page. Tokens count everything the model read and wrote, including text it read again.</p>
          <div className="scroll"><table className="table spent" style={{ minWidth: sk ? 940 : 760 }}>
            <thead><tr><th scope="col" style={{ width: "18%" }}>{sk ? "Skill" : "AI model"}</th><th scope="col">{sorter("Time", least === "seconds", { least: undefined })}</th><th scope="col">{sorter("Tokens used", least === "tokens", { least: "tokens" })}</th>{sk && <th scope="col" className="right" style={{ width: "20%" }}>Against no skill</th>}</tr></thead>
            <tbody>{spent.map((c) => (
              <tr key={c.id} className={sk && c.id === base?.id ? "base" : ""}>
                <th scope="row">{(sk ? skills : models).find((v) => v.id === c.id)!.name}</th>
                {meter(c.seconds, most.seconds, clock(c.seconds ?? 0))}
                {meter(c.tokens, most.tokens, many(c.tokens ?? 0))}
                {sk && <td className="right num">{c.id === base?.id ? "Baseline" : c.slower && c.heavier ? `${times(c.slower)} time, ${times(c.heavier)} tokens` : "\u2013"}</td>}
              </tr>
            ))}</tbody>
          </table></div>
        </div></section>
      )}
      <section aria-labelledby="map"><div className="wrap part">
        <div className="between"><div><h2 id="map">Where each skill helps, and where it hurts</h2><p className="lead">{anyHeat ? "Points of lift over no skill. The stronger the shade, the more lift. Stripes mean the skill made the result worse." : `This map shows lift for every page type and AI model. It fills in as votes come in, and each square needs ${need}.`}</p></div>{anyHeat && seg("Columns", [["By page type", cut === "type", { cut: undefined }], ["By AI model", cut === "model", { cut: "model" }]])}</div>
        {anyHeat && (
          <div className="scroll"><table className="heat" style={{ minWidth: 980 }}>
            <thead><tr><th scope="col" style={{ width: "16%" }}>Skill</th>{cols.map((c) => <th key={c.key} scope="col">{c.name}</th>)}</tr></thead>
            <tbody>{heat.map((s) => <tr key={s.id}><th scope="row">{s.name}</th>{cols.map((c, i) => { const r = cells[i].get(s.id); return r?.rating != null ? <td key={c.key} className={shade(r.rating - 1000)} title={`${s.name}, ${c.name}: ${r.votes} votes`}>{signed(r.rating - 1000)}</td> : <td key={c.key} className="empty">{r?.votes ?? 0} of {need}</td>; })}</tr>)}</tbody>
          </table></div>
        )}
      </div></section>
    </>
  );
}
