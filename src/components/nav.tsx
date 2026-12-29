"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [["/skills", "Skills"], ["/compare", "Compare"], ["/ranking", "Ranking"]];

/** The main menu. It floats at the bottom of the window, but stays put where it would cover the vote buttons. */
export function Dock() {
  const path = usePathname(), at = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);
  return (
    <nav className={`dock ${at("/vote") ? "still" : ""}`} aria-label="Main">
      {PAGES.map(([href, name]) => <Link key={href} href={href} aria-current={at(href)}>{name}</Link>)}
      <Link className="go" href="/vote" aria-current={at("/vote")}>Vote<span> on a pair</span></Link>
    </nav>
  );
}
