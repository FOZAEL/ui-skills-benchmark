/**
 * Clicks through the whole site in a real browser. Changes data, so only point it at a throwaway copy.
 *
 *   ADMIN_PASSWORD=... node tools/smoke.mjs http://127.0.0.1:3000 [bundle.zip]
 *
 * Needs Playwright and at least two pages for one prompt.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = (() => { try { return createRequire(import.meta.url)("playwright"); } catch { return createRequire("/")("playwright"); } })();
const [base, zip] = process.argv.slice(2), browser = await chromium.launch(), errors = [];
const open = async (path, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: base, acceptDownloads: true, ...opts }), page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  // "Blocked autofocusing" is the browser refusing focus to a locked-in tested page, which is what we want.
  page.on("console", (m) => { if (m.type() === "error" && !/status of (4\d\d)|^Blocked autofocusing/.test(m.text())) errors.push(`${page.url()}: ${m.text()}`); });
  await page.goto(path);
  return page;
};
const btn = (p, name, exact = true) => p.getByRole("button", { name, exact });
let failed = 0;
const check = async (name, run) => {
  try { await run(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split("\n").slice(0, 6).join("\n     ")}`); }
};

await check("the switch turns the whole site dark and is remembered", async () => {
  const p = await open("/");
  await btn(p, "Dark").first().click();
  assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
  assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(13, 15, 19)");
  await p.goto("/skills");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
});
await check("a result opens under its row, slides and closes", async () => {
  const p = await open("/"), cell = p.locator("button.cell").first();
  await cell.click();
  assert.equal(await cell.getAttribute("aria-expanded"), "true");
  await p.locator(".detail h3").waitFor();
  const slider = p.locator(".detail input[type=range]");
  if (await slider.count()) { await slider.focus(); await p.keyboard.press("End"); assert.equal(await slider.inputValue(), "100"); }
  await p.locator(".detail").getByRole("button", { name: "Close" }).click();
  assert.equal(await p.locator(".detail").count(), 0);
});
await check("the header search finds skills", async () => {
  const p = await open("/");
  await p.locator("header input[name=q]").fill("anthropic");
  await p.keyboard.press("Enter");
  await p.waitForURL("**/skills?q=anthropic");
  assert.equal(await p.locator(".tile").count(), 1);
  await p.getByLabel("Search skills by name, author or purpose").fill("zzz");
  await p.getByText("No skill matches that search").waitFor();
});
await check("a skill page shows its table and safety check", async () => {
  const p = await open("/skills");
  await p.locator(".tile").first().click();
  await p.getByRole("heading", { name: "Page types by AI model" }).waitFor();
  await p.getByRole("heading", { name: "Safety check" }).waitFor();
  await btn(p, "Without it").click();
  assert.equal(await btn(p, "Without it").getAttribute("aria-pressed"), "true");
});
await check("compare keeps its choice in the address", async () => {
  const p = await open("/compare"), cells = p.locator("button.cell"), n = await cells.count();
  await cells.nth(n - 1).click();
  assert.match(p.url(), /type=.+&a=.+&b=.+/);
  const names = await p.locator(".duo h2").allTextContents();
  await p.reload();
  assert.deepEqual(await p.locator(".duo h2").allTextContents(), names);
  await btn(p, "Enlarge").first().click();
  await p.locator("dialog[open] iframe").waitFor();
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "detached" });
});
await check("voting hides names, then reveals them, and counts once", async () => {
  const p = await open("/vote");
  await p.getByRole("heading", { name: "Output A" }).waitFor();
  const frames = await p.locator(".duo iframe").evaluateAll((f) => f.map((x) => x.getAttribute("src")));
  assert.ok(frames.every((s) => /^\/pair\/[\w-]+\/[ab]\?theme=light$/.test(s)), frames.join());
  const sent = p.waitForRequest("**/api/vote");
  await btn(p, "A is better").click();
  const req = await sent;
  await p.getByText("Vote counted.").waitFor();
  assert.match(await p.locator(".duo h2").first().textContent(), / on .+, your pick/);
  const again = await p.request.post("/api/vote", { data: req.postDataJSON() });
  assert.equal(again.status(), 409);
  await btn(p, "Next pair").click();
  await p.getByRole("heading", { name: "Output A" }).waitFor();
});
await check("votes from other sites or for other people's pairs are refused", async () => {
  const p = await open("/vote");
  await p.getByRole("heading", { name: "Output A" }).waitFor();
  const id = (await p.locator(".duo iframe").first().getAttribute("src")).split("/")[2], q = await open("/ranking");
  assert.equal((await q.request.post("/api/vote", { data: { pair: id, choice: "a", mode: "light" } })).status(), 409);
  assert.equal((await q.request.post("/api/pair", { headers: { "Sec-Fetch-Site": "cross-site" } })).status(), 403);
});
await check("tested pages are locked in and only open inside the site", async () => {
  const p = await open("/compare"), src = await p.locator(".duo iframe").first().getAttribute("src"), r = await p.request.get(src);
  assert.match(r.headers()["content-security-policy"], /^sandbox allow-scripts; default-src 'none'/);
  await p.goto(src);
  assert.ok(new URL(p.url()).pathname === "/compare");
});
await check("ranking filters live in the address", async () => {
  const p = await open("/ranking");
  await p.getByRole("link", { name: "AI models" }).click();
  await p.waitForURL("**/ranking?by=models");
  await p.getByLabel("Page type").selectOption({ index: 1 });
  await p.waitForURL("**type=*");
  await p.getByRole("link", { name: "Dark", exact: true }).click();
  await p.waitForURL("**mode=dark*");
});
await check("a visitor can suggest a skill and ask for a test", async () => {
  const p = await open("/skills");
  await p.getByLabel("GitHub link").fill("https://example.com/x");
  await btn(p, "Suggest skill").click();
  await p.getByText("Paste a link that starts with https://github.com/").waitFor();
  await p.getByLabel("GitHub link").fill(`https://github.com/some-one/skill-${Date.now()}`);
  await btn(p, "Suggest skill").click();
  await p.getByText("Thank you. We read it").waitFor();
  const ask = btn(p, "Request a test").first();
  if (await ask.count()) { const n = await btn(p, "Requested").count(); await ask.click(); await p.waitForFunction((k) => [...document.querySelectorAll("button")].filter((b) => b.textContent === "Requested").length === k + 1, n); }
});

