import { setting } from "@/lib/db";
import { fail, fromElsewhere } from "@/lib/http";
import { castVote } from "@/lib/pairs";
import type { Choice } from "@/lib/types";
import { ipHash, tooManyVotes, visitor } from "@/lib/visitor";

export async function POST(req: Request) {
  if (fromElsewhere(req)) return fail(403, "Please vote on the site itself.");
  if (setting("voting") !== "open") return fail(409, "Voting is paused right now.");
  const b = (await req.json().catch(() => null)) as { pair?: unknown; choice?: unknown; mode?: unknown } | null;
  if (typeof b?.pair !== "string" || !["a", "b", "tie", "bad"].includes(String(b.choice))) return fail(400, "That vote was not complete.");
  const voter = await visitor(), ip = await ipHash();
  if (tooManyVotes(voter, ip)) return fail(429, "That was a lot of votes. Take a short break, then carry on.");
  const reveal = castVote(b.pair, b.choice as Choice, b.mode === "dark" ? "dark" : "light", voter, ip);
  return reveal ? Response.json(reveal) : fail(409, "This pair was already judged or has expired.");
}
