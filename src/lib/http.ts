import "server-only";

/** Browsers say where a request came from. Anything another site started is turned away. */
export function fromElsewhere(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && site !== "none";
}
export const fail = (status: number, error: string) => Response.json({ error }, { status });