let state;
await check("the admin area is closed without the password", async () => {
  for (const path of ["/admin", "/admin/votes", "/admin/settings", "/admin/skills/new"]) { const p = await open(path); assert.match(p.url(), /\/admin\/login$/); await p.context().close(); }
  const p = await open("/admin/login");
  assert.equal((await p.request.get("/admin/backup")).status(), 403);
  assert.equal((await p.request.post("/admin/import", { data: "x" })).status(), 403);
  await p.getByLabel("Password").fill("not the password");
  await btn(p, "Sign in").click();
  await p.getByText("That password is not right.").waitFor();
  await p.getByLabel("Password").fill(process.env.ADMIN_PASSWORD);
  await btn(p, "Sign in").click();
  await p.waitForURL("**/admin");
  state = await p.context().storageState();
});
const admin = (path) => open(path, { storageState: state });
await check("every admin page opens", async () => {
  for (const x of ["", "/pages", "/skills", "/prompts", "/models", "/votes", "/suggestions", "/data", "/settings"]) { const p = await admin(`/admin${x}`); assert.equal(await p.locator("h1").count(), 1, x); await p.context().close(); }
});
const tag = `T${Date.now() % 1e6}`;
await check("admin can add, use and delete a skill", async () => {
  const p = await admin("/admin/skills/new");
  await p.getByLabel("Name", { exact: true }).fill(`Test ${tag}`);
  await p.getByLabel("Status").selectOption("tested");
  await btn(p, "Save skill").click();
  await p.getByText("Only a skill that passed its safety check").waitFor();
  assert.equal(await p.getByLabel("Name", { exact: true }).inputValue(), `Test ${tag}`, "the form keeps what was typed");
  await p.getByLabel("Status").selectOption("tested");
  await p.locator("select[name=safety]").selectOption("passed");
  await btn(p, "Save skill").click();
  await p.waitForURL(/\/admin\/skills\/\d+$/);
  const id = p.url().split("/").pop();
  await p.goto(`/admin/pages?skill=test-${tag.toLowerCase()}`);
  await p.locator("input[type=file]").setInputFiles({ name: "page.html", mimeType: "text/html", buffer: Buffer.from(`<!doctype html><html><head><title>x</title></head><body><h1>${tag}</h1></body></html>`) });
  await btn(p, "Upload page").click();
  await p.getByText("The page was added.").waitFor();
  const slot = p.locator(".slot").first();
  await slot.getByText("Hide").click();
  await slot.getByText("Hidden").waitFor();
  const src = await slot.locator("iframe").getAttribute("src"), out = await open("/");
  assert.equal((await out.request.get(src)).status(), 404, "a hidden page is not public");
  assert.equal(await p.frameLocator(".slot iframe").locator("h1").textContent(), tag);
  await slot.getByText("Show").click();
  await slot.getByText("Hide").waitFor();
  assert.equal((await out.request.get(src)).status(), 200);
  await p.goto(`/admin/skills/${id}`);
  await btn(p, "Delete this skill").click();
  await btn(p, "Yes, delete everything").click();
  await p.waitForURL("**/admin/skills");
  assert.equal(await p.getByText(`Test ${tag}`).count(), 0);
  assert.equal((await out.request.get(src)).status(), 404);
});
await check("admin can add and delete a page type and a model", async () => {
  for (const [path, label, fill] of [["/admin/prompts", "Add page type", async (s) => s.getByLabel("Prompt").fill("Design a test page.")], ["/admin/models", "Add model", async () => {}]]) {
    const p = await admin(path), form = p.locator("section").last();
    await form.getByLabel("Name", { exact: true }).fill(tag);
    await fill(form);
    await btn(p, label).click();
    const made = p.getByRole("region", { name: tag });
    await made.waitFor();
    const site = await open("/");
    await site.getByText(tag, { exact: true }).first().waitFor();
    await made.getByRole("button", { name: "Delete" }).click();
    await made.getByRole("button", { name: "Delete it with all its pages?" }).click();
    await made.waitFor({ state: "detached" });
  }
});
await check("admin can remove a vote and bring it back", async () => {
  const p = await admin("/admin/votes"), row = p.locator("table").last().locator("tbody tr").first();
  await row.getByText("Remove").click();
  await row.getByText("Bring back").click();
  await row.getByText("Remove").waitFor();
});
await check("admin can pause voting and rename the site", async () => {
  const p = await admin("/admin/settings"), old = await p.getByLabel("Site name").inputValue();
  await p.getByLabel("Site name").fill(tag);
  await p.getByLabel("Voting").selectOption("closed");
  await btn(p, "Save settings").click();
  await p.getByText("Saved.").waitFor();
  const v = await open("/vote");
  await v.getByText("Voting is paused").waitFor();
  assert.match(await v.title(), new RegExp(tag));
  await p.getByLabel("Site name").fill(old);
  await p.getByLabel("Voting").selectOption("open");
  await btn(p, "Save settings").click();
  await p.waitForFunction((n) => document.querySelector(".admin-nav .logo").textContent === n, old);
});
await check("backup downloads and a results file imports", async () => {
  const p = await admin("/admin/data"), got = p.waitForEvent("download");
  await p.getByRole("link", { name: "Download backup" }).click();
  const file = await got;
  assert.match(file.suggestedFilename(), /^arena-backup-.+\.zip$/);
  assert.equal(await file.failure(), null);
  if (zip) { await p.locator("input[type=file]").setInputFiles(zip); await btn(p, "Import").click(); await p.getByText(/pages added, \d+ replaced/).waitFor({ timeout: 60000 }); }
  await p.locator("input[type=file]").setInputFiles({ name: "bad.zip", mimeType: "application/zip", buffer: Buffer.from("nope") });
  await btn(p, "Import").click();
  await p.getByText("That file could not be read").waitFor();
});
await check("nothing is wider than a phone screen", async () => {
  for (const path of ["/", "/skills", "/compare", "/ranking", "/vote", "/admin/login"]) { const p = await open(path, { viewport: { width: 390, height: 800 } }); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path); await p.context().close(); }
});
await browser.close();
if (errors.length) { failed++; console.log("FAIL errors in the browser"); for (const e of new Set(errors)) console.log(`     ${e.slice(0, 300)}`); }
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
