import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminLinks } from "@/components/admin-nav";
import { Mark } from "@/components/icons";
import { ModeSwitch } from "@/components/mode";
import { requireAdmin } from "@/lib/auth";
import { db, setting } from "@/lib/db";
import { logout } from "../actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const fresh = (db().prepare("SELECT COUNT(*) n FROM suggestions WHERE status = 'new'").get() as { n: number }).n;
  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="Admin">
        <Link className="logo" href="/admin"><Mark size={22} />{setting("site_name")}</Link>
        <AdminLinks fresh={fresh} />
        <div style={{ flex: 1, minHeight: 20 }} />
        <div style={{ padding: "0 10px 10px" }}><ModeSwitch /></div>
        <Link href="/">Open the site</Link>
        <form action={logout}><button>Sign out</button></form>
      </nav>
      <main className="admin-main">{children}</main>
    </div>
  );
}
