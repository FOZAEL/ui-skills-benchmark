import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy";
import { TypesByModel } from "@/components/tables";
import { setting } from "@/lib/db";
import { activeModels, baseSkill, board, costs, filesOf, skillBySlug } from "@/lib/queries";
import { rateSkills } from "@/lib/rating";
import { signed } from "@/lib/types";
import { clock, many, times } from "@/lib/usage";

const find = (slug: string) => {
  const s = skillBySlug(slug);
  return s && !s.baseline && s.status !== "hidden" ? s : null;
};
export async function generateMetadata({ params }: PageProps<"/skills/[slug]">): Promise<Metadata> {
  const s = find((await params).slug);
  return s ? { title: s.name, description: s.summary } : {};
}

export default async function SkillPage({ params }: PageProps<"/skills/[slug]">) {
  const s = find((await params).slug);
  if (!s) notFound();
  const b = board(), base = baseSkill(), files = filesOf(s), rated = b.skills.filter((x) => x.lift !== null), me = b.skills.find((x) => x.slug === s.slug), place = rated.findIndex((x) => x.slug === s.slug) + 1;
  const lifts = Object.fromEntries(activeModels().map((m) => {
    const r = base ? rateSkills([s.id], base.id, { modelId: m.id })[0].rating : null;
    return [m.slug, r === null ? null : r - 1000];
  }));
  const cost = me && costs("skills").find((c) => c.id === s.id), vs = (r?: number | null) => (r ? `${times(r)} no skill` : "for one page");
  const stats = [
    ["Rank", place ? `${place} of ${rated.length}` : "Not yet", "among rated skills"],
    ["Average lift", me?.lift == null ? "Not yet" : signed(me.lift), me?.lift == null ? `after ${setting("min_votes")} votes` : "over no skill"],
    ["Votes", (me?.votes ?? 0).toLocaleString("en-US"), "all blind"],
    ...(cost?.seconds != null ? [["Time per page", clock(cost.seconds), vs(cost.slower)]] : []),
    ...(cost?.tokens != null ? [["Tokens per page", many(cost.tokens), vs(cost.heavier)]] : []),
    ...(cost?.written != null ? [["Tokens written", many(cost.written), "for one page"]] : []),
  ];
  return (
    <>
      <section className="wrap skill-top">
        <div className="stack" style={{ gap: 18 }}>
          <nav className="crumb" aria-label="Breadcrumb"><Link className="quiet" href="/skills">Skills</Link><span aria-hidden>/</span><span style={{ color: "var(--ink)" }}>{s.name}</span></nav>
          <h1 className="title-xl">{s.name}</h1>
          <p className="lead">{s.summary} {s.author && `Made by ${s.author}.`}</p>
          <div className="tools" style={{ paddingTop: 6 }}>
            {me && <Link className="btn primary" href={`/compare?a=${s.slug}`}>Compare with another skill</Link>}
            {s.repo_url && <a className="btn" href={s.repo_url} rel="noreferrer">View the source</a>}
          </div>
        </div>
        {(s.install_cmd || me) && (
          <div className="card">
            {s.install_cmd && <><div className="between" style={{ alignItems: "center", padding: "12px 12px 12px 22px" }}><h2 style={{ fontSize: 17, letterSpacing: "-0.01em" }}>Install in Claude Code</h2><CopyButton text={s.install_cmd} /></div><code className="code">{s.install_cmd}</code></>}
            {me && <dl className="stats">{stats.map(([l, v, n]) => <div key={l}><dt>{l}</dt><dd className="big">{v}</dd><dd>{n}</dd></div>)}</dl>}
          </div>
        )}
      </section>
      <section className="wrap" aria-label="Results table" style={{ paddingBottom: 88 }}>
        {me ? <TypesByModel board={b} skill={s.slug} lifts={lifts} /> : <p className="note">This skill is waiting for a test. Its pages appear here once it has run on every model.</p>}
      </section>
      <section className="band">
        <div className="wrap split">
          <div className="stack" style={{ gap: 10, maxWidth: 420 }}>
            <h2>What you install</h2>
            {s.files_note && <p className="mut">{s.files_note}</p>}
            {s.license && <p className="mut">Licence: {s.license}.</p>}
            {s.source_ref && <p className="mut">Tested at version <span style={{ font: "400 15px var(--mono)", color: "var(--ink)" }}>{s.source_ref.slice(0, 7)}</span>.</p>}
          </div>
          <div className="stack" style={{ gap: 24 }}>
            {files.length > 0 && (
              <div className="card"><table className="table">
                <thead><tr><th scope="col" style={{ width: "26%" }}>Name</th><th scope="col">What it holds</th><th scope="col" className="right" style={{ width: "20%" }}>Size</th></tr></thead>
                <tbody>{files.map((f) => <tr key={f.name}><th scope="row" style={{ font: "500 15px var(--mono)" }}>{f.name}</th><td className="mut">{f.what}</td><td className="right num">{f.size}</td></tr>)}</tbody>
              </table></div>
            )}
            <div className="note"><div className="tools" style={{ marginBottom: 6 }}><h3>Safety check</h3><span className={`tag ${s.safety === "passed" ? "good" : s.safety === "failed" ? "bad" : ""}`}>{s.safety === "passed" ? "Passed" : s.safety === "failed" ? "Failed" : "Not checked yet"}</span></div><p className="mut">{s.safety_note || "Every skill is read for hidden instructions and unsafe code before it runs."}</p></div>
          </div>
        </div>
      </section>
    </>
  );
}
