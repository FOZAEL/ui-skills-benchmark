import Link from "next/link";
import { setting } from "@/lib/db";
import { Mark } from "./icons";
import { ModeButton } from "./mode";

const PAGES = [["/skills", "Skills"], ["/compare", "Compare"], ["/ranking", "Ranking"], ["/vote", "Vote"]];

export function Header() {
  const name = setting("site_name");
  return <header className="wrap head"><Link className="logo" href="/" aria-label={`${name}, home`}><Mark />{name}</Link><ModeButton /></header>;
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <nav aria-label="Footer">{PAGES.map(([href, name]) => <Link key={href} href={href}>{name}</Link>)}</nav>
        <div>
          <p className="ask">Know a skill we should test? <Link href="/skills#suggest">Suggest it</Link></p>
          <p className="fine">The pages shown here were made by AI models and are not real products. Skill names belong to their authors.</p>
        </div>
      </div>
    </footer>
  );
}
