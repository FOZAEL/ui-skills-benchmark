import { db, setting } from "./db";
import type { Mode } from "./types";

/**
 * Ratings use a Bradley-Terry model. The chance that page A beats page B depends on
 * (skill A + model A) - (skill B + model B), so skills are compared fairly even when
 * they met different models. A tie or "both are bad" counts as half a win for each side.
 */
const SCALE = 400 / Math.LN10;
const RIDGE = 0.05; // keeps the fit stable when votes are few

type Row = { sa: number; ma: number; sb: number; mb: number; wins: number; n: number };
type Filter = { typeId?: number; modelId?: number; mode?: Mode };

export type Rated = { id: number; votes: number; rating: number | null; margin: number };

function rows(f: Filter): Row[] {
  const where = ["v.removed = 0", "v.pending = 0", "a.state = 'live'", "b.state = 'live'", "ka.status = 'tested'", "kb.status = 'tested'"];
  const args: (number | string)[] = [];
  if (f.typeId) { where.push("v.type_id = ?"); args.push(f.typeId); }
  if (f.modelId) { where.push("a.model_id = ? AND b.model_id = ?"); args.push(f.modelId, f.modelId); }
  if (f.mode) { where.push("v.mode = ?"); args.push(f.mode); }
  return db()
    .prepare(
      `SELECT a.skill_id sa, a.model_id ma, b.skill_id sb, b.model_id mb, COUNT(*) n,
        SUM(CASE v.choice WHEN 'a' THEN 1.0 WHEN 'b' THEN 0.0 ELSE 0.5 END) wins
       FROM votes v JOIN outputs a ON a.id = v.a_id JOIN outputs b ON b.id = v.b_id
       JOIN skills ka ON ka.id = a.skill_id JOIN skills kb ON kb.id = b.skill_id
       WHERE ${where.join(" AND ")} GROUP BY sa, ma, sb, mb`,
    )
    .all(...args) as Row[];
}

function invert(m: number[][]): number[][] {
  const n = m.length, a = m.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    const d = a[c][c];
    for (let k = 0; k < 2 * n; k++) a[c][k] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c || !a[r][c]) continue;
      const q = a[r][c];
      for (let k = 0; k < 2 * n; k++) a[r][k] -= q * a[c][k];
    }
  }
  return a.map((r) => r.slice(n));
}

/** Fits the model and returns strengths with their covariance. Exported for tests. */
export function fit(data: Row[]) {
  const key = new Map<string, number>();
  const at = (k: string) => key.get(k) ?? (key.set(k, key.size), key.size - 1);
  const obs = data.map((r) => ({ x: [[at(`s${r.sa}`), 1], [at(`m${r.ma}`), 1], [at(`s${r.sb}`), -1], [at(`m${r.mb}`), -1]], w: r.wins, n: r.n }));
  const k = key.size;
  let theta = new Array<number>(k).fill(0), cov: number[][] = [];
  for (let step = 0; step < 50; step++) {
    const grad = theta.map((t) => -RIDGE * t);
    const h = theta.map((_, i) => theta.map((__, j) => (i === j ? RIDGE : 0)));
    for (const o of obs) {
      const p = 1 / (1 + Math.exp(-o.x.reduce((s, [i, v]) => s + theta[i] * v, 0)));
      for (const [i, v] of o.x) {
        grad[i] += v * (o.w - o.n * p);
        for (const [j, u] of o.x) h[i][j] += v * u * o.n * p * (1 - p);
      }
    }
    cov = invert(h);
    const move = cov.map((r) => r.reduce((s, c, j) => s + c * grad[j], 0));
    const size = Math.max(0, ...move.map(Math.abs)), damp = size > 2 ? 2 / size : 1;
    theta = theta.map((t, i) => t + move[i] * damp);
    if (size < 1e-7) break;
  }
  /** Strength of a mix of items, with a 95% margin. */
  const mix = (parts: [string, number][]) => {
    const v = parts.map(([name, w]) => [key.get(name) ?? -1, w] as const);
    if (v.some(([i]) => i < 0)) return null;
    let value = 0, variance = 0;
    for (const [i, w] of v) {
      value += theta[i] * w;
      for (const [j, u] of v) variance += w * u * cov[i][j];
    }
    return { value: value * SCALE, margin: 1.96 * Math.sqrt(Math.max(0, variance)) * SCALE };
  };
  return { mix, has: (name: string) => key.has(name) };
}

const minVotes = () => Math.max(1, Number(setting("min_votes")) || 20);

/** Skills rated against the same model with no skill, which sits at 1,000. */
export function rateSkills(ids: number[], baseId: number, f: Filter = {}): Rated[] {
  const data = rows(f), m = fit(data), min = minVotes();
  return ids.map((id) => {
    const votes = data.reduce((s, r) => s + (r.sa === id || r.sb === id ? r.n : 0), 0);
    if (id === baseId) return { id, votes, rating: 1000, margin: 0 };
    const r = votes >= min ? m.mix([[`s${id}`, 1], [`s${baseId}`, -1]]) : null;
    return { id, votes, rating: r ? Math.round(1000 + r.value) : null, margin: r ? Math.round(r.margin) : 0 };
  });
}

/** AI models rated against the average of all rated models, which sits at 1,000. */
export function rateModels(ids: number[], f: Filter = {}): Rated[] {
  const data = rows(f), m = fit(data), seen = ids.filter((id) => m.has(`m${id}`)), min = minVotes();
  return ids.map((id) => {
    const votes = data.reduce((s, r) => s + (r.ma === id || r.mb === id ? r.n : 0), 0);
    const r = votes >= min && seen.length > 1 ? m.mix(seen.map((j) => [`m${j}`, (j === id ? 1 : 0) - 1 / seen.length])) : null;
    return { id, votes, rating: r ? Math.round(1000 + r.value) : null, margin: r ? Math.round(r.margin) : 0 };
  });
}
