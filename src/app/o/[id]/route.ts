import { isAdmin } from "@/lib/auth";
import { outputById } from "@/lib/queries";
import { alone, missing, modeOf, servePage } from "@/lib/serve";

export async function GET(req: Request, { params }: RouteContext<"/o/[id]">) {
  const o = outputById((await params).id);
  if (!o || (o.state !== "live" && !(await isAdmin()))) return missing();
  // These are made-up pages, some with login or payment forms, so they only open inside the site.
  if (alone(req)) return new Response(null, { status: 303, headers: { Location: "/compare", Vary: "Sec-Fetch-Dest" } });
  return servePage(o.id, modeOf(req.url), o.state === "live" ? "public, max-age=3600" : "no-store");
}
