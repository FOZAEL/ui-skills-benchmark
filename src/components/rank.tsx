import Link from "next/link";
import type { ReactNode } from "react";
import type { Standing } from "@/lib/standings";
import { signed, type Mode } from "@/lib/types";
import { By, ModelLogo } from "./names";
import { PageShot } from "./shot";

const Who = ({ r, only }: { r: Standing; only?: Mode }) => (
  <th scope="row" role="rowheader"><span className="who">
    <span className="thumb">{r.shot ? <PageShot shot={r.shot} alt="" only={only} /> : <span className="none" />}</span>
    <span className="name">{r.href ? <Link href={r.href}>{r.name}</Link> : <b>{r.name}</b>}{r.maker !== undefined ? r.maker && <span className="by"><ModelLogo maker={r.maker} /><span>by {r.maker}</span></span> : <By who={r} />}</span>
  </span></th>
);

/** Before anything is rated: how far each one is from its first rating. On a phone the rows stop being table rows, so the roles are written out. */
function Progress({ rows, need, what, only }: { rows: Standing[]; need: number; what: string; only?: Mode }) {
  return (
    <table className="table rank soon" role="table">
      <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">{what}</th><th scope="col" role="columnheader">Blind votes so far</th><th scope="col" role="columnheader" className="right">Votes</th></tr></thead>
      <tbody role="rowgroup">{rows.map((r) => (
        <tr key={r.id} role="row">
          <Who r={r} only={only} />
          <td role="cell"><Blocks n={r.votes} of={need} /></td>
          <td role="cell" className="right num"><b className="count">{r.votes.toLocaleString("en-US")}</b> of {need}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
/** One block for each vote that is needed, or a plain bar when there would be too many to count. */
const Blocks = ({ n, of }: { n: number; of: number }) => of > 40
  ? <span className="blocks one" aria-hidden><i style={{ width: `${Math.min(100, (n / of) * 100)}%` }} /></span>
  : <span className="blocks" aria-hidden style={{ gridTemplateColumns: `repeat(${of}, minmax(0, 1fr))` }}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</span>;

/** The ranking. `heads` lets a page turn the two number columns into links that sort. */
export function RankTable({ rows, rated, need, by = "skills", only, heads = {} }: { rows: Standing[]; rated: boolean; need: number; by?: "skills" | "models"; only?: Mode; heads?: { rating?: ReactNode; votes?: ReactNode } }) {
  const sk = by === "skills", what = sk ? "Skill" : "AI model";
  if (!rated) return <div className="scroll"><Progress rows={rows} need={need} what={what} only={only} /></div>;
  const ends = [1000, ...rows.flatMap((r) => (r.rating === null ? [] : [r.rating - r.margin, r.rating + r.margin]))], pad = Math.max(10, (Math.max(...ends) - Math.min(...ends)) * 0.06), lo = Math.min(...ends) - pad, hi = Math.max(...ends) + pad, x = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(1)}%`;
  return (
    <>
      <div className="scroll" role="region" aria-label="Ranking" tabIndex={0}><table className="table rank" style={{ minWidth: 980 }}>
        <thead><tr><th scope="col" style={{ width: "6%" }}>Rank</th><th scope="col" style={{ width: "28%" }}>{what}</th><th scope="col" style={{ width: "38%" }}>Range we are 95% sure of</th><th scope="col" className="right" style={{ width: "11%" }}>{sk ? "Lift" : "Margin"}</th><th scope="col" className="right" style={{ width: "9%" }}>{heads.rating ?? "Rating"}</th><th scope="col" className="right" style={{ width: "8%" }}>{heads.votes ?? "Votes"}</th></tr></thead>
        <tbody>{rows.map((r) => {
          const v = r.rating;
          return (
            <tr key={r.id}>
              <td className="big num">{r.place ?? "\u2013"}</td>
              <Who r={r} only={only} />
              <td className="range-cell">{v === null
                ? <span className="range"><i style={{ left: x(1000) }} /><em>{r.votes} of {need} votes to a rating</em></span>
                : <span className="range" role="img" aria-label={r.baseline ? "The starting point, no skill" : `Between ${(v - r.margin).toLocaleString("en-US")} and ${(v + r.margin).toLocaleString("en-US")}`}><i style={{ left: x(1000) }} />{r.margin > 0 && <b style={{ left: x(v - r.margin), width: `${((2 * r.margin) / (hi - lo)) * 100}%` }} />}<u style={{ left: x(v) }} /></span>}</td>
              <td className="right num big">{v === null ? "\u2013" : sk ? signed(v - 1000) : `\u00b1${r.margin}`}</td>
              <td className="right num">{v === null ? "\u2013" : v.toLocaleString("en-US")}</td>
              <td className="right num mut">{r.votes.toLocaleString("en-US")}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      <p className="mut under">{sk ? "The upright line is the same model with no skill." : "The upright line is the average of all the models."} If two ranges overlap, treat the order as undecided.</p>
    </>
  );
}
