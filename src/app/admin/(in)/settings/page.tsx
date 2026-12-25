import { ActForm } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { setting } from "@/lib/db";
import { saveSettings } from "../../actions";

export default async function Settings() {
  await requireAdmin();
  return (
    <>
      <h1>Settings</h1>
      <div className="card"><ActForm action={saveSettings} label="Save settings">
        <label className="label">Site name<input className="field" name="site_name" required maxLength={40} defaultValue={setting("site_name")} /></label>
        <label className="label">Voting<select className="field" name="voting" defaultValue={setting("voting")}><option value="open">Open</option><option value="closed">Paused</option></select></label>
        <label className="label">Votes needed before a rating shows<input className="field" type="number" min={1} max={1000} name="min_votes" defaultValue={setting("min_votes")} /></label>
      </ActForm></div>
      <p className="note">To change the admin password, change ADMIN_PASSWORD in the service&apos;s environment and redeploy. Everyone is signed out when it changes.</p>
    </>
  );
}
