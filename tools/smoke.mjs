/**
 * Clicks through the whole site in a real browser. Changes data, so only point it at a throwaway copy.
 *
 *   ADMIN_PASSWORD=... node tools/smoke.mjs http://127.0.0.1:3000 [bundle.zip]
 *
 * ONLY="pause|without the password" runs the checks with those words. Admin checks need "without the password", which signs in.
 * Needs Playwright and at least two pages for one prompt.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = (() => { try { return createRequire(import.meta.url)("playwright"); } catch { return createRequire("/")("playwright"); } })();
const [base, zip] = process.argv.slice(2), browser = await chromium.launch(), errors = [];
const open = async (path, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: base, acceptDownloads: true, ...opts }), page = await ctx.newPage();
  // A few tested pages use heavy effects and paint slowly on a machine without a graphics card.
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  // "Blocked autofocusing" is the browser refusing focus to a locked-in tested page, which is what we want.
  page.on("console", (m) => { if (m.type() === "error" && !/status of (4\d\d)|^Blocked autofocusing/.test(m.text())) errors.push(`${page.url()}: ${m.text()}`); });
  await page.goto(path);
  return page;
};
const btn = (p, name, exact = true) => p.getByRole("button", { name, exact });
let failed = 0;
const check = async (name, run) => {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
  try { await run(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split("\n").slice(0, 6).join("\n     ")}`); }
};

const ready = (p) => p.getByRole("heading", { name: "Output A" }).waitFor();
await check("the theme button turns the whole site dark and is remembered", async () => {
  const p = await open("/"), dark = async () => { assert.equal(await p.locator("html").getAttribute("data-theme"), "dark"); assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(16, 16, 16)"); };
  await btn(p, "Switch to dark mode").click();
  await dark();
  for (const path of ["/skills", "/compare", "/ranking", "/vote"]) { await p.goto(path); await dark(); }
  await btn(p, "Switch to light mode").click();
  await p.goto("/");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
  await p.locator("#stage").getByRole("button", { name: "Dark", exact: true }).click();
  await dark();
});
await check("the menu at the bottom leads everywhere", async () => {
  const p = await open("/"), dock = p.locator("nav.dock");
  for (const [name, path] of [["Skills", "/skills"], ["Compare", "/compare"], ["Ranking", "/ranking"], [/^Vote/, "/vote"]]) {
    await dock.getByRole("link", { name }).click();
    await p.waitForURL(`**${path}`);
    assert.equal(await dock.locator('[aria-current="page"]').getAttribute("href"), path);
  }
});
await check("home compares two skills with a slider, and either side can change", async () => {
  const p = await open("/"), stage = p.locator("#stage"), caps = () => stage.locator(".caps b").allTextContents(), picks = stage.locator(".pick");
  const [left, right] = await caps(), slider = stage.locator("input[type=range]");
  if (await slider.count()) { await slider.focus(); await p.keyboard.press("End"); assert.equal(await slider.inputValue(), "100"); await p.keyboard.press("Home"); assert.equal(await slider.inputValue(), "0"); }
  if (await picks.count() < 3) return;
  await picks.filter({ hasText: right }).click();
  assert.deepEqual(await caps(), [right, left], "picking the skill on the other side swaps them");
  await stage.locator(".slots button").nth(1).click();
  const names = await picks.locator("b").allTextContents(), third = names.find((n) => n !== left && n !== right);
  await picks.filter({ hasText: third }).click();
  assert.deepEqual(await caps(), [right, third]);
  await p.locator(".wall a.cell").last().click();
  assert.equal((await caps())[0], names.at(-1));
  assert.ok(await stage.evaluate((x) => Math.abs(x.getBoundingClientRect().top) < 40), "a page picked below opens in view");
  assert.equal(await stage.locator('.tabs [aria-pressed="true"]').textContent(), await p.locator(".wall-head span").last().textContent());
});
await check("search finds skills", async () => {
  const p = await open("/skills?q=anthropic"), found = p.locator(".list article");
  assert.equal(await found.count(), 1);
  await p.getByLabel("Search").fill("zzz");
  await p.getByText("No skill matches that search").waitFor();
  await p.getByLabel("Search").fill("");
  assert.ok(await found.count() > 1);
});
await check("a skill page shows its pages and safety check", async () => {
  const p = await open("/skills"), name = await p.locator(".list article h2").first().textContent();
  await p.locator(".list article h2 a").first().click();
  await p.getByRole("heading", { name: "Every page it made" }).waitFor();
  await p.getByRole("heading", { name: "Safety check: passed" }).waitFor();
  await p.locator(".by-type a.cell").first().click();
  await p.waitForURL(/\/compare\?type=/);
  assert.ok((await p.locator(".cap h2").first().textContent()).startsWith(`${name} on `));
});
await check("compare keeps its choice in the address", async () => {
  const p = await open("/compare"), cells = p.locator("button.cell"), n = await cells.count(), names = () => p.locator(".cap h2").allTextContents();
  await cells.nth(n - 1).click();
  assert.match(p.url(), /type=.+&a=.+&b=.+/);
  const before = await names();
  await p.reload();
  assert.deepEqual(await names(), before);
  await btn(p, "Enlarge").first().click();
  await p.locator("dialog[open] iframe").waitFor();
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "detached" });
});
await check("voting hides names, then reveals them, and takes one vote a pair", async () => {
  const p = await open("/vote");
  await ready(p);
  const frames = await p.locator(".outs iframe").evaluateAll((f) => f.map((x) => x.getAttribute("src")));
  assert.ok(frames.length === 2 && frames.every((s) => /^\/pair\/[\w-]+\/[ab]\?theme=light$/.test(s)), frames.join());
  const sent = p.waitForRequest("**/api/vote");
  assert.equal(await p.locator(".told").count(), 0, "names, time and tokens stay hidden before the vote");
  await btn(p, "A is better").click();
  const req = await sent;
  await p.getByText("Vote saved.").waitFor();
  await btn(p, "Finish early").waitFor();
  assert.match(await p.locator(".told h3").first().textContent(), / on ./);
  assert.deepEqual(await p.locator(".told .yours").allTextContents(), ["Your pick", ""]);
  assert.match(await p.locator(".told .num").first().textContent(), /^Made in .+ tokens$|not recorded/);
  const again = await p.request.post("/api/vote", { data: req.postDataJSON() });
  assert.equal(again.status(), 409);
  await btn(p, "Next pair").click();
  await p.locator(".votes").waitFor();
  assert.equal(await p.locator(".told").count(), 0);
});
await check("keys 1 to 4 vote, also in the large view, and a pair can be skipped", async () => {
  const p = await open("/vote"), src = () => p.locator(".outs iframe").first().getAttribute("src");
  await ready(p);
  const first = await src();
  await btn(p, "Skip this pair").click();
  await p.waitForFunction((s) => { const f = document.querySelector(".outs iframe"); return f && f.getAttribute("src") !== s; }, first);
  await p.getByText("Pair 1 of").waitFor();
  for (const [key, choice] of [["2", "b"], ["3", "tie"], ["4", "bad"], ["1", "a"]]) {
    await p.locator(".votes").waitFor();
    const now = await src();
    if (key === "1") { await btn(p, "Enlarge").first().click(); await p.locator("dialog[open]").waitFor(); await p.keyboard.press("b"); await p.locator('dialog [aria-pressed="true"]', { hasText: "Output B" }).waitFor(); }
    const sent = p.waitForRequest("**/api/vote");
    await p.keyboard.press(key);
    assert.equal((await sent).postDataJSON().choice, choice);
    await p.getByText("Vote saved.").waitFor();
    assert.equal(await p.locator("dialog").count(), 0);
    await btn(p, "Next pair").click();
    await p.waitForFunction((s) => { const f = document.querySelector(".outs iframe"); return f && f.getAttribute("src") !== s; }, now);
  }
});
await check("votes from other sites or for other people's pairs are refused", async () => {
  const p = await open("/vote");
  await ready(p);
  const id = (await p.locator(".outs iframe").first().getAttribute("src")).split("/")[2], q = await open("/ranking");
  assert.equal((await q.request.post("/api/vote", { data: { pair: id, choice: "a", mode: "light" } })).status(), 409);
  assert.equal((await q.request.post("/api/pair", { headers: { "Sec-Fetch-Site": "cross-site" } })).status(), 403);
});
await check("tested pages are locked in and only open inside the site", async () => {
  const p = await open("/compare"), src = await p.locator(".outs iframe").first().getAttribute("src"), r = await p.request.get(src);
  assert.match(r.headers()["content-security-policy"], /^sandbox allow-scripts; default-src 'none'/);
  await p.goto(src);
  assert.ok(new URL(p.url()).pathname === "/compare");
});
await check("ranking filters live in the address", async () => {
  const p = await open("/ranking?by=models");
  await p.getByLabel("Page type").selectOption({ index: 1 });
  await p.waitForURL("**type=*");
  await p.getByRole("link", { name: "Skills", exact: true }).first().click();
  await p.waitForURL((u) => !u.search.includes("by=models") && u.search.includes("type="));
  await p.getByRole("link", { name: "Dark", exact: true }).click();
  await p.waitForURL("**mode=dark*");
});
await check("ranking shows time and tokens and sorts by either", async () => {
  const p = await open("/ranking"), cells = (n) => p.locator(`.spent tbody tr td:nth-of-type(${n}) .meter span`).allTextContents();
  if (!(await p.locator(".spent").count())) return;
  const secs = (await cells(1)).map((t) => { const [, m, s] = /^(?:(\d+) min )?(\d+) s$/.exec(t); return Number(m ?? 0) * 60 + Number(s); });
  assert.deepEqual(secs, secs.toSorted((a, b) => a - b));
  await p.getByRole("link", { name: "Tokens used" }).click();
  await p.waitForURL("**least=tokens*");
  await p.locator('.spent a[aria-current="true"]', { hasText: "Tokens used" }).waitFor();
  const tok = (await cells(2)).map((t) => parseFloat(t) * (t.endsWith("M") ? 1e6 : t.endsWith("K") ? 1e3 : 1));
  assert.deepEqual(tok, tok.toSorted((a, b) => a - b));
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
  assert.equal((await p.request.get("/admin/voters.csv")).status(), 403);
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
  for (const x of ["", "/pages", "/skills", "/prompts", "/models", "/votes", "/voters", "/suggestions", "/data", "/settings"]) { const p = await admin(`/admin${x}`); assert.equal(await p.locator("h1").count(), 1, x); await p.context().close(); }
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
  await p.getByLabel("Time to make it, in seconds").fill("75");
  await p.getByLabel("Tokens used").fill("1234567");
  await btn(p, "Upload page").click();
  await p.getByText("The page was added.").waitFor();
  const slot = p.locator(".slot").first();
  assert.match(await slot.locator(".use").textContent(), /1 min 15 s.*1\.2M/);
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
    const site = await open("/compare");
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
const rule = async (ask, size) => {
  const p = await admin("/admin/settings");
  await p.getByLabel("Email and X username").selectOption(ask);
  await p.getByLabel("Pairs in a voting round").fill(String(size));
  await btn(p, "Save settings").click();
  await p.getByText("Saved.").waitFor();
  await p.context().close();
};
const counted = async () => { const p = await admin("/admin"), n = await p.locator(".quad div", { hasText: "Votes counted" }).locator("dd").textContent(); await p.context().close(); return Number(n.replace(/,/g, "")); };
const cast = async (p, says) => { await btn(p, "A is better").click(); await p.getByText(says).waitFor(); };
const tell = async (p, email, x, button) => { await p.getByLabel("Email").fill(email); await p.getByLabel("X (Twitter) username").fill(x); await btn(p, button).click(); };
await check("a round ends with email and X username, and they own every vote", async () => {
  await rule("required", 2);
  const mail = `${tag}@example.com`.toLowerCase(), x = `v_${tag}`, before = await counted(), p = await open("/vote");
  await p.getByText("Pair 1 of 2").waitFor();
  assert.equal((await p.request.post("/api/identity", { data: { email: mail, x } })).status(), 409, "no votes, no details");
  await cast(p, "Vote saved.");
  await btn(p, "Next pair").click();
  await p.getByText("Pair 2 of 2").waitFor();
  await cast(p, "Vote saved.");
  assert.equal(await btn(p, "Next pair").count(), 0);
  assert.equal((await (await p.request.post("/api/pair")).json()).state, "submit", "no third pair before the details");
  await p.reload();
  await p.getByRole("heading", { name: "Submit your 2 votes" }).waitFor();
  await tell(p, "not-an-address", "far too long for a username", "Submit 2 votes");
  await p.getByText("Enter an email address like").waitFor();
  await p.getByText("Enter your X username:").waitFor();
  for (const data of [{ email: "a@b", x }, { email: mail, x: "=1+1" }, { email: `${mail}\n`, x: "" }, null]) assert.equal((await p.request.post("/api/identity", { data })).status(), 400);
  assert.equal((await p.request.post("/api/identity", { data: { email: mail, x }, headers: { "Sec-Fetch-Site": "cross-site" } })).status(), 403);
  assert.equal(await counted(), before, "votes wait for the details");
  await tell(p, `wrong-${mail}`, x, "Submit 2 votes");
  await p.getByRole("heading", { name: `Thank you, @${x}` }).waitFor();
  assert.equal(await counted(), before + 2);
  await btn(p, "Vote on more pairs").click();
  await cast(p, "Vote counted.");
  assert.equal(await p.getByText(/Pair \d+ of/).count(), 0, "asked once only");
  await btn(p, "Change").click();
  await tell(p, mail.toUpperCase(), `https://x.com/${x}?lang=en`, "Save details");
  await p.getByRole("heading", { name: `Thank you, @${x}` }).waitFor();
  const q = await open("/vote");
  await cast(q, "Vote saved.");
  await btn(q, "Finish early").click();
  await tell(q, mail, `@${x.toUpperCase()}`, "Submit vote");
  await q.getByText("Your vote counts in the ranking now.").waitFor();
  assert.equal(await counted(), before + 4);
  for (const path of ["/", "/ranking", "/vote", "/compare"]) assert.ok(!(await (await q.request.get(path)).text()).toLowerCase().includes(mail), `${path} shows an email`);

  const a = await admin("/admin/voters"), rows = a.locator("tbody tr", { hasText: mail });
  assert.equal(await rows.count(), 1, "a corrected typo leaves one person");
  assert.deepEqual((await rows.locator("td").allTextContents()).slice(0, 4), [mail, "4", "0", "2"]);
  const got = a.waitForEvent("download");
  await a.getByRole("link", { name: "Download as CSV" }).click();
  const csv = await (await import("node:fs/promises")).readFile(await (await got).path(), "utf8");
  assert.ok(csv.includes(`"${mail}","${x}","https://x.com/${x}","4","0","2"`), csv.slice(0, 400));
  await btn(rows, "Remove votes").click();
  await btn(rows, "Remove all 4?").click();
  await btn(rows, "Bring votes back").waitFor();
  assert.equal(await counted(), before);
  await btn(rows, "Bring votes back").click();
  await btn(rows, "Remove votes").waitFor();
  await rows.getByRole("link", { name: "See votes" }).click();
  await a.getByRole("heading", { name: `Votes by @${x}` }).waitFor();
  assert.equal(await a.locator("tbody tr").count(), 4);
  await a.goto("/admin/voters");
  await btn(rows, "Delete details").click();
  await btn(rows, "Delete them, keep the votes?").click();
  await rows.waitFor({ state: "detached" });
  assert.equal(await counted(), before + 4, "votes stay without a name");
});
await check("details can be optional or off", async () => {
  await rule("optional", 1);
  const p = await open("/vote");
  await cast(p, "Vote counted.");
  await btn(p, "Link my vote to me").click();
  await btn(p, "Skip").click();
  await p.getByText("Pair 1 of 1").waitFor();
  await rule("off", 1);
  const q = await open("/vote");
  await cast(q, "Vote counted.");
  await btn(q, "Next pair").waitFor();
  assert.equal(await q.locator(".round").count(), 0);
  assert.equal((await q.request.post("/api/identity", { data: { email: "a@example.com", x: "a" } })).status(), 409);
  await rule("required", 10);
});
await check("admin can pause voting and rename the site", async () => {
  const p = await admin("/admin/settings"), old = await p.getByLabel("Site name").inputValue();
  await p.getByLabel("Site name").fill(tag);
  await p.locator("select[name=voting]").selectOption("closed");
  await btn(p, "Save settings").click();
  await p.getByText("Saved.").waitFor();
  const v = await open("/vote");
  await v.getByText("Voting is paused").waitFor();
  assert.match(await v.title(), new RegExp(tag));
  await p.getByLabel("Site name").fill(old);
  await p.locator("select[name=voting]").selectOption("open");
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
