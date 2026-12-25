import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActForm } from "@/components/admin-ui";
import { Mark } from "@/components/icons";
import { isAdmin, passwordProblem } from "@/lib/auth";
import { setting } from "@/lib/db";
import { login } from "../actions";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export default async function Login() {
  if (await isAdmin()) redirect("/admin");
  const problem = passwordProblem();
  return (
    <main style={{ display: "grid", placeItems: "center", padding: 24, background: "var(--soft)" }}>
      <div className="stack" style={{ width: "100%", maxWidth: 420, gap: 24 }}>
        <Link className="logo" href="/" style={{ margin: 0 }}><Mark />{setting("site_name")}</Link>
        <div className="card">
          <div style={{ padding: "24px 24px 0" }}><h1 style={{ fontSize: 26, letterSpacing: "-0.026em" }}>Admin sign in</h1></div>
          {problem ? <p style={{ padding: 24 }}>{problem}</p> : <ActForm action={login} label="Sign in" busy="Signing in"><label className="label wide">Password<input className="field" type="password" name="password" autoComplete="current-password" required autoFocus /></label></ActForm>}
        </div>
      </div>
    </main>
  );
}
