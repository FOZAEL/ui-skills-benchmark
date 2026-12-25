import { readFile } from "node:fs/promises";
import path from "node:path";
import { OUTPUT_DIR } from "./db";
import { CSP, prepare } from "./sandbox";
import type { Mode } from "./types";

export const modeOf = (url: string): Mode => (new URL(url).searchParams.get("theme") === "dark" ? "dark" : "light");
/** True when a browser tries to open the page in its own tab. */
export const alone = (req: Request) => req.headers.get("sec-fetch-dest") === "document";
export const missing = () => new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain" } });

export async function servePage(id: string, mode: Mode, cache: string) {
  const html = await readFile(path.join(OUTPUT_DIR, `${id}.html`), "utf8").catch(() => null);
  if (html === null) return missing();
  return new Response(prepare(html, mode), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex", "Cache-Control": cache, Vary: "Sec-Fetch-Dest" },
  });
}
