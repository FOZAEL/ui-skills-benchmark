/**
 * What it took to make one page. Seconds run from the prompt to the finished page.
 * tokens is everything the model read and wrote: written (with its thinking) + read (new to it) + again (read back from the cache).
 */
export type Usage = { seconds?: number; tokens?: number; written?: number; read?: number; again?: number };
const KEYS = ["seconds", "tokens", "written", "read", "again"] as const;

/** Keeps only the figures we know and only when they are real numbers. Returns null when there are none. */
export function cleanUsage(v: unknown): Usage | null {
  if (!v || typeof v !== "object") return null;
  const u: Usage = {};
  for (const k of KEYS) {
    const n = (v as Record<string, unknown>)[k];
    if (typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e12) u[k] = Math.round(n);
  }
  return Object.keys(u).length ? u : null;
}
export function parseUsage(json: string): Usage | null {
  try {
    return cleanUsage(JSON.parse(json));
  } catch {
    return null;
  }
}

/** 684 becomes "11 min 24 s", or "11m 24s" where space is tight. */
export function clock(s: number, tight = false) {
  const all = Math.round(s), m = Math.floor(all / 60), r = all % 60, [a, b] = tight ? ["m", "s"] : [" min", " s"];
  return m ? `${m}${a} ${r}${b}` : `${r}${b}`;
}
/** 1234567 becomes "1.2M". */
export function many(n: number) {
  if (n < 1000) return String(n);
  if (n < 999_500) return `${n < 9950 ? (n / 1000).toFixed(1) : Math.round(n / 1000)}K`;
  return `${n < 99_950_000 ? (n / 1e6).toFixed(1) : Math.round(n / 1e6)}M`;
}
export const times = (r: number) => `${r.toFixed(1)}\u00d7`;
export const median = (xs: number[]) => {
  const s = xs.toSorted((a, b) => a - b), h = s.length >> 1;
  return !s.length ? null : s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
