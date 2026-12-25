import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { listSkills } from "@/lib/queries";

const STATUS = { tested: "On show", waiting: "Waiting for a test", hidden: "Hidden" }, SAFETY = { passed: "Passed", pending: "Not checked", failed: "Failed" };

export default async function Skills() {
  await requireAdmin();
  const asks = new Map((db().prepare("SELECT skill_id, COUNT(*) n FROM requests GROUP BY skill_id").all() as { skill_id: number; n: number }[]).map((r) => [r.skill_id, r.n]));
  return (
    <>
      <div className="between"><div><h1>Skills</h1><p className="sub">Only skills that passed their safety check can be shown as tested.</p></div><Link className="btn primary" href="/admin/skills/new">Add a skill</Link></div>
      <div className="card scroll"><table className="table" style={{ minWidth: 760 }}>
        <thead><tr><th scope="col">Skill</th><th scope="col">Status</th><th scope="col">Safety check</th><th scope="col" className="right">Test requests</th><th scope="col" className="right">Edit</th></tr></thead>
        <tbody>{listSkills().map((s) => <tr key={s.id}><th scope="row">{s.name}<span className="mut" style={{ display: "block", fontWeight: 400, fontSize: 15 }}>{s.baseline ? "The comparison every skill has to beat" : s.author && `by ${s.author}`}</span></th><td>{STATUS[s.status]}</td><td>{s.baseline ? "" : <span className={`tag ${s.safety === "passed" ? "good" : s.safety === "failed" ? "bad" : ""}`}>{SAFETY[s.safety]}</span>}</td><td className="right num">{asks.get(s.id) ?? 0}</td><td className="right"><Link className="text" aria-label={`Edit ${s.name}`} href={`/admin/skills/${s.id}`}>Edit</Link></td></tr>)}</tbody>
      </table></div>
    </>
  );
}
