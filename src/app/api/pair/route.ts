import { fail, fromElsewhere } from "@/lib/http";
import { nextPair } from "@/lib/pairs";
import { visitor } from "@/lib/visitor";

export async function POST(req: Request) {
  if (fromElsewhere(req)) return fail(403, "Please vote on the site itself.");
  const { skip } = ((await req.json().catch(() => null)) ?? {}) as { skip?: unknown };
  return Response.json(nextPair(await visitor(), typeof skip === "string" ? skip : ""));
}
