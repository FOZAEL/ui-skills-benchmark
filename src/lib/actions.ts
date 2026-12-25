"use server";
import { revalidatePath } from "next/cache";
import { db, now } from "./db";
import { ipHash, tooManySuggestions, visitor } from "./visitor";

export type Said = { ok: boolean; text: string } | null;

/** Takes a public GitHub link and puts it in the admin's list. */
export async function suggestSkill(_: Said, form: FormData): Promise<Said> {
  const raw = String(form.get("url") ?? "").trim(), m = /^https:\/\/github\.com\/([\w.-]{1,40})\/([\w.-]{1,100})(\/[\w./-]{0,200})?$/.exec(raw);
  if (!m) return { ok: false, text: "Paste a link that starts with https://github.com/ and names a repository." };
  const url = raw.replace(/\/+$/, ""), voter = await visitor(), ip = await ipHash();
  if (db().prepare("SELECT 1 FROM suggestions WHERE url = ? COLLATE NOCASE").get(url)) return { ok: true, text: "Someone already suggested this one. It is on our list." };
  if (tooManySuggestions(ip)) return { ok: false, text: "That is enough suggestions for today. Please come back tomorrow." };
  db().prepare("INSERT INTO suggestions (url, voter, ip, created_at) VALUES (?, ?, ?, ?)").run(url, voter, ip, now());
  return { ok: true, text: "Thank you. We read it for unsafe instructions before we test it." };
}

/** Adds or takes back this visitor's request to test a waiting skill. */
export async function requestTest(skillId: number) {
  const voter = await visitor();
  if (!db().prepare("SELECT 1 FROM skills WHERE id = ? AND status = 'waiting'").get(Number(skillId))) return;
  const gone = db().prepare("DELETE FROM requests WHERE skill_id = ? AND voter = ?").run(skillId, voter);
  if (!gone.changes) db().prepare("INSERT INTO requests (skill_id, voter, created_at) VALUES (?, ?, ?)").run(skillId, voter, now());
  revalidatePath("/skills");
}
