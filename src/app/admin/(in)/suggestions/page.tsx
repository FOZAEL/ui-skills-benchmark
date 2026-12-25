import Link from "next/link";
import { Do } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { setSuggestion } from "../../actions";

type Row = { id: number; url: string; status: "new" | "accepted" | "rejected"; created_at: number };
const NAME = { new: "New", accepted: "Accepted", rejected: "Turned down" };

export default async function Suggestions() {
  await requireAdmin();
  const rows = db().prepare("SELECT id, url, status, created_at FROM suggestions ORDER BY status <> 'new', id DESC LIMIT 300").all() as Row[];
  return (
    <>
      <div><h1>Suggestions</h1><p className="sub">Links that visitors sent. Read a skill for hidden instructions before you run it anywhere.</p></div>
      {rows.length ? <div className="card scroll"><table className="table" style={{ minWidth: 760 }}>
        <thead><tr><th scope="col">Link</th><th scope="col">Sent</th><th scope="col">Status</th><th scope="col" className="right">Action</th></tr></thead>
        <tbody>{rows.map((s) => <tr key={s.id}><th scope="row" style={{ fontWeight: 500, overflowWrap: "anywhere" }}><a className="quiet" style={{ textDecoration: "none" }} href={s.url} target="_blank" rel="noreferrer nofollow">{s.url.replace("https://github.com/", "")}</a></th><td className="num mut">{new Date(s.created_at).toISOString().slice(0, 10)}</td><td>{NAME[s.status]}</td><td className="right"><span className="slot-acts" style={{ justifyContent: "flex-end" }}><Link className="text" href={`/admin/skills/new?url=${encodeURIComponent(s.url)}`}>Add as a skill</Link>{s.status === "new" ? <><Do run={setSuggestion.bind(null, s.id, "accepted")}>Accept</Do><Do className="text danger" run={setSuggestion.bind(null, s.id, "rejected")}>Turn down</Do></> : <Do run={setSuggestion.bind(null, s.id, "new")}>Reopen</Do>}</span></td></tr>)}</tbody>
      </table></div> : <p className="note">No suggestions yet. Visitors can send a GitHub link from the Skills page.</p>}
    </>
  );
}
