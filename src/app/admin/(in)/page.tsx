import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db, setting } from "@/lib/db";
import { activeModels, activeTypes, currentOutputs, listSkills } from "@/lib/queries";

const n = (sql: string) => (db().prepare(sql).get() as { n: number }).n;

export default async function Overview() {
  await requireAdmin();
  const models = activeModels(), types = activeTypes(), skills = listSkills().filter((s) => s.status === "tested"), outs = currentOutputs().filter((o) => o.state === "live" && types.some((t) => t.id === o.type_id));
  const made = (skill: number, model: number) => outs.filter((o) => o.skill_id === skill && o.model_id === model).length;
  const facts = [["Pages on show", outs.length], ["Votes counted", n("SELECT COUNT(*) n FROM votes WHERE removed = 0 AND pending = 0")], ["People who voted", n("SELECT COUNT(DISTINCT COALESCE(CAST(b.person_id AS TEXT), v.voter)) n FROM votes v LEFT JOIN people_browsers b ON b.browser = v.voter WHERE v.removed = 0 AND v.pending = 0")], ["New suggestions", n("SELECT COUNT(*) n FROM suggestions WHERE status = 'new'")]] as const;
  return (
    <>
      <div><h1>Overview</h1><p className="sub">Voting is {setting("voting")}. <Link href="/admin/settings">Change it in Settings</Link>.</p></div>
      <dl className="card quad">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v.toLocaleString("en-US")}</dd></div>)}</dl>
      <section className="stack" style={{ gap: 14 }}>
        <div><h2>Pages made so far</h2><p className="mut">Each skill needs {types.length} pages on every model.</p></div>
        <div className="card scroll"><table className="table" style={{ minWidth: 640 }}>
          <thead><tr><th scope="col">Skill</th>{models.map((m) => <th key={m.id} scope="col">{m.name}</th>)}<th scope="col" className="right">Open</th></tr></thead>
          <tbody>{skills.map((s) => <tr key={s.id}><th scope="row">{s.name}</th>{models.map((m) => { const k = made(s.id, m.id); return <td key={m.id} className="num"><span className={`tag ${k >= types.length ? "good" : ""}`}>{k} of {types.length}</span></td>; })}<td className="right"><Link className="text" href={`/admin/pages?skill=${s.slug}`}>See pages</Link></td></tr>)}</tbody>
        </table></div>
        {!skills.length && <p className="note">No skill is on show yet. <Link href="/admin/data">Import a results file</Link> or <Link href="/admin/skills">add a skill</Link>.</p>}
      </section>
    </>
  );
}
