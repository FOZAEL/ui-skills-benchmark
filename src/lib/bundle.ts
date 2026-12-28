import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { db, newId, now, OUTPUT_DIR } from "./db";
import { cleanUsage } from "./usage";

/** A bundle is a manifest.json plus the pages it names. The seed folder and the admin import use the same format. */
export type BundleSkill = {
  slug: string; name: string; author?: string; summary?: string; repo_url?: string; source_ref?: string; license?: string; install_cmd?: string;
  files?: { name: string; what: string; size: string }[]; files_note?: string; baseline?: boolean; status?: "tested" | "waiting" | "hidden";
  safety?: "passed" | "pending" | "failed"; safety_note?: string; sort?: number;
};
export type BundleOutput = { skill: string; model: string; type: string; html: string; light?: string; dark?: string; prompt?: string; /** Time and tokens, see usage.ts */ meta?: unknown };
export type Manifest = {
  skills?: BundleSkill[];
  models?: { slug: string; name: string; maker?: string; api_id?: string; effort?: string; sort?: number }[];
  types?: { slug: string; name: string; prompt: string; sort?: number }[];
  outputs?: BundleOutput[];
};
export type Read = (file: string) => Buffer | null;
export type Report = { skills: number; models: number; types: number; added: number; replaced: number; noted: number; same: number; problems: string[] };

