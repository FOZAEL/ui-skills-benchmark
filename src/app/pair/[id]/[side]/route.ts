import { pairById } from "@/lib/pairs";
import { alone, missing, modeOf, servePage } from "@/lib/serve";

/** Serves one side of a blind pair without giving away who made it. */
export async function GET(req: Request, { params }: RouteContext<"/pair/[id]/[side]">) {
  const { id, side } = await params, p = pairById(id);
  if (!p || (side !== "a" && side !== "b")) return missing();
  if (alone(req)) return new Response(null, { status: 303, headers: { Location: "/vote", Vary: "Sec-Fetch-Dest" } });
  return servePage(side === "a" ? p.a_id : p.b_id, modeOf(req.url), "private, max-age=600");
}
