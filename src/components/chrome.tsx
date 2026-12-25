import Link from "next/link";
import { setting } from "@/lib/db";
import { testedSkills } from "@/lib/queries";
import { Mark, Search } from "./icons";
import { NavLinks, VoteLink } from "./nav";

export function Header() {
  const name = setting("site_name");
  return (
    <header className="head">
      <div className="wrap">
        <Link className="logo" href="/" aria-label={`${name}, home`}><Mark />{name}</Link>
        <nav className="nav" aria-label="Main"><NavLinks links={[["/skills", "Skills"], ["/compare", "Compare"], ["/ranking", "Ranking"]]} /></nav>
        <form className="find" action="/skills" role="search"><Search /><input type="search" name="q" placeholder="Search skills" aria-label="Search skills" /></form>
        <VoteLink />
      </div>
    </header>
  );
}

export function Footer() {
  const name = setting("site_name"), skills = testedSkills().filter((s) => !s.baseline && s.repo_url).slice(0, 6);
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-top">
          <div>
            <h2>Your vote decides which skills rank first</h2>
            <p className="say">Pick the better of two pages. You see who made them after you vote.</p>
            <div className="tools" style={{ paddingTop: 26 }}><Link className="btn primary" href="/vote">Vote on a pair</Link><Link className="btn" href="/skills#suggest">Suggest a skill</Link></div>
          </div>
          <nav aria-label="Explore">
            <h3>Explore</h3>
            <ul>
              <li><Link href="/skills">Skill library</Link></li>
              <li><Link href="/compare">Compare outputs</Link></li>
              <li><Link href="/ranking">Ranking</Link></li>
              <li><Link href="/vote">Blind vote</Link></li>
            </ul>
          </nav>
          {skills.length > 0 && (
            <nav aria-label="Skills on GitHub">
              <h3>Skills on GitHub</h3>
              <ul>{skills.map((s) => <li key={s.id}><a href={s.repo_url} rel="noreferrer">{s.name}</a></li>)}</ul>
            </nav>
          )}
        </div>
        <div className="foot-end">
          <Link className="logo" href="/" aria-label={`${name}, home`}><Mark size={22} left="#F1F3F6" right="#5C8BFF" />{name}</Link>
          <p>The pages shown here were made by AI models and are not real products. Skill names belong to their authors.</p>
        </div>
      </div>
    </footer>
  );
}
