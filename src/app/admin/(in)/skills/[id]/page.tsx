import Link from "next/link";
import { notFound } from "next/navigation";
import { ActForm, Do } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Skill } from "@/lib/types";
import { deleteSkill, saveSkill } from "../../../actions";

export default async function EditSkill({ params, searchParams }: PageProps<"/admin/skills/[id]">) {
  await requireAdmin();
  const { id } = await params, link = (await searchParams).url, fresh = id === "new", s = fresh ? undefined : (db().prepare("SELECT * FROM skills WHERE id = ?").get(Number(id)) as Skill | undefined);
  if (!fresh && !s) notFound();
  const url = typeof link === "string" && link.startsWith("https://github.com/") ? link : "", field = (name: keyof Skill, label: string, wide = false, hint?: string) => <label className={`label ${wide ? "wide" : ""}`}>{label}<input className="field" name={name} defaultValue={String(s?.[name] ?? "")} placeholder={hint} /></label>;
  return (
    <>
      <nav className="crumb" aria-label="Breadcrumb" style={{ minHeight: 0 }}><Link className="quiet" href="/admin/skills">Skills</Link><span aria-hidden>/</span><span>{s?.name ?? "New skill"}</span></nav>
      <h1>{s?.name ?? "Add a skill"}</h1>
      <div className="card"><ActForm action={saveSkill} label="Save skill">
        <input type="hidden" name="id" value={s?.id ?? ""} />
        <label className="label">Name<input className="field" name="name" required maxLength={80} defaultValue={s?.name} /></label>
        {field("author", "Author")}
        <label className="label wide">What it does, in one sentence<textarea className="field" name="summary" maxLength={400} defaultValue={s?.summary} /></label>
        <label className="label wide">Source link<input className="field" type="url" name="repo_url" defaultValue={s?.repo_url || url} placeholder="https://github.com/" /></label>
        {field("source_ref", "Tested version (commit)")}
        {field("license", "Licence")}
        <label className="label wide">Install command<textarea className="field" style={{ fontFamily: "var(--mono)", fontSize: 15 }} name="install_cmd" maxLength={600} defaultValue={s?.install_cmd} /></label>
        <label className="label wide">Note about the files<textarea className="field" name="files_note" maxLength={600} defaultValue={s?.files_note} /></label>
        <label className="label">Status<select className="field" name="status" defaultValue={s?.status ?? "waiting"}><option value="tested">On show</option><option value="waiting">Waiting for a test</option><option value="hidden">Hidden</option></select></label>
        <label className="label">Safety check<select className="field" name="safety" defaultValue={s?.safety ?? "pending"}><option value="pending">Not checked yet</option><option value="passed">Passed</option><option value="failed">Failed</option></select></label>
        <label className="label wide">What the safety check found<textarea className="field" name="safety_note" maxLength={2000} defaultValue={s?.safety_note} /></label>
        {field("slug", "Address on the site", false, "Made from the name if left empty")}
        <label className="label">Order in lists<input className="field" type="number" name="sort" defaultValue={s?.sort ?? 100} /></label>
      </ActForm></div>
      {s && !s.baseline && <div className="note between" style={{ alignItems: "center" }}><p>Deleting a skill also deletes its pages and their votes.</p><Do className="btn small danger" sure="Yes, delete everything" run={deleteSkill.bind(null, s.id)}>Delete this skill</Do></div>}
    </>
  );
}
