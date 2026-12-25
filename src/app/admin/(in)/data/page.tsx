import { ImportForm } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";

export default async function Data() {
  await requireAdmin();
  return (
    <>
      <div><h1>Import and backup</h1><p className="sub">Results files carry finished pages with their pictures. Names and prompts you changed here are never overwritten.</p></div>
      <section className="card"><div className="card-head"><h2>Import a results file</h2></div><ImportForm /></section>
      <section className="card">
        <div className="card-head"><div><h2>Download a backup</h2><p className="mut" style={{ maxWidth: 640 }}>One zip with the database, every page and every picture. To restore it, unpack it into the service&apos;s data folder and restart.</p></div><a className="btn" href="/admin/backup" download>Download backup</a></div>
      </section>
    </>
  );
}
