import { isAdmin } from "@/lib/auth";
import { fail } from "@/lib/http";
import { listPeople } from "@/lib/people";

export const dynamic = "force-dynamic";

// A spreadsheet runs a cell that starts with one of these, so such a cell gets a quote in front.
const cell = (v: string | number) => `"${String(v).replace(/^(?=[=+\-@\t\r])/, "'").replaceAll('"', '""')}"`;
const day = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 16).replace("T", " ") : "");

export async function GET() {
  if (!(await isAdmin())) return fail(403, "Sign in first.");
  const rows = listPeople().map((p) => [p.email, p.x_name, `https://x.com/${p.x_name}`, p.votes - p.off, p.off, p.browsers, day(p.first), day(p.last)]);
  const text = [["Email", "X username", "X profile", "Votes counted", "Votes removed", "Browsers", "First vote (UTC)", "Last vote (UTC)"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(`\uFEFF${text}\r\n`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="voters-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
