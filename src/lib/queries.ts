import { db } from "./db";
import { rateSkills } from "./rating";
import { slot, type Board, type Model, type Output, type PageType, type Shot, type Skill, type SkillFile } from "./types";

const all = <T>(sql: string, ...args: unknown[]) => db().prepare(sql).all(...args) as T[];
const one = <T>(sql: string, ...args: unknown[]) => db().prepare(sql).get(...args) as T | undefined;

export const listSkills = () => all<Skill>("SELECT * FROM skills ORDER BY baseline, sort, name");
export const listModels = () => all<Model>("SELECT * FROM models ORDER BY sort, name");
export const listTypes = () => all<PageType>("SELECT * FROM page_types ORDER BY sort, name");
export const testedSkills = () => listSkills().filter((s) => s.status === "tested");
export const activeModels = () => listModels().filter((m) => m.active);
export const activeTypes = () => listTypes().filter((t) => t.active);
export const baseSkill = () => one<Skill>("SELECT * FROM skills WHERE baseline = 1 LIMIT 1");
export const skillBySlug = (slug: string) => one<Skill>("SELECT * FROM skills WHERE slug = ?", slug);
export const outputById = (id: string) => one<Output>("SELECT * FROM outputs WHERE id = ?", id);
export const currentOutputs = () => all<Output>("SELECT * FROM outputs WHERE state <> 'replaced'");

export function filesOf(s: Skill): SkillFile[] {
  try {
    const v: unknown = JSON.parse(s.files_json);
    return Array.isArray(v) ? v.filter((f): f is SkillFile => !!f && typeof f.name === "string").map((f) => ({ name: f.name, what: String(f.what ?? ""), size: String(f.size ?? "") })) : [];
  } catch {
    return [];
  }
}

/** Skills, models, page types and every page on show, in the order the tables use. */
export function board(): Board {
  const skills = testedSkills(), models = activeModels(), types = activeTypes(), base = skills.find((s) => s.baseline);
  const rated = new Map(base ? rateSkills(skills.map((s) => s.id), base.id).map((r) => [r.id, r]) : []);
  const s = new Map(skills.map((x) => [x.id, x.slug])), m = new Map(models.map((x) => [x.id, x.slug])), t = new Map(types.map((x) => [x.id, x.slug]));
  const shots: Record<string, Shot> = {};
  for (const o of all<Output>("SELECT * FROM outputs WHERE state = 'live'")) {
    const a = s.get(o.skill_id), b = m.get(o.model_id), c = t.get(o.type_id);
    if (a && b && c) shots[slot(a, b, c)] = { id: o.id, thumbs: !!o.thumbs };
  }
  const items = skills.map((x) => {
    const r = rated.get(x.id);
    return { slug: x.slug, name: x.name, author: x.author, baseline: !!x.baseline, votes: r?.votes ?? 0, lift: r?.rating != null && !x.baseline ? r.rating - 1000 : null };
  });
  // Best lift first, then the order set in the admin page, with "no skill" last.
  items.sort((a, b) => Number(a.baseline) - Number(b.baseline) || (b.lift ?? -1e9) - (a.lift ?? -1e9));
  return {
    skills: items,
    models: models.map(({ slug, name, maker }) => ({ slug, name, maker })),
    types: types.map(({ slug, name, prompt }) => ({ slug, name, prompt })),
    shots,
  };
}

/** Finds the page to lead with: one that exists both with a skill and without. */
export function featured(b: Board): { skill: string; model: string; type: string } | null {
  const base = b.skills.find((s) => s.baseline);
  if (!base) return null;
  for (const t of b.types)
    for (const m of b.models) {
      if (!b.shots[slot(base.slug, m.slug, t.slug)]) continue;
      const s = b.skills.find((x) => !x.baseline && b.shots[slot(x.slug, m.slug, t.slug)]);
      if (s) return { skill: s.slug, model: m.slug, type: t.slug };
    }
  for (const t of b.types) for (const m of b.models) if (b.shots[slot(base.slug, m.slug, t.slug)]) return { skill: base.slug, model: m.slug, type: t.slug };
  return null;
}
