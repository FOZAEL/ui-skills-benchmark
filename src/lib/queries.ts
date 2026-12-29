import { db } from "./db";
import { rateSkills } from "./rating";
import { median, parseUsage, type Usage } from "./usage";
import { slot, type Board, type Logo, type Model, type Output, type PageType, type Shot, type Skill, type SkillFile } from "./types";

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

export const logoOf = (s: { author: string; repo_url: string }): Logo | undefined => (s.author === "Anthropic" ? "anthropic" : s.repo_url.startsWith("https://github.com/") ? "github" : undefined);

/** Skills, models, page types and every page on show, in the order the tables use. */
export function board(): Board {
  const skills = testedSkills(), models = activeModels(), types = activeTypes(), base = skills.find((s) => s.baseline);
  const rated = new Map(base ? rateSkills(skills.map((s) => s.id), base.id).map((r) => [r.id, r]) : []);
  const s = new Map(skills.map((x) => [x.id, x.slug])), m = new Map(models.map((x) => [x.id, x.slug])), t = new Map(types.map((x) => [x.id, x.slug]));
  const shots: Record<string, Shot> = {};
  for (const o of all<Output>("SELECT * FROM outputs WHERE state = 'live'")) {
    const a = s.get(o.skill_id), b = m.get(o.model_id), c = t.get(o.type_id);
    if (a && b && c) shots[slot(a, b, c)] = { id: o.id, thumbs: !!o.thumbs, use: parseUsage(o.meta_json) ?? undefined };
  }
  const items = skills.map((x) => {
    const r = rated.get(x.id);
    return { slug: x.slug, name: x.name, author: x.author, logo: logoOf(x), baseline: !!x.baseline, votes: r?.votes ?? 0, lift: r?.rating != null && !x.baseline ? r.rating - 1000 : null };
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

/** The first page made with a skill, looking through the models in the order of the tables. */
export const shotOf = (b: Board, skill: string, types = b.types) => types.flatMap((t) => b.models.map((m) => b.shots[slot(skill, m.slug, t.slug)])).find(Boolean);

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

export type Cost = { id: number; pages: number; seconds: number | null; tokens: number | null; written: number | null; slower: number | null; heavier: number | null };
/**
 * Typical time and tokens for one page, by skill or by model. Each figure is the middle one of all its pages, so one odd run does not move it.
 * slower and heavier compare each page with the one the same model made for the same prompt with no skill.
 */
export function costs(by: "skills" | "models", typeId?: number): Cost[] {
  const skills = testedSkills(), models = activeModels(), types = new Set(activeTypes().map((t) => t.id)), base = skills.find((s) => s.baseline)?.id;
  const known = new Set(skills.map((s) => s.id)), on = new Set(models.map((m) => m.id));
  const rows = all<Output>("SELECT * FROM outputs WHERE state = 'live'").flatMap((o) => {
    const use = known.has(o.skill_id) && on.has(o.model_id) && types.has(o.type_id) && (!typeId || o.type_id === typeId) ? parseUsage(o.meta_json) : null;
    return use ? [{ ...o, use }] : [];
  });
  const without = new Map(rows.filter((o) => o.skill_id === base).map((o) => [`${o.model_id}/${o.type_id}`, o.use]));
  return (by === "skills" ? skills : models).map(({ id }) => {
    const mine = rows.filter((o) => (by === "skills" ? o.skill_id : o.model_id) === id);
    const mid = (k: keyof Usage) => median(mine.flatMap((o) => o.use[k] ?? []));
    const against = (k: keyof Usage) => (by === "models" || id === base ? null : median(mine.flatMap((o) => { const a = o.use[k], b = without.get(`${o.model_id}/${o.type_id}`)?.[k]; return a && b ? a / b : []; })));
    return { id, pages: mine.length, seconds: mid("seconds"), tokens: mid("tokens"), written: mid("written"), slower: against("seconds"), heavier: against("tokens") };
  });
}
