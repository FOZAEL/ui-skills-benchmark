import { db, now, setting } from "./db";
import { isAsked, type Asked } from "./identity";

/**
 * Votes belong to a browser. A person is an email with an X username, and a browser points to
 * the person who used it, so every vote from that browser, old or new, belongs to that person.
 */
export type Round = { done: number; size: number; ask: Asked; as: string | null };

export const asked = (): Asked => { const v = setting("identity"); return isAsked(v) ? v : "required"; };
export const roundSize = () => Math.min(100, Math.max(1, Number(setting("round_size")) || 10));
const handleOf = (browser: string) => (db().prepare("SELECT p.x_name FROM people p JOIN people_browsers b ON b.person_id = p.id WHERE b.browser = ?").get(browser) as { x_name: string } | undefined)?.x_name ?? null;

/** True when a new vote from this browser has to wait for details before it counts. */
export const mustWait = (browser: string) => asked() === "required" && !handleOf(browser);

/** Where this browser is in its round. Waiting votes fill a round. When nothing waits, rounds simply follow each other. */
export function roundOf(browser: string): Round {
  const ask = asked(), as = handleOf(browser), size = roundSize();
  const n = db().prepare("SELECT COUNT(*) total, COALESCE(SUM(pending), 0) waiting FROM votes WHERE voter = ?").get(browser) as { total: number; waiting: number };
  return { done: ask === "required" && !as ? n.waiting : n.total % size, size, ask, as };
}

/** Points a browser, and so all its votes, to a person. Waiting votes count from now on. Returns null when the browser has not voted. */
export function identify(browser: string, email: string, x: string): { votes: number } | null {
  const d = db();
  return d.transaction(() => {
    const { n } = d.prepare("SELECT COUNT(*) n FROM votes WHERE voter = ?").get(browser) as { n: number };
    if (!n) return null;
    d.prepare("INSERT INTO people (email, x_name, created_at) VALUES (?, ?, ?) ON CONFLICT(email, x_name) DO NOTHING").run(email, x, now());
    const { id } = d.prepare("SELECT id FROM people WHERE email = ? AND x_name = ?").get(email, x) as { id: number };
    d.prepare("INSERT INTO people_browsers (browser, person_id) VALUES (?, ?) ON CONFLICT(browser) DO UPDATE SET person_id = excluded.person_id").run(browser, id);
    // Someone who corrects a typo leaves nothing behind under the wrong details.
    d.prepare("DELETE FROM people WHERE id NOT IN (SELECT person_id FROM people_browsers)").run();
    d.prepare("UPDATE votes SET pending = 0 WHERE voter = ?").run(browser);
    return { votes: n };
  })();
}

export type Person = { id: number; email: string; x_name: string; votes: number; off: number; browsers: number; first: number | null; last: number | null };
export const listPeople = () =>
  db().prepare(
    `SELECT p.id, p.email, p.x_name, COUNT(v.id) votes, COALESCE(SUM(v.removed), 0) off, COUNT(DISTINCT b.browser) browsers, MIN(v.created_at) first, MAX(v.created_at) last
     FROM people p LEFT JOIN people_browsers b ON b.person_id = p.id LEFT JOIN votes v ON v.voter = b.browser GROUP BY p.id ORDER BY votes DESC, p.id`,
  ).all() as Person[];
