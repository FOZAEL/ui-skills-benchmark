"use client";
import Link from "next/link";
import { startTransition, useActionState, useState, useTransition } from "react";
import { requestTest, suggestSkill } from "@/lib/actions";
import type { Shot } from "@/lib/types";
import { Search } from "./icons";
import { PageShot } from "./shot";

export type Tile = { slug: string; name: string; author: string; summary: string; lift: string; shot?: Shot };
export type Waiting = { id: number; slug: string; name: string; author: string; summary: string; asked: boolean };

function Ask({ s }: { s: Waiting }) {
  const [busy, go] = useTransition();
  return <button type="button" className={`btn small ${s.asked ? "on" : ""}`} style={{ minWidth: 148 }} aria-pressed={s.asked} disabled={busy} onClick={() => go(() => requestTest(s.id))}>{s.asked ? "Requested" : "Request a test"}</button>;
}

export function Library({ tested, waiting, start }: { tested: Tile[]; waiting: Waiting[]; start: string }) {
  const [q, setQ] = useState(start), [said, send, busy] = useActionState(suggestSkill, null);
  const n = q.trim().toLowerCase(), hit = (s: { name: string; author: string; summary: string }) => !n || `${s.name} ${s.author} ${s.summary}`.toLowerCase().includes(n);
  const a = tested.filter(hit), b = waiting.filter(hit);
  const type = (v: string) => {
    setQ(v);
    window.history.replaceState(null, "", v.trim() ? `/skills?q=${encodeURIComponent(v.trim())}` : "/skills");
  };
  return (
    <div className="wrap page" style={{ gap: 36 }}>
      <div className="between">
        <div><h1>Find a design skill</h1><p className="sub">{tested.length} {tested.length === 1 ? "skill" : "skills"} tested{waiting.length ? `, ${waiting.length} more waiting for a test` : ""}.</p></div>
        <label className="find" style={{ flex: "0 1 380px" }}><Search /><input className="field" style={{ width: "100%", minHeight: 40, background: "var(--bg)", borderColor: "var(--edge)" }} type="search" aria-label="Search skills by name, author or purpose" placeholder="Search by name, author or purpose" value={q} onChange={(e) => type(e.target.value)} /></label>
      </div>
      <p role="status" className={a.length || b.length ? "sr" : ""} style={{ fontSize: 18 }}>{a.length || b.length ? (n ? `${a.length + b.length} found` : "") : tested.length ? "No skill matches that search. You can suggest it here." : "The first skills are being tested now. You can suggest one here."}</p>
      <div className="tiles">
        {a.map((s) => (
          <Link key={s.slug} className="card tile" href={`/skills/${s.slug}`}>
            {s.shot ? <PageShot shot={s.shot} alt="" /> : <span className="none" style={{ borderRadius: 0 }}>No pages yet</span>}
            <div className="body">
              <div className="between" style={{ alignItems: "baseline", flexWrap: "nowrap", gap: 16 }}><h2>{s.name}</h2><span className="num" style={{ fontSize: 15, fontWeight: 500, whiteSpace: "nowrap" }}>{s.lift}</span></div>
              <span className="mut" style={{ fontSize: 15 }}>by {s.author}</span>
              <p className="mut" style={{ marginTop: 8 }}>{s.summary}</p>
            </div>
          </Link>
        ))}
        <form id="suggest" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => send(f)); }} className="card" style={{ background: "var(--soft)", padding: 28, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 24 }}>
          <div><h2>Suggest a skill</h2><p className="mut" style={{ marginTop: 8 }}>Paste a public GitHub link. We read every skill for unsafe instructions before we run it.</p></div>
          <div className="stack" style={{ gap: 14 }}>
            <label className="label">GitHub link<input className="field" type="url" name="url" required maxLength={300} placeholder="https://github.com/" /></label>
            <button className="btn primary" disabled={busy}>{busy ? "Sending" : "Suggest skill"}</button>
            <p role="status" className="mut" style={{ fontSize: 15 }}>{said?.text}</p>
          </div>
        </form>
      </div>
      {b.length > 0 && (
        <section aria-label="Waiting for a test" className="stack" style={{ gap: 20, paddingTop: 28 }}>
          <h2>Waiting for a test</h2>
          <div className="card">{b.map((s) => (
            <div key={s.slug} className="row wait"><div><h3><Link className="quiet" style={{ textDecoration: "none" }} href={`/skills/${s.slug}`}>{s.name}</Link></h3><span className="mut" style={{ fontSize: 15 }}>by {s.author}</span></div><p className="mut">{s.summary}</p><Ask s={s} /></div>
          ))}</div>
        </section>
      )}
    </div>
  );
}
