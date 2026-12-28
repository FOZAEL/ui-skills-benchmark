import Link from "next/link";
import { ActForm, Do } from "@/components/admin-ui";
import { PageShot } from "@/components/shot";
import { UseTag } from "@/components/usage";
import { requireAdmin } from "@/lib/auth";
import { currentOutputs, listModels, listSkills, listTypes } from "@/lib/queries";
import { parseUsage } from "@/lib/usage";
import { deletePage, setPageState, uploadPage } from "../../actions";

export default async function Pages({ searchParams }: PageProps<"/admin/pages">) {
  await requireAdmin();
  const q = await searchParams, skills = listSkills(), models = listModels(), types = listTypes(), skill = skills.find((s) => s.slug === q.skill) ?? skills[0];
  if (!skill || !models.length || !types.length) return <><h1>Pages</h1><p className="note">Add at least one skill, one AI model and one page type first.</p></>;
  const outs = new Map(currentOutputs().filter((o) => o.skill_id === skill.id).map((o) => [`${o.type_id}/${o.model_id}`, o]));
  const cols = { display: "grid", gridTemplateColumns: `170px repeat(${models.length}, minmax(0, 1fr))`, gap: 20 };
  return (
    <>
      <div><h1>Pages</h1><p className="sub">Hidden pages stay here but leave the site, and their votes stop counting.</p></div>
      <nav className="tools" aria-label="Skill" style={{ gap: 8 }}>{skills.map((s) => <Link key={s.id} className={`btn small ${s.id === skill.id ? "on" : ""}`} aria-current={s.id === skill.id ? "true" : undefined} href={`/admin/pages?skill=${s.slug}`}>{s.name}</Link>)}</nav>
      <div className="card scroll"><div style={{ minWidth: 220 + models.length * 200 }}>
        <div className="grid-head" style={cols}><span>Page type</span>{models.map((m) => <span key={m.id}>{m.name}</span>)}</div>
        {types.map((t) => (
          <div key={t.id} className="row" style={{ ...cols, padding: "18px 24px" }}>
            <h3>{t.name}</h3>
            {models.map((m) => {
              const o = outs.get(`${t.id}/${m.id}`);
              if (!o) return <div key={m.id} className="none">Not made yet</div>;
              const live = o.state === "live", use = parseUsage(o.meta_json), what = `${t.name} by ${m.name}`;
              return (
                <div key={m.id} className={`slot ${live ? "" : "off"}`}>
                  <div style={{ borderRadius: 8, overflow: "hidden", boxShadow: "0 0 0 1px var(--line)" }}><PageShot shot={{ id: o.id, thumbs: !!o.thumbs }} alt={what} /></div>
                  {use ? <UseTag use={use} /> : <span className="mut" style={{ fontSize: 14 }}>No time or tokens saved</span>}
                  <div className="slot-acts">
                    <Do label={`${live ? "Hide" : "Show"} ${what}`} run={setPageState.bind(null, o.id, live ? "hidden" : "live")}>{live ? "Hide" : "Show"}</Do>
                    <Do className="text danger" label={`Delete ${what}`} sure="Delete it and its votes?" run={deletePage.bind(null, o.id)}>Delete</Do>
                    {!live && <span className="mut" style={{ padding: "4px 0" }}>Hidden</span>}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div></div>
      <section className="card">
        <div className="card-head"><div><h2>Add or replace one page</h2><p className="mut">Upload a single HTML file with its styles and scripts inside. To add many pages at once, <Link href="/admin/data">import a results file</Link>.</p></div></div>
        <ActForm key={skill.id} action={uploadPage} label="Upload page" busy="Uploading">
          <label className="label">Skill<select className="field" name="skill" defaultValue={skill.id}>{skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="label">AI model<select className="field" name="model">{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label className="label">Page type<select className="field" name="type">{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="label">HTML file, up to 6 MB<input className="field" style={{ paddingTop: 11 }} type="file" name="html" accept=".html,text/html" required /></label>
          <label className="label">Time to make it, in seconds<input className="field" type="number" name="seconds" min={0} step="any" placeholder="Optional" /></label>
          <label className="label">Tokens used<input className="field" type="number" name="tokens" min={0} placeholder="Optional" /></label>
        </ActForm>
      </section>
    </>
  );
}
