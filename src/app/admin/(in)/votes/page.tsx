import Link from "next/link";
import { Do } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { setVoteRemoved, setVoterRemoved } from "../../actions";

type Row = { id: number; choice: "a" | "b" | "tie" | "bad"; mode: string; voter: string; ip: string; removed: number; pending: number; x_name: string | null; person: number | null; created_at: number; type: string; a: string; b: string };
type Top = { ip: string; n: number; voters: number; off: number };
const SIZE = 100;

export default async function Votes({ searchParams }: PageProps<"/admin/votes">) {
  await requireAdmin();
  const q = await searchParams, ip = typeof q.from === "string" ? q.from : "", person = Math.trunc(Number(q.person)) || 0, page = Math.max(1, Math.trunc(Number(q.page)) || 1), some = ip !== "" || person > 0;
  const where = ip ? "WHERE v.ip = @ip" : person ? "WHERE pb.person_id = @person" : "", args = ip ? { ip } : person ? { person } : {}, who = "LEFT JOIN people_browsers pb ON pb.browser = v.voter LEFT JOIN people p ON p.id = pb.person_id";
  const total = (db().prepare(`SELECT COUNT(*) n FROM votes v ${who} ${where}`).get(args) as { n: number }).n;
  const rows = db().prepare(
    `SELECT v.*, t.name type, ka.name || ' on ' || ma.name a, kb.name || ' on ' || mb.name b, p.x_name, p.id person FROM votes v ${who} JOIN page_types t ON t.id = v.type_id
     JOIN outputs oa ON oa.id = v.a_id JOIN skills ka ON ka.id = oa.skill_id JOIN models ma ON ma.id = oa.model_id
     JOIN outputs ob ON ob.id = v.b_id JOIN skills kb ON kb.id = ob.skill_id JOIN models mb ON mb.id = ob.model_id ${where} ORDER BY v.id DESC LIMIT ${SIZE} OFFSET ${(page - 1) * SIZE}`,
  ).all(args) as Row[];
  const name = person ? (db().prepare("SELECT x_name FROM people WHERE id = ?").get(person) as { x_name: string } | undefined)?.x_name : undefined;
  const top = db().prepare("SELECT ip, COUNT(*) n, COUNT(DISTINCT voter) voters, SUM(removed) off FROM votes GROUP BY ip ORDER BY n DESC LIMIT 5").all() as Top[];
  const said = (v: Row) => ({ a: v.a, b: v.b, tie: "Tie", bad: "Both are bad" })[v.choice], link = (p: number) => `/admin/votes?${new URLSearchParams({ ...(ip && { from: ip }), ...(person && { person: String(person) }), page: String(p) })}`;
  return (
    <>
      <div><h1>Votes</h1><p className="sub">Removed votes stop counting right away. You can bring them back at any time.</p></div>
      {top.length > 0 && !some && (
        <section className="stack" style={{ gap: 14 }}><div><h2>Busiest addresses</h2><p className="mut">Addresses are scrambled, so you can spot one that votes too much without seeing who it is.</p></div>
          <div className="card scroll"><table className="table" style={{ minWidth: 640 }}><thead><tr><th scope="col">Address code</th><th scope="col" className="right">Votes</th><th scope="col" className="right">Browsers</th><th scope="col" className="right">Removed</th><th scope="col" className="right">Action</th></tr></thead>
            <tbody>{top.map((t) => <tr key={t.ip}><th scope="row"><Link className="text" style={{ fontFamily: "var(--mono)" }} href={`/admin/votes?from=${encodeURIComponent(t.ip)}`}>{t.ip.slice(0, 8)}</Link></th><td className="right num">{t.n}</td><td className="right num">{t.voters}</td><td className="right num">{t.off}</td><td className="right">{t.off < t.n ? <Do className="text danger" sure={`Remove all ${t.n}?`} run={setVoterRemoved.bind(null, "ip", t.ip, true)}>Remove all</Do> : <Do run={setVoterRemoved.bind(null, "ip", t.ip, false)}>Bring back</Do>}</td></tr>)}</tbody></table></div>
        </section>
      )}
      <section className="stack" style={{ gap: 14 }}>
        <div className="between"><h2>{ip ? `Votes from ${ip.slice(0, 8)}` : person ? `Votes by ${name ? `@${name}` : "a voter who was deleted"}` : "Latest votes"} <span className="mut num" style={{ fontWeight: 400 }}>{total.toLocaleString("en-US")}</span></h2>{some && <Link className="btn small" href="/admin/votes">Show everyone</Link>}</div>
        {rows.length ? <div className="card scroll"><table className="table" style={{ minWidth: 1080 }}>
          <thead><tr><th scope="col" style={{ width: 170 }}>When (UTC)</th><th scope="col">Page type</th><th scope="col">A</th><th scope="col">B</th><th scope="col">Picked</th><th scope="col">Voter</th><th scope="col" className="right">Action</th></tr></thead>
          <tbody>{rows.map((v) => <tr key={v.id} style={v.removed ? { opacity: 0.55 } : undefined}><td className="num mut" style={{ whiteSpace: "nowrap" }}>{new Date(v.created_at).toISOString().slice(0, 16).replace("T", " ")}</td><td>{v.type}, {v.mode}</td><td>{v.a}</td><td>{v.b}</td><td style={{ fontWeight: 600 }}>{said(v)}</td><td>{v.x_name ? <Link className="text" style={{ fontSize: 15 }} href={`/admin/votes?person=${v.person}`}>@{v.x_name}</Link> : <span className="mut">{v.pending ? "Waits for details" : "Not given"}</span>}</td><td className="right">{v.removed ? <Do run={setVoteRemoved.bind(null, v.id, false)}>Bring back</Do> : <Do className="text danger" run={setVoteRemoved.bind(null, v.id, true)}>Remove</Do>}</td></tr>)}</tbody>
        </table></div> : <p className="note">No votes yet.</p>}
        {total > SIZE && <div className="tools">{page > 1 && <Link className="btn small" href={link(page - 1)}>Newer</Link>}{page * SIZE < total && <Link className="btn small" href={link(page + 1)}>Older</Link>}</div>}
      </section>
    </>
  );
}
