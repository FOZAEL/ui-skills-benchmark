import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { clientIp, isHttps } from "./auth";
import { db, newId, secret } from "./db";

const COOKIE = "arena_visitor";

/** A random id per browser. It stops repeat votes and points to the person who gave their details. Call from a route handler or action. */
export async function visitor(): Promise<string> {
  const jar = await cookies(), old = jar.get(COOKIE)?.value;
  if (old && /^[\w-]{12,40}$/.test(old)) return old;
  const id = newId(15);
  jar.set(COOKIE, id, { httpOnly: true, sameSite: "lax", secure: await isHttps(), path: "/", maxAge: 365 * 86400 });
  return id;
}
/** Addresses are stored only as a keyed hash that changes every month. */
export async function ipHash() {
  return createHmac("sha256", secret()).update(`${new Date().toISOString().slice(0, 7)}|${await clientIp()}`).digest("base64url").slice(0, 22);
}

const count = (sql: string, ...a: unknown[]) => (db().prepare(sql).get(...a) as { n: number }).n;
export function tooManyVotes(voter: string, ip: string) {
  const t = Date.now();
  return (
    count("SELECT COUNT(*) n FROM votes WHERE voter = ? AND created_at > ?", voter, t - 10 * 60_000) >= 60 ||
    count("SELECT COUNT(*) n FROM votes WHERE ip = ? AND created_at > ?", ip, t - 60 * 60_000) >= 400
  );
}
export const tooManySuggestions = (ip: string) => count("SELECT COUNT(*) n FROM suggestions WHERE ip = ? AND created_at > ?", ip, Date.now() - 864e5) >= 10;
