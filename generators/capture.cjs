// Pictures of the LIVE site (demo mode and the public calculators), 412x732 at 3x. Made-up data only. capture(["exam:20:90:85","zip"])
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const B = "https://havruta-app.github.io", OUT = path.join(__dirname, "shots"), sleep = (n) => new Promise((r) => setTimeout(r, n));
const course = (n, q = "") => `/?demo=student#/course/demo-technion%3A1%3A${n}${q}`;
async function open(b, url) {
  const c = await b.newContext({ viewport: { width: 412, height: 732 }, deviceScaleFactor: 3, locale: "he-IL", timezoneId: "Asia/Jerusalem" }), p = await c.newPage();
  await p.addInitScript(() => { localStorage.setItem("havruta.lang", "he"); sessionStorage.setItem("havruta.tour.seen", "1"); });
  await p.goto(B + url, { waitUntil: "load" }); await sleep(2600); await p.addStyleTag({ content: "*{scroll-behavior:auto!important;caret-color:transparent!important}nav.fixed{display:none!important}" });
  // Bars that stay on the screen would cover the content.
  await p.evaluate(() => { for (const e of document.querySelectorAll("body *")) { const s = getComputedStyle(e); if ((s.position === "fixed" || s.position === "sticky") && e.getBoundingClientRect().height < 140) e.style.setProperty("display", "none", "important"); } });
  return p;
}
const to = (p, l, y) => (typeof l === "string" ? p.getByText(l).first() : l).evaluate((e, y) => scrollBy(0, e.getBoundingClientRect().y - y), y).then(() => sleep(350));
const snap = (p, n) => p.screenshot({ path: `${OUT}/${n}.jpg`, type: "jpeg", quality: 90 }), part = (l, n) => l.screenshot({ path: `${OUT}/call-${n}.jpg`, type: "jpeg", quality: 92, timeout: 5000 });
const calc = async (b, w = 20, g = 90) => { const p = await open(b, "/tools/exam-grade.html"); await p.locator("button", { hasText: "×" }).nth(1).click(); await p.locator("input").nth(1).fill(String(w)); await p.locator("input").nth(2).fill(String(g)); return p; };
const R = {
  async exam(b, n, w, g, t) { const p = await calc(b, w, g); await p.locator("[name=target]").fill(t); await p.evaluate(() => document.activeElement.blur()); await sleep(200); const box = p.getByText("כדי לסיים עם").first().locator("xpath=.."); await to(p, p.locator("[name=target]"), 180); await snap(p, n); await part(box, n); return (await box.innerText()).match(/לפחות\s*([\d.]+)/)?.[1]; },
  async examform(b, n) { const p = await calc(b); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await snap(p, n); },
  async whatif(b, n, g) { const p = await open(b, "/?demo=student#/grades"); await p.getByText("מה אם").first().click().catch(() => {}); await sleep(600); const i = p.locator("table input, main input[inputmode], main input[type=number]").last(); await to(p, i, 380); await i.fill(g); await sleep(500); await p.evaluate(() => document.activeElement.blur()); await snap(p, n); await part(p.getByText("Δ").last().locator("xpath=ancestor-or-self::*[contains(., 'עכשיו')][1]"), n); },
  async tasks(b, n) { const p = await open(b, "/?demo=student"); await to(p, "הגשות ומשימות קרובות", 60); await snap(p, n); await part(p.getByText("הגשות ומשימות קרובות").first().locator("xpath=following::li[1]"), n); },
  async changes(b, n) { const p = await open(b, "/?demo=student"); await to(p, "מה השתנה", 40); await p.getByText("מה השתנה").first().click(); await sleep(700); await snap(p, n); },
  async gpa(b, n) { const p = await open(b, "/?demo=student#/grades"); await snap(p, n); },
  async miluim(b, n) { const p = await open(b, "/?demo=student#/miluim"); await to(p, "שיעורים שפספסת", 60); await snap(p, n); },
  async course(b, n) { const p = await open(b, course(1)); await snap(p, n); await part(p.getByText("הרצאה 1", { exact: true }).first().locator("xpath=ancestor::li[1]"), n); },
  async zip(b, n) { const p = await open(b, course(1)); await p.getByRole("button", { name: /ZIP|הורדת כל|הורדת קבצי/ }).first().click({ timeout: 4000 }); await sleep(900); await snap(p, n); await part(p.getByText(/^\d+ קבצים/).last().locator("xpath=.."), n); },
  async study(b, n) { const p = await open(b, course(1, "?tab=study")); await snap(p, n); },
};
/** Returns { name: {ok, value} }. value = the answer the live calculator gave. */
module.exports = async (names) => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch(), out = {}, work = [...new Set(names)];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let n; (n = work.shift()); ) { const [k, ...a] = n.split(":"); for (let i = 0; i < 2 && !out[n]?.ok; i++) try { out[n] = { ok: true, value: await R[k](b, n.replace(/:/g, "-"), ...a) }; } catch (e) { out[n] = { ok: false, why: e.message.split("\n")[0].slice(0, 160) }; } } }));
  await b.close(); return out;
};
