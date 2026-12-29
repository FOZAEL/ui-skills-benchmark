import { db, newId, now, setting } from "./db";
import { mustWait, roundOf, type Round } from "./people";
import { activeModels, activeTypes, testedSkills } from "./queries";
import type { Choice, Mode, Output } from "./types";
import { parseUsage, type Usage } from "./usage";

type Side = { skill: string; model: string; baseline: boolean; use: Usage | null };
export type Pair = { id: string; type: string; prompt: string };
export type Next = { state: "pair"; pair: Pair; round: Round } | { state: "submit"; round: Round } | { state: "closed" | "empty" | "done" };
export type Reveal = { a: Side; b: Side; waits: boolean };

const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** Chooses two pages for the same prompt that differ in one thing only: the skill or the model. A skipped pair can come back, but not as the very next one. */
export function nextPair(voter: string, skipped = ""): Next {
  if (setting("voting") !== "open") return { state: "closed" };
  const round = roundOf(voter), waiting = round.ask === "required" && !round.as ? round.done : 0;
  if (waiting >= round.size) return { state: "submit", round };
  const skills = new Set(testedSkills().map((s) => s.id)), models = new Set(activeModels().map((m) => m.id)), types = new Map(activeTypes().map((t) => [t.id, t]));
  const live = (db().prepare("SELECT * FROM outputs WHERE state = 'live'").all() as Output[]).filter((o) => skills.has(o.skill_id) && models.has(o.model_id) && types.has(o.type_id));
  const seen = new Set((db().prepare("SELECT a_id, b_id FROM votes WHERE voter = @voter OR voter IN (SELECT o.browser FROM people_browsers o JOIN people_browsers me ON me.person_id = o.person_id WHERE me.browser = @voter)").all({ voter }) as { a_id: string; b_id: string }[]).map((v) => [v.a_id, v.b_id].sort().join()));
  const uses = new Map((db().prepare("SELECT id, SUM(n) n FROM (SELECT a_id id, COUNT(*) n FROM votes WHERE removed = 0 AND pending = 0 GROUP BY 1 UNION ALL SELECT b_id, COUNT(*) FROM votes WHERE removed = 0 AND pending = 0 GROUP BY 1) GROUP BY id").all() as { id: string; n: number }[]).map((r) => [r.id, r.n]));

  const bySkill: [Output, Output][] = [], byModel: [Output, Output][] = [];
  let possible = 0;
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.type_id !== b.type_id || a.hash === b.hash) continue;
      const kind = a.model_id === b.model_id ? bySkill : a.skill_id === b.skill_id ? byModel : null;
      if (!kind) continue;
      possible++;
      if (!seen.has([a.id, b.id].sort().join())) kind.push([a, b]);
    }
  if (!possible) return { state: "empty" };
  // Skills are the point of the site, so most pairs compare two skills on one model.
  const all = bySkill.length && (!byModel.length || Math.random() < 0.75) ? bySkill : byModel, last = skipped ? pairById(skipped) : undefined;
  const fresh = last ? all.filter(([a, b]) => [a.id, b.id].sort().join() !== [last.a_id, last.b_id].sort().join()) : all, pool = fresh.length ? fresh : all;
  if (!pool.length) return waiting ? { state: "submit", round: { ...round, size: waiting } } : { state: "done" };
  // Of a few random pairs, take the one judged least so far, so votes spread evenly.
  const use = ([a, b]: [Output, Output]) => (uses.get(a.id) ?? 0) + (uses.get(b.id) ?? 0);
  const [x, y] = Array.from({ length: 6 }, () => pick(pool)).sort((p, q) => use(p) - use(q))[0];
  const [a, b] = Math.random() < 0.5 ? [x, y] : [y, x], type = types.get(a.type_id)!, id = newId(12);
  db().prepare("DELETE FROM pairs WHERE created_at < ? AND id NOT IN (SELECT pair_id FROM votes)").run(now() - 864e5);
  db().prepare("INSERT INTO pairs (id, type_id, a_id, b_id, voter, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, a.type_id, a.id, b.id, voter, now());
  return { state: "pair", pair: { id, type: type.name, prompt: type.prompt }, round };
}

type PairRow = { id: string; type_id: number; a_id: string; b_id: string; voter: string };
export const pairById = (id: string) => db().prepare("SELECT * FROM pairs WHERE id = ?").get(id) as PairRow | undefined;

/** Saves a vote and tells who made each page. Returns null when the pair is unknown or already judged. */
export function castVote(pairId: string, choice: Choice, mode: Mode, voter: string, ip: string): Reveal | null {
  const p = pairById(pairId);
  if (!p || p.voter !== voter) return null;
  const waits = mustWait(voter);
  const done = db()
    .prepare("INSERT INTO votes (pair_id, type_id, mode, a_id, b_id, choice, voter, ip, pending, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(pair_id) DO NOTHING")
    .run(p.id, p.type_id, mode, p.a_id, p.b_id, choice, voter, ip, waits ? 1 : 0, now());
  if (!done.changes) return null;
  const who = db().prepare("SELECT k.name skill, m.name model, k.baseline, o.meta_json FROM outputs o JOIN skills k ON k.id = o.skill_id JOIN models m ON m.id = o.model_id WHERE o.id = ?");
  const side = (id: string): Side => {
    const r = who.get(id) as { skill: string; model: string; baseline: number; meta_json: string };
    return { skill: r.skill, model: r.model, baseline: !!r.baseline, use: parseUsage(r.meta_json) };
  };
  return { a: side(p.a_id), b: side(p.b_id), waits };
}
