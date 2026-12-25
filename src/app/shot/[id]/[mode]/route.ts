import { readFile } from "node:fs/promises";
import path from "node:path";
import { isAdmin } from "@/lib/auth";
import { OUTPUT_DIR } from "@/lib/db";
import { outputById } from "@/lib/queries";
import { missing } from "@/lib/serve";

export async function GET(_: Request, { params }: RouteContext<"/shot/[id]/[mode]">) {
  const { id, mode } = await params, o = outputById(id);
  if (!o?.thumbs || (mode !== "light" && mode !== "dark") || (o.state !== "live" && !(await isAdmin()))) return missing();
  const file = await readFile(path.join(OUTPUT_DIR, `${o.id}-${mode}.webp`)).catch(() => null);
  if (!file) return missing();
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "image/webp", "Cache-Control": o.state === "live" ? "public, max-age=604800" : "no-store" } });
}
