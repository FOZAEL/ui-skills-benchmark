/**
 * Turns finished pages into a results bundle for the site.
 *
 *   node tools/bundle.mjs <runs folder> <plan.json> <output folder>
 *
 * The runs folder holds <skill, or its "folder" in the plan>/<page type>/<model>/index.html. plan.json is a manifest without "outputs".
 * For each page this packs its Google Fonts into the file, takes a light and a dark picture and adds it to manifest.json.
 * Time and tokens come from result.json, which Claude Code and the Antigravity CLI write in their own forms. Nothing is estimated: a missing figure stays missing.
 * The page itself is not changed in any other way. Needs Playwright and sharp. Pages already in the output folder are reused.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { CSP, prepare } from "../src/lib/sandbox.ts";

const require = createRequire(import.meta.url), sharp = require("sharp");
const { chromium } = (() => { try { return require("playwright"); } catch { return createRequire("/")("playwright"); } })();
const [runs, planFile, out] = process.argv.slice(2);
if (!out) throw new Error("Usage: node tools/bundle.mjs <runs folder> <plan.json> <output folder>");
const plan = JSON.parse(readFileSync(planFile, "utf8"));
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

const cache = new Map();
const get = (url) => cache.get(url) ?? cache.set(url, (async () => {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { "User-Agent": UA } }).catch(() => null);
    if (r?.ok) return Buffer.from(await r.arrayBuffer());
    if (r?.status === 400 || i === 3) return null; // 400: the page asked for a font or weight that does not exist
    await new Promise((d) => setTimeout(d, 800 * 2 ** i));
  }
})()).get(url);

/** Packs the fonts a page links to into the page, keeping only the character sets it uses. */
async function packFonts(html) {
  const urls = new Set(), note = (u) => (urls.add(u.replace(/&amp;/g, "&").replace(/^\/\//, "https://")), "");
  let page = html
    .replace(/<link\b[^>]*?href\s*=\s*["']((?:https:)?\/\/fonts\.googleapis\.com\/css[^"']*)["'][^>]*>/gi, (_, u) => note(u))
    .replace(/@import\s+(?:url\()?\s*["']?((?:https:)?\/\/fonts\.googleapis\.com\/[^"')]+)["']?\s*\)?\s*;/gi, (_, u) => note(u))
    .replace(/<link\b[^>]*?fonts\.(?:googleapis|gstatic)\.com[^>]*>/gi, "");
  if (!urls.size) return { page: html, missing: [] };
  const chars = new Set([...html].map((c) => c.codePointAt(0))), faces = new Map(), missing = [];
  for (const u of urls) {
    const css = (await get(u))?.toString("utf8");
    if (!css) { missing.push(u); continue; }
    for (const [, body] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
      const pick = (k) => new RegExp(`${k}:\\s*([^;]+);`).exec(body)?.[1].trim() ?? "", src = /url\(([^)]+)\)/.exec(body)?.[1], range = pick("unicode-range");
      const used = !range || range.split(",").some((r) => { const [a, b] = r.trim().slice(2).split("-").map((x) => parseInt(x, 16)); for (const c of chars) if (c > 127 ? c >= a && c <= (b ?? a) : a === 0) return true; return false; });
      if (!src || !used) continue;
      // Variable fonts repeat one file for every weight, so join those into one rule.
      const key = [pick("font-family"), pick("font-style"), pick("font-stretch"), src].join("|"), w = pick("font-weight").split(/\s+/).map(Number), old = faces.get(key);
      faces.set(key, { family: pick("font-family"), style: pick("font-style"), stretch: pick("font-stretch"), src, range, lo: Math.min(old?.lo ?? 1e4, ...w), hi: Math.max(old?.hi ?? 0, ...w) });
    }
  }
  let rules = "";
  for (const f of faces.values()) {
    const file = await get(f.src);
    if (!file) { missing.push(f.src); continue; }
    rules += `@font-face{font-family:${f.family};font-style:${f.style};font-weight:${f.lo === f.hi ? f.lo : `${f.lo} ${f.hi}`};${f.stretch ? `font-stretch:${f.stretch};` : ""}font-display:block;src:url(data:font/woff2;base64,${file.toString("base64")}) format("woff2");${f.range ? `unicode-range:${f.range}` : ""}}\n`;
  }
  const style = `<style>/* Fonts packed in by the arena */\n${rules}</style>`;
  page = /<\/head>/i.test(page) ? page.replace(/<\/head>/i, () => `${style}</head>`) : style + page;
  return { page, missing };
}

const browser = await chromium.launch();
async function shoot(html, mode) {
  const tab = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), errors = [];
  tab.on("pageerror", (e) => errors.push(e.message));
  await tab.route("**/*", (r) => (r.request().url() === "http://arena.test/" ? r.fulfill({ contentType: "text/html; charset=utf-8", headers: { "Content-Security-Policy": CSP }, body: prepare(html, mode) }) : r.abort()));
  await tab.goto("http://arena.test/", { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready.then(() => 0));
  await tab.waitForTimeout(1500);
  const png = await tab.screenshot(), stats = await sharp(png).stats(), size = await tab.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
  await tab.close();
  return { webp: await sharp(png).webp({ quality: 82 }).toBuffer(), light: stats.channels.slice(0, 3).reduce((s, c) => s + c.mean, 0) / 3, spread: Math.max(...stats.channels.slice(0, 3).map((c) => c.stdev)), errors, size };
}

/** Time and tokens for one run. written has the thinking in it, read is new text, again is text read back from the cache. */
function usage(dir) {
  const file = path.join(dir, "result.json");
  if (!existsSync(file)) return;
  const r = JSON.parse(readFileSync(file, "utf8")), all = (o) => ({ ...o, tokens: o.written + o.read + o.again });
  // Claude Code: modelUsage has every call, also the ones made by helpers.
  if (r.modelUsage) {
    const sum = (k) => Object.values(r.modelUsage).reduce((n, m) => n + (m[k] ?? 0), 0);
    return all({ seconds: Math.round(r.duration_ms / 1000), written: sum("outputTokens"), read: sum("inputTokens") + sum("cacheCreationInputTokens"), again: sum("cacheReadInputTokens") });
  }
  // Antigravity CLI: its total is input + output, with thinking inside output. Text read back from the cache is counted apart from both.
  if (typeof r.duration_seconds === "number" && r.usage) {
    const { input_tokens: read = 0, output_tokens: written = 0, cache_read_tokens: again = 0, total_tokens: total } = r.usage;
    if (total !== read + written) throw new Error(`${file}: the token counts do not add up`);
    return all({ seconds: Math.round(r.duration_seconds), written, read, again });
  }
}

const jobs = plan.types.flatMap((t) => plan.skills.flatMap((s) => plan.models.map((m) => ({ s, m, t })))), outputs = [], notes = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let j; (j = jobs.shift()); ) {
    const { s, m, t } = j, name = `${s.slug}/${t.slug}/${m.slug}`, dir = path.join(runs, s.folder ?? s.slug, t.slug, m.slug), src = path.join(dir, "index.html");
    if (!existsSync(path.join(dir, "done")) || !existsSync(src)) continue;
    const raw = readFileSync(src, "utf8"), hash = createHash("sha256").update(raw).digest("hex").slice(0, 16), base = `pages/${name}`, file = path.join(out, `${base}.html`), stamp = path.join(out, `${base}.json`);
    let info = existsSync(stamp) ? JSON.parse(readFileSync(stamp, "utf8")) : null;
    if (info?.hash !== hash) {
      const { page, missing } = await packFonts(raw), [light, dark] = [await shoot(page, "light"), await shoot(page, "dark")];
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, page);
      writeFileSync(path.join(out, `${base}-light.webp`), light.webp);
      writeFileSync(path.join(out, `${base}-dark.webp`), dark.webp);
      const seen = [...missing.map((u) => `font not found: ${u}`), ...new Set([...light.errors, ...dark.errors].map((e) => `script error: ${e}`))];
      if (light.light - dark.light < 25) seen.push(`dark version looks like the light one (${light.light.toFixed(0)} and ${dark.light.toFixed(0)})`);
      if (light.spread < 6 || dark.spread < 6) seen.push("first view looks empty");
      if (light.size[0] > 1450) seen.push(`wider than the window (${light.size[0]} px)`);
      info = { hash, kb: Math.round(page.length / 1024), height: light.size[1], notes: seen };
      writeFileSync(stamp, JSON.stringify(info));
    }
    const ask = path.join(dir, "prompt.txt");
    outputs.push({ skill: s.slug, model: m.slug, type: t.slug, html: `${base}.html`, light: `${base}-light.webp`, dark: `${base}-dark.webp`, prompt: existsSync(ask) ? readFileSync(ask, "utf8").trim() : t.prompt, meta: usage(dir) });
    if (!outputs.at(-1).meta) notes.push(`${name}: no time or tokens were recorded`);
    for (const n of info.notes) notes.push(`${name}: ${n}`);
  }
}));
await browser.close();
outputs.sort((a, b) => a.html.localeCompare(b.html));
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ ...plan, outputs }, null, 1));
console.log(`${outputs.length} pages in ${out}`);
for (const n of notes.sort()) console.log(`- ${n}`);
