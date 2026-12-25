import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Library } from "@/components/library";
import { db } from "@/lib/db";
import { board, listSkills } from "@/lib/queries";
import { signed, slot } from "@/lib/types";

export const metadata: Metadata = { title: "Skills" };

export default async function Skills({ searchParams }: PageProps<"/skills">) {
  const q = (await searchParams).q, b = board(), all = listSkills(), voter = (await cookies()).get("arena_visitor")?.value ?? "";
  const asked = new Set((db().prepare("SELECT skill_id FROM requests WHERE voter = ?").all(voter) as { skill_id: number }[]).map((r) => r.skill_id));
  // Each tile leads with a different page type, so the library shows range.
  const tested = b.skills.filter((s) => !s.baseline).map((s, i) => {
    const row = all.find((x) => x.slug === s.slug)!, types = [...b.types.slice(i % b.types.length), ...b.types.slice(0, i % b.types.length)];
    const shot = types.flatMap((t) => b.models.map((m) => b.shots[slot(s.slug, m.slug, t.slug)])).find(Boolean);
    return { slug: s.slug, name: s.name, author: s.author, summary: row.summary, lift: s.lift === null ? "No rating yet" : `Lift ${signed(s.lift)}`, shot };
  });
  const waiting = all.filter((s) => s.status === "waiting" && !s.baseline).map((s) => ({ id: s.id, slug: s.slug, name: s.name, author: s.author, summary: s.summary, asked: asked.has(s.id) }));
  return <Library tested={tested} waiting={waiting} start={typeof q === "string" ? q.slice(0, 80) : ""} />;
}
