import { unzipSync } from "fflate";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { importBundle, type Manifest } from "@/lib/bundle";
import { fail, fromElsewhere } from "@/lib/http";

const MAX = 400_000_000;

export async function POST(req: Request) {
  if (fromElsewhere(req) || !(await isAdmin())) return fail(403, "Sign in again, then retry.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return fail(413, "That file is larger than 400 MB.");
  try {
    let size = 0;
    const files = unzipSync(new Uint8Array(await req.arrayBuffer()), {
      filter: (f) => {
        size += f.originalSize;
        if (size > MAX * 2) throw new Error("too big");
        return /\.(json|html|webp)$/.test(f.name);
      },
    });
    const at = Object.keys(files).filter((n) => /(^|\/)manifest\.json$/.test(n)).sort((a, b) => a.length - b.length)[0];
    if (!at) return fail(400, "This zip has no manifest.json, so it is not a results file.");
    const root = at.slice(0, -"manifest.json".length), report = importBundle(JSON.parse(Buffer.from(files[at]).toString("utf8")) as Manifest, (f) => (files[root + f] ? Buffer.from(files[root + f]) : null), "import");
    revalidatePath("/", "layout");
    return Response.json(report);
  } catch (e) {
    console.error("Import failed", e);
    return fail(400, "That file could not be read. Check that it is a results file and try again.");
  }
}
