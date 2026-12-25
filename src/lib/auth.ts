import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { newId, secret } from "./db";

const COOKIE = "arena_admin", DAYS = 7;
export const MIN_PASSWORD = 12;

const password = () => process.env.ADMIN_PASSWORD ?? "";
/** Null when the password is ready, otherwise what to fix. */
export function passwordProblem(): string | null {
  if (!password()) return "Set ADMIN_PASSWORD in the service's environment, then redeploy.";
  if (password().length < MIN_PASSWORD) return `ADMIN_PASSWORD needs at least ${MIN_PASSWORD} characters. Change it, then redeploy.`;
  return null;
}

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
// The password is part of the signature, so changing it signs everyone out.
const sign = (body: string) => createHmac("sha256", secret()).update(`${body}|${password()}`).digest("base64url");

const tries = new Map<string, number[]>();
function limited(key: string, max: number) {
  const t = Date.now(), recent = (tries.get(key) ?? []).filter((x) => t - x < 15 * 60_000);
  if (tries.size > 5000) tries.clear();
  tries.set(key, recent);
  if (recent.length >= max) return true;
  recent.push(t);
  return false;
}

export async function isHttps() {
  return ((await headers()).get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https";
}
/** The visitor's address as the reverse proxy reports it. */
export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "local";
}

export async function signIn(given: string): Promise<string | null> {
  const problem = passwordProblem();
  if (problem) return problem;
  if (limited(await clientIp(), 8) || limited("everyone", 100)) return "Too many tries. Wait 15 minutes, then try again.";
  if (!same(given, password())) return "That password is not right.";
  const body = `${Date.now() + DAYS * 864e5}.${newId()}`;
  (await cookies()).set(COOKIE, `${body}.${sign(body)}`, { httpOnly: true, sameSite: "lax", secure: await isHttps(), path: "/", maxAge: DAYS * 86400 });
  return null;
}
export async function signOut() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  if (passwordProblem()) return false;
  const v = (await cookies()).get(COOKIE)?.value ?? "", cut = v.lastIndexOf(".");
  if (cut < 0) return false;
  const body = v.slice(0, cut);
  return same(v.slice(cut + 1), sign(body)) && Number(body.split(".")[0]) > Date.now();
}
/** Every admin page and action calls this first. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
