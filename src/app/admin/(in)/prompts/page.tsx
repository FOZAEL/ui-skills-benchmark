import { ActForm, Do } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { listTypes } from "@/lib/queries";
import type { PageType } from "@/lib/types";
import { deleteType, saveType } from "../../actions";

function Fields({ t }: { t?: PageType }) {
  return (
    <>
      <input type="hidden" name="id" value={t?.id ?? ""} />
      <label className="label">Name<input className="field" name="name" required maxLength={60} defaultValue={t?.name} /></label>
      <label className="label">Order in tables<input className="field" type="number" name="sort" defaultValue={t?.sort ?? 100} /></label>
      <label className="label wide">Prompt<textarea className="field" name="prompt" required maxLength={4000} defaultValue={t?.prompt} /></label>
      <input type="hidden" name="slug" value={t?.slug ?? ""} />
      <label className="tools wide" style={{ gap: 10 }}><input type="checkbox" name="active" defaultChecked={t ? !!t.active : true} style={{ width: 18, height: 18 }} />Show on the site</label>
    </>
  );
}

export default async function Prompts() {
  await requireAdmin();
  return (
    <>
      <div><h1>Page types and prompts</h1><p className="sub">Every skill gets each prompt once per model. Changing a prompt does not change pages that are already made, so make those again.</p></div>
      {listTypes().map((t) => (
        <section key={t.id} className="card" aria-label={t.name}>
          <div className="card-head" style={{ padding: "14px 24px" }}><h2>{t.name}</h2><Do className="text danger" sure="Delete it with all its pages?" run={deleteType.bind(null, t.id)}>Delete</Do></div>
          <ActForm action={saveType} label="Save"><Fields t={t} /></ActForm>
        </section>
      ))}
      <section className="card" aria-label="Add a page type"><div className="card-head" style={{ padding: "14px 24px" }}><h2>Add a page type</h2></div><ActForm key={listTypes().length} action={saveType} label="Add page type"><Fields /></ActForm></section>
    </>
  );
}