export const MAX_HTML = 6_000_000;
const SLUG = /^[a-z0-9][a-z0-9.-]{0,60}$/;
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const isWebp = (b: Buffer | null): b is Buffer => !!b && b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP";
const safeUrl = (u?: string) => (u && /^https:\/\//i.test(u) ? u : "");

const files = (id: string) => [`${id}.html`, `${id}-light.webp`, `${id}-dark.webp`].map((f) => path.join(OUTPUT_DIR, f));
export function deleteOutputFiles(id: string) {
  for (const f of files(id)) rmSync(f, { force: true });
}

/** Saves one page into its slot. A different page already there is kept as "replaced", with its votes set aside. "noted" means only its time or tokens were new. */
export function saveOutput(o: { skillId: number; modelId: number; typeId: number; html: Buffer; light?: Buffer | null; dark?: Buffer | null; prompt: string; meta?: unknown; source: string }): "added" | "replaced" | "noted" | "same" {
  const hash = sha(o.html), thumbs = isWebp(o.light ?? null) && isWebp(o.dark ?? null);
  const use = cleanUsage(o.meta), meta = JSON.stringify(use ?? {});
  const old = db().prepare("SELECT id, hash, thumbs, meta_json FROM outputs WHERE skill_id = ? AND model_id = ? AND type_id = ? AND state <> 'replaced'").get(o.skillId, o.modelId, o.typeId) as { id: string; hash: string; thumbs: number; meta_json: string } | undefined;
  const pictures = (id: string) => {
    const [, light, dark] = files(id);
    writeFileSync(light, o.light!);
    writeFileSync(dark, o.dark!);
  };
  if (old?.hash === hash) {
    if (thumbs && !old.thumbs) {
      pictures(old.id);
      db().prepare("UPDATE outputs SET thumbs = 1 WHERE id = ?").run(old.id);
    }
    if (!use || old.meta_json === meta) return "same";
    db().prepare("UPDATE outputs SET meta_json = ? WHERE id = ?").run(meta, old.id);
    return "noted";
  }
  const id = newId(12);
  writeFileSync(files(id)[0], o.html);
  if (thumbs) pictures(id);
  db().transaction(() => {
    if (old) db().prepare("UPDATE outputs SET state = 'replaced' WHERE id = ?").run(old.id);
    db()
      .prepare("INSERT INTO outputs (id, skill_id, model_id, type_id, hash, thumbs, prompt, meta_json, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, o.skillId, o.modelId, o.typeId, hash, thumbs ? 1 : 0, o.prompt, meta, o.source, now());
  })();
  return old ? "replaced" : "added";
}

/**
 * Loads a bundle. Names, prompts and settings already in the database stay as they are,
 * so edits made in the admin page are never overwritten. Only a waiting skill that now has pages is promoted.
 */
export function importBundle(m: Manifest, read: Read, source: string): Report {
  const r: Report = { skills: 0, models: 0, types: 0, added: 0, replaced: 0, noted: 0, same: 0, problems: [] };
  const okSlug = (kind: string, slug: unknown) => (typeof slug === "string" && SLUG.test(slug) ? true : (r.problems.push(`${kind} "${String(slug)}" has an address that can't be used.`), false));
  db().transaction(() => {
    const skill = db().prepare(
      `INSERT INTO skills (slug, name, author, summary, repo_url, source_ref, license, install_cmd, files_json, files_note, baseline, status, safety, safety_note, sort, created_at)
       VALUES (@slug, @name, @author, @summary, @repo_url, @source_ref, @license, @install_cmd, @files_json, @files_note, @baseline, @status, @safety, @safety_note, @sort, @created_at) ON CONFLICT(slug) DO NOTHING`,
    );
    for (const s of m.skills ?? [])
      if (okSlug("Skill", s.slug))
        r.skills += skill.run({
          slug: s.slug, name: s.name, author: s.author ?? "", summary: s.summary ?? "", repo_url: safeUrl(s.repo_url), source_ref: s.source_ref ?? "", license: s.license ?? "", install_cmd: s.install_cmd ?? "",
          files_json: JSON.stringify(s.files ?? []), files_note: s.files_note ?? "", baseline: s.baseline ? 1 : 0, status: s.status ?? "waiting", safety: s.safety ?? "pending", safety_note: s.safety_note ?? "", sort: s.sort ?? 100, created_at: now(),
        }).changes;
    const model = db().prepare("INSERT INTO models (slug, name, maker, api_id, effort, sort) VALUES (@slug, @name, @maker, @api_id, @effort, @sort) ON CONFLICT(slug) DO NOTHING");
    for (const x of m.models ?? []) if (okSlug("Model", x.slug)) r.models += model.run({ maker: "", api_id: "", effort: "", sort: 100, ...x }).changes;
    const type = db().prepare("INSERT INTO page_types (slug, name, prompt, sort) VALUES (@slug, @name, @prompt, @sort) ON CONFLICT(slug) DO NOTHING");
    for (const x of m.types ?? []) if (okSlug("Page type", x.slug)) r.types += type.run({ sort: 100, ...x }).changes;
  })();

  const id = (table: "skills" | "models" | "page_types", slug: string) => (db().prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(slug) as { id: number } | undefined)?.id;
  for (const o of m.outputs ?? []) {
    const name = `${o.skill} / ${o.type} / ${o.model}`, skillId = id("skills", o.skill), modelId = id("models", o.model), typeId = id("page_types", o.type);
    if (!skillId || !modelId || !typeId) { r.problems.push(`${name}: the skill, model or page type is unknown.`); continue; }
    const html = read(o.html);
    if (!html) { r.problems.push(`${name}: ${o.html} is missing.`); continue; }
    if (html.length > MAX_HTML) { r.problems.push(`${name}: the page is larger than 6 MB.`); continue; }
    r[saveOutput({ skillId, modelId, typeId, html, light: o.light ? read(o.light) : null, dark: o.dark ? read(o.dark) : null, prompt: o.prompt ?? "", meta: o.meta, source })]++;
    db().prepare("UPDATE skills SET status = 'tested' WHERE id = ? AND status = 'waiting' AND safety = 'passed'").run(skillId);
  }
  return r;
}

/** Loads the seed folder on start. Each version of the manifest is loaded once. */
export function importSeed() {
  const dir = path.resolve(/*turbopackIgnore: true*/ process.env.SEED_DIR || "./seed"), file = path.join(dir, "manifest.json");
  if (!existsSync(/*turbopackIgnore: true*/ file)) return null;
  const raw = readFileSync(/*turbopackIgnore: true*/ file), key = `seed:${sha(raw)}`;
  if (db().prepare("SELECT 1 FROM settings WHERE key = ?").get(key)) return null;
  const report = importBundle(JSON.parse(raw.toString("utf8")) as Manifest, (f) => {
    const full = path.resolve(dir, f);
    return full.startsWith(dir + path.sep) && existsSync(/*turbopackIgnore: true*/ full) ? readFileSync(/*turbopackIgnore: true*/ full) : null;
  }, "seed");
  db().prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(key, String(now()));
  return report;
}

/** Removes files that no page in the database uses. */
export function sweepFiles() {
  const known = new Set((db().prepare("SELECT id FROM outputs").all() as { id: string }[]).map((o) => o.id));
  for (const f of readdirSync(OUTPUT_DIR)) {
    const id = f.replace(/(-light|-dark)?\.(webp|html)$/, "");
    if (id !== f && !known.has(id)) rmSync(path.join(OUTPUT_DIR, f), { force: true });
  }
}
