import Link from "next/link";
import { SkillsByType } from "@/components/tables";
import { Wipe } from "@/components/wipe";
import { board, featured } from "@/lib/queries";
import { slot } from "@/lib/types";

const FAIR = [
  ["Same list, one try", "Each skill gets the same prompts on each model, and every page is made in light and dark. We publish the first result and never tidy it up."],
  ["Names stay hidden until you vote", "You see two pages marked A and B. The skill and model appear after your vote, and only those blind votes move the ranking."],
  ["Every skill has to beat no skill", "We call the gap lift. A skill with a lift near zero gave you what the model would have made without it."],
];
const count = (n: number, one: string, many: string) => ({ n, label: n === 1 ? one : many });

export default function Home() {
  const b = board(), f = featured(b), base = b.skills.find((s) => s.baseline), s = b.skills.find((x) => x.slug === f?.skill), t = b.types.find((x) => x.slug === f?.type), m = b.models.find((x) => x.slug === f?.model);
  const facts = [count(b.skills.filter((x) => !x.baseline).length, "skill", "skills"), count(b.models.length, "AI model", "AI models"), count(b.types.length, "page type", "page types")];
  return (
    <>
      <section className="wrap hero">
        <div className="stack" style={{ gap: 24 }}>
          <h1>See what a design skill really changes</h1>
          <p className="lead" style={{ maxWidth: 520 }}>Every skill gets the same prompts on the same AI models. Compare the pages they make, or vote on them without seeing the names.</p>
          <div className="tools" style={{ paddingTop: 4 }}><Link className="btn primary" href="/vote">Vote on a pair</Link><Link className="btn" href="/skills">Browse skills</Link></div>
          <dl className="facts">{facts.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.n}</dd></div>)}</dl>
        </div>
        {f && s && t && m && base && <Wipe name={s.name} page={`${t.name} by ${m.name}`} withSkill={s.baseline ? undefined : b.shots[slot(s.slug, m.slug, t.slug)]} without={b.shots[slot(base.slug, m.slug, t.slug)]} start={60} />}
      </section>
      <section className="wrap" aria-label="Results table" style={{ paddingBottom: 88 }}>
        {b.skills.length && b.models.length && b.types.length ? <SkillsByType board={b} start={f?.model ?? b.models[0].slug} /> : <p className="note">The first pages are on their way. Add skills, AI models and page types in the admin page to fill this table.</p>}
      </section>
      <section className="band">
        <div className="wrap fair"><h2>How the test stays fair</h2><div>{FAIR.map(([h, p]) => <article key={h}><h3>{h}</h3><p>{p}</p></article>)}</div></div>
      </section>
    </>
  );
}
