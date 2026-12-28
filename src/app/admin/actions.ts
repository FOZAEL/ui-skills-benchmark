"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, signIn, signOut } from "@/lib/auth";
import { deleteOutputFiles, MAX_HTML, saveOutput } from "@/lib/bundle";
import { db, now, setSetting } from "@/lib/db";
import { isAsked } from "@/lib/identity";

export type Told = { ok: boolean; text: string } | null;
const ok = (text: string): Told => (revalidatePath("/", "layout"), { ok: true, text });
const no = (text: string): Told => ({ ok: false, text });
const str = (f: FormData, k: string, max = 4000) => String(f.get(k) ?? "").trim().slice(0, max);
const num = (f: FormData, k: string, or = 0) => { const n = Number(f.get(k)); return Number.isFinite(n) ? Math.trunc(n) : or; };
const SLUG = /^[a-z0-9][a-z0-9.-]{0,60}$/;
const toSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const taken = (e: unknown) => e instanceof Error && e.message.includes("UNIQUE");

export async function login(_: Told, f: FormData): Promise<Told> {
  const problem = await signIn(String(f.get("password") ?? ""));
  if (problem) return no(problem);
  redirect("/admin");
}
export async function logout() {
  await signOut();
  redirect("/admin/login");
}

export async function saveSkill(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const id = num(f, "id"), name = str(f, "name", 80), slug = str(f, "slug", 60) || toSlug(name), repo = str(f, "repo_url", 300);
  const status = str(f, "status"), safety = str(f, "safety");
  if (!name) return no("Give the skill a name.");
  if (!SLUG.test(slug)) return no("The address can use small letters, numbers, dots and dashes.");
  if (repo && !/^https:\/\//.test(repo)) return no("The source link has to start with https://");
  if (!["tested", "waiting", "hidden"].includes(status) || !["passed", "pending", "failed"].includes(safety)) return no("Pick a status and a safety result.");
  if (status === "tested" && safety !== "passed") return no("Only a skill that passed its safety check can be shown as tested.");
  const v = { id, name, slug, author: str(f, "author", 80), summary: str(f, "summary", 400), repo_url: repo, source_ref: str(f, "source_ref", 80), license: str(f, "license", 80), install_cmd: str(f, "install_cmd", 600), files_note: str(f, "files_note", 600), status, safety, safety_note: str(f, "safety_note", 2000), sort: num(f, "sort", 100), created_at: now() };
  let made: number | bigint = 0;
  try {
    if (id) db().prepare("UPDATE skills SET name=@name, slug=@slug, author=@author, summary=@summary, repo_url=@repo_url, source_ref=@source_ref, license=@license, install_cmd=@install_cmd, files_note=@files_note, status=@status, safety=@safety, safety_note=@safety_note, sort=@sort WHERE id=@id").run(v);
    else made = db().prepare("INSERT INTO skills (name, slug, author, summary, repo_url, source_ref, license, install_cmd, files_note, status, safety, safety_note, sort, created_at) VALUES (@name, @slug, @author, @summary, @repo_url, @source_ref, @license, @install_cmd, @files_note, @status, @safety, @safety_note, @sort, @created_at)").run(v).lastInsertRowid;
  } catch (e) {
    if (taken(e)) return no("Another skill already uses that address.");
    throw e;
  }
  const told = ok("Saved.");
  if (made) redirect(`/admin/skills/${made}`);
  return told;
}
const idsOf = (col: "skill_id" | "model_id" | "type_id", id: number) => (db().prepare(`SELECT id FROM outputs WHERE ${col} = ?`).all(id) as { id: string }[]).map((o) => o.id);
export async function deleteSkill(id: number) {
  await requireAdmin();
  const s = db().prepare("SELECT baseline FROM skills WHERE id = ?").get(Number(id)) as { baseline: number } | undefined;
  if (!s || s.baseline) return;
  const files = idsOf("skill_id", id);
  db().prepare("DELETE FROM skills WHERE id = ?").run(id);
  files.forEach(deleteOutputFiles);
  revalidatePath("/", "layout");
  redirect("/admin/skills");
}

export async function saveType(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const id = num(f, "id"), name = str(f, "name", 60), prompt = str(f, "prompt", 4000), slug = str(f, "slug", 60) || toSlug(name), sort = num(f, "sort", 100), active = f.get("active") ? 1 : 0;
  if (!name || !prompt) return no("A page type needs a name and a prompt.");
  if (!SLUG.test(slug)) return no("The address can use small letters, numbers, dots and dashes.");
  try {
    if (id) db().prepare("UPDATE page_types SET name = ?, prompt = ?, slug = ?, sort = ?, active = ? WHERE id = ?").run(name, prompt, slug, sort, active, id);
    else db().prepare("INSERT INTO page_types (name, prompt, slug, sort, active) VALUES (?, ?, ?, ?, ?)").run(name, prompt, slug, sort, active);
  } catch (e) {
    if (taken(e)) return no("Another page type already uses that address.");
    throw e;
  }
  return ok(id ? "Saved." : `${name} was added.`);
}
export async function deleteType(id: number) {
  await requireAdmin();
  const files = idsOf("type_id", Number(id));
  db().prepare("DELETE FROM page_types WHERE id = ?").run(id);
  files.forEach(deleteOutputFiles);
  revalidatePath("/", "layout");
}

export async function saveModel(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const id = num(f, "id"), name = str(f, "name", 60), slug = str(f, "slug", 60) || toSlug(name), v = [name, slug, str(f, "maker", 60), str(f, "api_id", 100), str(f, "effort", 40), num(f, "sort", 100), f.get("active") ? 1 : 0];
  if (!name) return no("Give the model a name.");
  if (!SLUG.test(slug)) return no("The address can use small letters, numbers, dots and dashes.");
  try {
    if (id) db().prepare("UPDATE models SET name = ?, slug = ?, maker = ?, api_id = ?, effort = ?, sort = ?, active = ? WHERE id = ?").run(...v, id);
    else db().prepare("INSERT INTO models (name, slug, maker, api_id, effort, sort, active) VALUES (?, ?, ?, ?, ?, ?, ?)").run(...v);
  } catch (e) {
    if (taken(e)) return no("Another model already uses that address.");
    throw e;
  }
  return ok(id ? "Saved." : `${name} was added.`);
}
export async function deleteModel(id: number) {
  await requireAdmin();
  const files = idsOf("model_id", Number(id));
  db().prepare("DELETE FROM models WHERE id = ?").run(id);
  files.forEach(deleteOutputFiles);
  revalidatePath("/", "layout");
}

export async function uploadPage(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const file = f.get("html"), type = db().prepare("SELECT id, prompt FROM page_types WHERE id = ?").get(num(f, "type")) as { id: number; prompt: string } | undefined;
  if (!(file instanceof File) || !file.size) return no("Choose an HTML file.");
  if (file.size > MAX_HTML) return no("That file is larger than 6 MB.");
  if (!type) return no("Pick a page type.");
  const html = Buffer.from(await file.arrayBuffer());
  if (!/<(html|body|!doctype)/i.test(html.toString("utf8", 0, 4000))) return no("That file does not look like a web page.");
  const figure = (k: string) => (str(f, k) ? Math.max(0, Number(str(f, k))) : undefined);
  const done = saveOutput({ skillId: num(f, "skill"), modelId: num(f, "model"), typeId: type.id, html, prompt: type.prompt, meta: { seconds: figure("seconds"), tokens: figure("tokens") }, source: "upload" });
  return ok({ added: "The page was added.", replaced: "The page was replaced. Votes on the old one no longer count.", noted: "That page was already here. Its time and tokens were saved.", same: "That is the page already in this place, so nothing changed." }[done]);
}
export async function setPageState(id: string, state: "live" | "hidden") {
  await requireAdmin();
  if (state !== "live" && state !== "hidden") return;
  db().prepare("UPDATE outputs SET state = ? WHERE id = ? AND state <> 'replaced'").run(state, String(id));
  revalidatePath("/", "layout");
}
export async function deletePage(id: string) {
  await requireAdmin();
  if (db().prepare("DELETE FROM outputs WHERE id = ?").run(String(id)).changes) deleteOutputFiles(String(id));
  revalidatePath("/", "layout");
}

export async function setVoteRemoved(id: number, removed: boolean) {
  await requireAdmin();
  db().prepare("UPDATE votes SET removed = ? WHERE id = ?").run(removed ? 1 : 0, Number(id));
  revalidatePath("/", "layout");
}
export async function setVoterRemoved(by: "person" | "ip", value: string, removed: boolean) {
  await requireAdmin();
  db().prepare(`UPDATE votes SET removed = ? WHERE ${by === "ip" ? "ip = ?" : "voter IN (SELECT browser FROM people_browsers WHERE person_id = ?)"}`).run(removed ? 1 : 0, String(value));
  revalidatePath("/", "layout");
}

/** Forgets who someone is. Their votes stay, with no name on them. */
export async function deletePerson(id: number) {
  await requireAdmin();
  db().prepare("DELETE FROM people WHERE id = ?").run(Number(id));
  revalidatePath("/", "layout");
}

export async function setSuggestion(id: number, status: "new" | "accepted" | "rejected") {
  await requireAdmin();
  if (!["new", "accepted", "rejected"].includes(status)) return;
  db().prepare("UPDATE suggestions SET status = ? WHERE id = ?").run(status, Number(id));
  revalidatePath("/admin", "layout");
}

export async function saveSettings(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const name = str(f, "site_name", 40), min = num(f, "min_votes"), ask = str(f, "identity"), size = num(f, "round_size");
  if (!name) return no("The site needs a name.");
  if (min < 1 || min > 1000) return no("Votes needed can be from 1 to 1,000.");
  if (size < 1 || size > 100) return no("A round can have from 1 to 100 pairs.");
  if (!isAsked(ask)) return no("Pick when to ask for details.");
  setSetting("site_name", name);
  setSetting("min_votes", String(min));
  setSetting("round_size", String(size));
  setSetting("identity", ask);
  // Nothing has to wait for details that are no longer needed.
  if (ask !== "required") db().prepare("UPDATE votes SET pending = 0 WHERE pending = 1").run();
  setSetting("voting", f.get("voting") === "closed" ? "closed" : "open");
  return ok("Saved.");
}
