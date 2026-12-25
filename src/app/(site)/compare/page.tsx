import type { Metadata } from "next";
import { Compare, type Side } from "@/components/compare";
import { board, featured } from "@/lib/queries";
import { slot } from "@/lib/types";

export const metadata: Metadata = { title: "Compare" };

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const q = await searchParams, b = board(), f = featured(b);
  if (!f) return <div className="wrap page"><h1>Compare any two outputs</h1><p className="note">There are no pages to compare yet. Come back soon.</p></div>;
  const type = b.types.find((t) => t.slug === q.type)?.slug ?? f.type, base = b.skills.find((s) => s.baseline)!.slug;
  /** Reads "skill/model" from the address. A skill alone gets the first model that has its page. */
  const side = (v: unknown, skill: string): Side => {
    const [s, m] = String(v ?? "").split("/"), k = b.skills.some((x) => x.slug === s) ? s : skill;
    return { skill: k, model: b.models.find((x) => x.slug === m)?.slug ?? b.models.find((x) => b.shots[slot(k, x.slug, type)])?.slug ?? f.model };
  };
  const a = side(q.a, f.skill), other = side(q.b, a.skill === base ? f.skill : base);
  return <Compare board={b} start={{ type, a, b: q.b ? other : { ...other, model: a.model } }} />;
}
