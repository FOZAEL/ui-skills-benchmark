"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Overview"], ["/admin/pages", "Pages"], ["/admin/skills", "Skills"], ["/admin/prompts", "Page types and prompts"], ["/admin/models", "AI models"], ["/admin/votes", "Votes"], ["/admin/voters", "Voters"], ["/admin/suggestions", "Suggestions"], ["/admin/data", "Import and backup"], ["/admin/settings", "Settings"]];

export function AdminLinks({ fresh }: { fresh: number }) {
  const path = usePathname();
  return LINKS.map(([href, name]) => <Link key={href} href={href} aria-current={path === href || (href !== "/admin" && path.startsWith(`${href}/`)) ? "page" : undefined}>{name}{href === "/admin/suggestions" && fresh > 0 && <span className="num">{fresh} new</span>}</Link>);
}
