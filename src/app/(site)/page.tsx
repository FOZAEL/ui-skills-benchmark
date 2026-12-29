import Link from "next/link";
import { Arrow } from "@/components/icons";
import { RankTable } from "@/components/rank";
import { PageShot } from "@/components/shot";
import { Stage } from "@/components/stage";
import { setting } from "@/lib/db";
import { board, featured, shotOf } from "@/lib/queries";
import { standings } from "@/lib/standings";
import { plural, sentence, type Shot } from "@/lib/types";

const FAIR = [
  ["Same list, one try", "Each skill gets the same prompts on each model, and every page is made in light and dark. We publish the first result and never tidy it up."],
  ["Names stay hidden until you vote", "You see two pages marked A and B. The skill and model appear after your vote, and only those blind votes move the ranking."],
  ["Every skill has to beat no skill", "We call the gap lift. A skill with a lift near zero gave you what the model would have made without it."],
];

/** Narrow slices of real pages, for the two big links under the title. */
const Peek = ({ shots, marks }: { shots: Shot[]; marks?: string }) => shots.length > 1 && <span className="peek" aria-hidden>{shots.map((s, i) => <span key={s.id}><PageShot shot={s} alt="" />{marks && <b>{marks[i]}</b>}</span>)}</span>;

export default function Home() {
  const b = board(), f = featured(b), skills = b.skills.filter((s) => !s.baseline), base = b.skills.find((s) => s.baseline), need = Number(setting("min_votes")) || 20, rank = standings("skills");
  const peeks = skills.map((s) => shotOf(b, s.slug)).filter((s) => !!s).slice(0, 5);
  // The slider opens on the first two skills, or on one skill and no skill.
  const left = f && skills.find((s) => s.slug === f.skill), right = skills.find((s) => s !== left) ?? base;
  return (
    <>
      <section className="wrap hero">
        <h1 className="huge">See what a design skill really changes</h1>
        <p className="lead"><b>{skills.length && b.models.length && b.types.length ? `${sentence(plural(skills.length, "skill"))} ${skills.length === 1 ? "gets" : "get"} the same ${plural(b.types.length, "prompt")} on the same ${plural(b.models.length, "AI model")}.` : "Every skill gets the same prompts on the same AI models."}</b> Compare the pages they make, or vote on them without seeing the names.</p>
        <div className="doors">
          <Link href="/vote"><span><b>Vote on a pair</b>Names stay hidden until you vote</span><Peek shots={peeks.length > 2 ? peeks.slice(1, 3) : peeks.slice(0, 2)} marks="AB" /><Arrow /></Link>
          <Link href="/skills"><span><b>Browse skills</b>See the pages each one made</span><Peek shots={peeks} /><Arrow /></Link>
        </div>
      </section>
      {rank.rows.length > 1 && (
        <section className="wrap home-rank" aria-labelledby="rank">
          <div className="between">
            <div><h2 id="rank">Which skills earn their install</h2><p className="lead">{rank.rated ? "Ratings come from blind votes. Lift shows how far a skill beats the same model working without one." : `Ratings come from blind votes. The first ones appear at ${need} votes. Until then the order below shows votes, not quality.`}</p></div>
            <Link className="btn" href="/ranking">See the full ranking</Link>
          </div>
          <RankTable {...rank} need={need} />
        </section>
      )}
      {f && left && right ? <Stage board={b} model={f.model} start={{ type: f.type, left: left.slug, right: right.slug }} /> : <section className="wrap page"><p className="note">The first pages are on their way. Add skills, AI models and page types in the admin page to fill this space.</p></section>}
      <section className="line-top">
        <div className="wrap fair"><h2>How the test stays fair</h2><div>{FAIR.map(([h, p]) => <article key={h}><h3>{h}</h3><p>{p}</p></article>)}</div></div>
      </section>
    </>
  );
}
