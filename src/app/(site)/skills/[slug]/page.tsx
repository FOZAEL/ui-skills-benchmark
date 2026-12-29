import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy";
import { By } from "@/components/names";
import { TypesByModel } from "@/components/tables";
import { setting } from "@/lib/db";
import { activeModels, baseSkill, board, costs, filesOf, logoOf, skillBySlug } from "@/lib/queries";
import { rateSkills } from "@/lib/rating";
import { plural, sentence, signed, slot } from "@/lib/types";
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
  const b = board(), base = baseSkill(), files = filesOf(s), me = b.skills.find((x) => x.slug === s.slug), need = setting("min_votes");
  const lifts = Object.fromEntries(activeModels().map((m) => {
    const r = base ? rateSkills([s.id], base.id, { modelId: m.id })[0].rating : null;
    return [m.slug, r === null ? null : r - 1000];
  }));
  const cost = me && costs("skills").find((c) => c.id === s.id), vs = (r?: number | null) => (r ? `${times(r)} no skill` : "for one page"), votes = me?.votes ?? 0;
  const stats = [
    me?.lift == null ? ["Rating", "Not yet", `${votes} of ${need} blind votes`] : ["Rating", (1000 + me.lift).toLocaleString("en-US"), `lift ${signed(me.lift)}, ${votes.toLocaleString("en-US")} blind votes`],
    ...(cost?.seconds != null ? [["Time per page", clock(cost.seconds), vs(cost.slower)]] : []),
    ...(cost?.tokens != null ? [["Tokens per page", many(cost.tokens), vs(cost.heavier)]] : []),
  ];
  const made = b.types.filter((t) => b.models.some((m) => b.shots[slot(s.slug, m.slug, t.slug)])).length;
  const about = [s.files_note, s.license && `Licence: ${s.license}.`].filter(Boolean).join(" ");
  return (
    <>
      <section className="wrap skill-top">
        <nav className="crumb" aria-label="Breadcrumb"><Link href="/skills">Skills</Link><span aria-hidden>/</span><span>{s.name}</span></nav>
        <div className="skill-head">
          <div>
            <h1 className="huge">{s.name}</h1>
            <p className="lead">{s.summary}</p>
            <By who={{ author: s.author, logo: logoOf(s) }} />
            <div className="tools">
              {me && <Link className="btn primary" href={`/compare?a=${s.slug}`}>Compare with another skill</Link>}
              {s.repo_url && <a className="btn" href={s.repo_url} rel="noreferrer">View the source</a>}
            </div>
          </div>
          {(s.install_cmd || me) && (
            <div className="install">
              {s.install_cmd && <div className="command"><div><h2>Install in Claude Code</h2><CopyButton text={s.install_cmd} /></div><code>{s.install_cmd}</code></div>}
              {me && <dl className="stats">{stats.map(([l, v, n]) => <div key={l}><dt>{l}</dt><dd className="big">{v}</dd><dd>{n}</dd></div>)}</dl>}
            </div>
          )}
        </div>
      </section>
      <section className="wrap made" aria-labelledby="made">
        <h2 id="made">Every page it made</h2>
        {me && made ? <><p className="lead">{sentence(plural(made, "prompt"))} on {plural(b.models.length, "AI model")}, first result each time.</p><TypesByModel board={b} skill={s.slug} lifts={lifts} /></> : <p className="lead">This skill is waiting for a test. Its pages appear here once it has run on every model.</p>}
      </section>
      <section className="line-top"><div className="wrap split">
        <div>
          <h2>What you install</h2>
          <p className="mut">{about}{s.source_ref && <> {me ? "Tested" : "Checked"} at version <span className="mono">{s.source_ref.slice(0, 7)}</span>.</>}</p>
          {files.length > 0 && (
            <table className="table files">
              <thead><tr><th scope="col" style={{ width: "26%" }}>Name</th><th scope="col">What it holds</th><th scope="col" className="right" style={{ width: "22%" }}>Size</th></tr></thead>
              <tbody>{files.map((f) => <tr key={f.name}><th scope="row">{f.name}</th><td>{f.what}</td><td className="right num">{f.size}</td></tr>)}</tbody>
            </table>
          )}
        </div>
        <div>
          <h2>Safety check: {s.safety === "passed" ? "passed" : s.safety === "failed" ? "failed" : "not done yet"}</h2>
          <p className="mut">{s.safety_note || "Every skill is read for hidden instructions and unsafe code before it runs."}</p>
        </div>
      </div></section>
    </>
  );
}
