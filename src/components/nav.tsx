"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const at = (path: string, href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);

export function NavLinks({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return links.map(([href, name]) => <Link key={href} href={href} aria-current={at(path, href)}>{name}</Link>);
}
export function VoteLink() {
  return <Link className="btn primary small" href="/vote" aria-current={at(usePathname(), "/vote")}>Vote on a pair</Link>;
}
