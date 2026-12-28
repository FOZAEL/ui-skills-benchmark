import { revalidatePath } from "next/cache";
import { setting } from "@/lib/db";
import { fail, fromElsewhere } from "@/lib/http";
import { cleanEmail, cleanX } from "@/lib/identity";
import { asked, identify } from "@/lib/people";
import { visitor } from "@/lib/visitor";

/** Takes the email and X username that a visitor's votes belong to. Never says whether they were known before. */
export async function POST(req: Request) {
  if (fromElsewhere(req)) return fail(403, "Please do this on the site itself.");
  if (asked() === "off") return fail(409, "This site does not ask for your details.");
  if (setting("voting") !== "open") return fail(409, "Voting is paused right now.");
  const b = (await req.json().catch(() => null)) as { email?: unknown; x?: unknown } | null;
  const email = cleanEmail(String(b?.email ?? "").slice(0, 300)), x = cleanX(String(b?.x ?? "").slice(0, 300));
  if (!email) return fail(400, "That email address does not look right.");
  if (!x) return fail(400, "That X username does not look right.");
  const done = identify(await visitor(), email, x);
  if (!done) return fail(409, "Vote on a pair first.");
  revalidatePath("/", "layout");
  return Response.json({ votes: done.votes, as: x });
}
