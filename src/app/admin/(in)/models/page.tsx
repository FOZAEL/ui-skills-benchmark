import { ActForm, Do } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { listModels } from "@/lib/queries";
import type { Model } from "@/lib/types";
import { deleteModel, saveModel } from "../../actions";

function Fields({ m }: { m?: Model }) {
  return (
    <>
      <input type="hidden" name="id" value={m?.id ?? ""} />
      <input type="hidden" name="slug" value={m?.slug ?? ""} />
      <label className="label">Name<input className="field" name="name" required maxLength={60} defaultValue={m?.name} /></label>
      <label className="label">Made by<input className="field" name="maker" defaultValue={m?.maker} /></label>
      <label className="label">Model ID<input className="field" name="api_id" defaultValue={m?.api_id} /></label>
      <label className="label">Effort setting<input className="field" name="effort" defaultValue={m?.effort} /></label>
      <label className="label">Order in tables<input className="field" type="number" name="sort" defaultValue={m?.sort ?? 100} /></label>
      <label className="tools" style={{ gap: 10, alignSelf: "end", minHeight: 48 }}><input type="checkbox" name="active" defaultChecked={m ? !!m.active : true} style={{ width: 18, height: 18 }} />Show on the site</label>
    </>
  );
}

export default async function Models() {
  await requireAdmin();
  const all = listModels();
  return (
    <>
      <div><h1>AI models</h1><p className="sub">Each model is a column in the tables. Turn one off to take its pages and votes out of the site.</p></div>
      {all.map((m) => (
        <section key={m.id} className="card" aria-label={m.name}>
          <div className="card-head" style={{ padding: "14px 24px" }}><h2>{m.name}</h2><Do className="text danger" sure="Delete it with all its pages?" run={deleteModel.bind(null, m.id)}>Delete</Do></div>
          <ActForm action={saveModel} label="Save"><Fields m={m} /></ActForm>
        </section>
      ))}
      <section className="card" aria-label="Add a model"><div className="card-head" style={{ padding: "14px 24px" }}><h2>Add a model</h2></div><ActForm key={all.length} action={saveModel} label="Add model"><Fields /></ActForm></section>
    </>
  );
}
