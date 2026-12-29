import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Library } from "@/components/library";
import { db, setting } from "@/lib/db";
import { board, listSkills, logoOf } from "@/lib/queries";
import { signed, slot } from "@/lib/types";

export const metadata: Metadata = { title: "Skills" };

export default async function Skills({ searchParams }: PageProps<"/skills">) {
  const q = (await searchParams).q, b = board(), all = listSkills(), voter = (await cookies()).get("arena_visitor")?.value ?? "";
  const asked = new Set((db().prepare("SELECT skill_id FROM requests WHERE voter = ?").all(voter) as { skill_id: number }[]).map((r) => r.skill_id));
  const need = Number(setting("min_votes")) || 20;
  // Each row starts at a different page type, so the library shows range.
  const tested = b.skills.filter((s) => !s.baseline).map((s, i) => {
    const types = [...b.types.slice(i % b.types.length), ...b.types.slice(0, i % b.types.length)];
    const pics = types.flatMap((t) => { const shot = b.models.map((m) => b.shots[slot(s.slug, m.slug, t.slug)]).find(Boolean); return shot ? [{ shot, name: t.name }] : []; }).slice(0, 3);
    return { slug: s.slug, name: s.name, author: s.author, logo: s.logo, summary: all.find((x) => x.slug === s.slug)!.summary, votes: s.votes, rated: s.lift === null ? null : `Rating ${(1000 + s.lift).toLocaleString("en-US")}, lift ${signed(s.lift)}, from ${s.votes.toLocaleString("en-US")} votes`, pics };
  });
  const waiting = all.filter((s) => s.status === "waiting" && !s.baseline).map((s) => ({ id: s.id, slug: s.slug, name: s.name, author: s.author, logo: logoOf(s), summary: s.summary, asked: asked.has(s.id) }));
  return <Library tested={tested} waiting={waiting} need={need} start={typeof q === "string" ? q.slice(0, 80) : ""} />;
}
