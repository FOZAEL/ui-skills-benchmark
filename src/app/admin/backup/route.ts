import { Zip, ZipPassThrough } from "fflate";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { isAdmin } from "@/lib/auth";
import { DATA_DIR, db, newId, OUTPUT_DIR } from "@/lib/db";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Streams the database and every page as one zip. The signing key is left out on purpose. */
export async function GET() {
  if (!(await isAdmin())) return fail(403, "Sign in first.");
  const copy = path.join(DATA_DIR, `backup-${newId()}.db`);
  await db().backup(copy);
  const list = [["arena.db", copy], ...readdirSync(OUTPUT_DIR).map((f) => [`outputs/${f}`, path.join(OUTPUT_DIR, f)])];
  let zip: Zip, i = 0;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      zip = new Zip((err, chunk, last) => {
        if (err) return c.error(err);
        c.enqueue(chunk);
        if (last) c.close();
      });
    },
    pull() {
      if (i >= list.length) return;
      const [name, file] = list[i++], entry = new ZipPassThrough(name);
      zip.add(entry);
      entry.push(new Uint8Array(readFileSync(file)), true);
      if (i === 1) rmSync(copy, { force: true });
      if (i === list.length) zip.end();
    },
    cancel: () => rmSync(copy, { force: true }),
  });
  return new Response(body, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="arena-backup-${new Date().toISOString().slice(0, 10)}.zip"`, "Cache-Control": "no-store" } });
}
