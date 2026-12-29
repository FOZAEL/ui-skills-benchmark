"use client";
import Link from "next/link";
import { startTransition, useActionState, useState, useTransition } from "react";
import { requestTest, suggestSkill } from "@/lib/actions";
import type { Logo, Shot } from "@/lib/types";
import { By } from "./names";
import { PageShot } from "./shot";

type Skill = { slug: string; name: string; author: string; logo?: Logo; summary: string };
export type Tested = Skill & { votes: number; rated: string | null; pics: { shot: Shot; name: string }[] };
export type Waiting = Skill & { id: number; asked: boolean };

function Ask({ s }: { s: Waiting }) {
  const [busy, go] = useTransition();
  return <button type="button" className={`btn ask ${s.asked ? "primary" : ""}`} aria-pressed={s.asked} disabled={busy} onClick={() => go(() => requestTest(s.id))}>{s.asked ? "Requested" : "Request a test"}</button>;
}

export function Library({ tested, waiting, need, start }: { tested: Tested[]; waiting: Waiting[]; need: number; start: string }) {
  const [q, setQ] = useState(start), [said, send, busy] = useActionState(suggestSkill, null);
  const n = q.trim().toLowerCase(), hit = (s: Skill) => !n || `${s.name} ${s.author} ${s.summary}`.toLowerCase().includes(n);
  const a = tested.filter(hit), b = waiting.filter(hit), none = !a.length && !b.length;
  const type = (v: string) => {
    setQ(v);
    window.history.replaceState(null, "", v.trim() ? `/skills?q=${encodeURIComponent(v.trim())}` : "/skills");
  };
  return (
    <div className="wrap page library">
      <div className="between">
        <div><h1>Find a design skill</h1><p className="lead">{tested.length} {tested.length === 1 ? "skill" : "skills"} tested{waiting.length ? `, ${waiting.length} more waiting for a test` : ""}.</p></div>
        <label className="label find">Search<input className="field" type="search" placeholder="Name, author or purpose" value={q} onChange={(e) => type(e.target.value)} /></label>
      </div>
      <div className="list">
        {a.map((s) => (
          <article key={s.slug}>
            <div>
              <h2><Link href={`/skills/${s.slug}`}>{s.name}</Link></h2>
              <By who={s} />
              <p>{s.summary}</p>
              <div className="toward num">{s.rated ?? <><span aria-hidden><i style={{ width: `${Math.min(100, (s.votes / need) * 100)}%` }} /></span>{s.votes} of {need} votes to a rating</>}</div>
            </div>
            <div className="trio">{s.pics.length ? s.pics.map((p) => <PageShot key={p.shot.id} shot={p.shot} alt={`${p.name} made with ${s.name}`} />) : <span className="none">No pages yet</span>}</div>
          </article>
        ))}
        <p role="status" className={none ? "empty" : "sr"}>{!none ? (n ? `${a.length + b.length} found` : "") : tested.length || waiting.length ? "No skill matches that search. You can suggest it below." : "The first skills are being tested now. You can suggest one below."}</p>
      </div>
      {b.length > 0 && (
        <section className="waiting" aria-labelledby="waiting">
          <h2 id="waiting">Waiting for a test</h2><p className="mut">Requests help us choose what to run next.</p>
          {b.map((s) => <div key={s.slug}><div><h3><Link href={`/skills/${s.slug}`}>{s.name}</Link></h3><By who={s} /></div><p className="mut">{s.summary}</p><Ask s={s} /></div>)}
        </section>
      )}
      <section id="suggest" className="suggest">
        <div><h2>Know a skill we should test?</h2><p className="lead">Paste a public GitHub link. We read every skill for unsafe instructions before we run it.</p></div>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => send(f)); }}>
          <label className="label">GitHub link<input className="field" type="url" name="url" required maxLength={300} placeholder="https://github.com/" /></label>
          <button className="btn primary" disabled={busy}>{busy ? "Sending" : "Suggest skill"}</button>
          <p role="status" className="mut">{said?.text}</p>
        </form>
      </section>
    </div>
  );
}
