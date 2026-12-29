// Pictures of the LIVE site (demo mode and the public calculators), 412x732 at 3x. Made-up data only.
// node generators/capture.cjs [name,name]
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const B = "https://havruta-app.github.io", OUT = path.join(__dirname, "shots"), want = process.argv[2]?.split(",");
const sleep = (n) => new Promise((r) => setTimeout(r, n));
const course = (n, q = "") => `#/course/demo-technion%3A1%3A${n}${q}`;
const HIDE = `*{scroll-behavior:auto!important;caret-color:transparent!important}nav.fixed,[data-demo-bar]{display:none!important}`;
async function open(b, url) {
  const c = await b.newContext({ viewport: { width: 412, height: 732 }, deviceScaleFactor: 3, locale: "he-IL", timezoneId: "Asia/Jerusalem" }), p = await c.newPage();
  await p.addInitScript(() => { localStorage.setItem("havruta.lang", "he"); sessionStorage.setItem("havruta.tour.seen", "1"); });
  await p.goto(B + url, { waitUntil: "load" }); await sleep(2600); await p.addStyleTag({ content: HIDE });
  // the bar of demo mode and the bottom menu cover the content
  await p.evaluate(() => { for (const e of document.querySelectorAll("body *")) { const s = getComputedStyle(e); if ((s.position === "fixed" || s.position === "sticky") && e.getBoundingClientRect().height < 140) e.style.setProperty("display", "none", "important"); } });
  return p;
}
const to = (p, loc, y) => (typeof loc === "string" ? p.getByText(loc).first() : loc).evaluate((e, y) => scrollBy(0, e.getBoundingClientRect().y - y), y).then(() => sleep(350));
const snap = (p, n) => p.screenshot({ path: `${OUT}/${n}.jpg`, type: "jpeg", quality: 90 });
/** One element of the page, on its own, for a close-up. */
const part = async (l, n) => { try { await l.screenshot({ path: `${OUT}/${n}.jpg`, type: "jpeg", quality: 92, timeout: 4000 }); } catch (e) { console.log("no close-up", n, e.message.slice(0, 160)); } };
const R = {
  async exam(b) {
    const p = await open(b, "/tools/exam-grade.html"), n = p.locator("input");
    await p.locator("button", { hasText: "×" }).nth(1).click().catch(() => {});
    const set = async (l, v) => { await l.fill(String(v)); await sleep(150); };
    await set(p.locator("input").nth(1), 20); await set(p.locator("input").nth(2), 90);
    await snap(p, "exam-top"); await to(p, p.locator("[name=target]"), 180);
    for (const t of [60, 70, 80, 85, 90]) { await set(p.locator("[name=target]"), t); await p.evaluate(() => document.activeElement.blur()); await snap(p, `exam-${t}`); await part(p.getByText("כדי לסיים עם").first().locator("xpath=.."), `call-exam-${t}`); }
    console.log("exam:", (await p.locator("main").innerText()).split("\n").slice(-14).join(" / "));
  },
  async home(b) { const p = await open(b, "/?demo=student"); await to(p, "הגשות ומשימות קרובות", 60); await snap(p, "home-tasks"); await part(p.getByText("בוחן בית בחדו״א").last().locator("xpath=ancestor::li[1]"), "call-tasks"); await p.evaluate(() => scrollTo(0, 0)); await to(p, "מה השתנה", 40); await p.getByText("מה השתנה").first().click(); await sleep(700); await snap(p, "home-changes"); },
  async whatif(b) {
    const p = await open(b, "/?demo=student#/grades"); await snap(p, "gpa"); await p.getByText("מה אם").first().click().catch(() => {}); await sleep(600);
    const i = p.locator("table input, main input[inputmode], main input[type=number]"); console.log("whatif inputs", await i.count()); await to(p, i.last(), 380); await snap(p, "whatif-0");
    await i.last().fill("95"); await sleep(500); await p.evaluate(() => document.activeElement.blur()); await snap(p, "whatif-1"); await part(p.getByText("Δ").last().locator("xpath=ancestor-or-self::*[contains(., 'עכשיו')][1]"), "call-whatif");
  },
  async miluim(b) { const p = await open(b, "/?demo=student#/miluim"); await to(p, "שיעורים שפספסת", 60); await snap(p, "miluim"); },
  async zip(b) { const p = await open(b, "/?demo=student" + course(1)); await snap(p, "course"); await part(p.getByText("הרצאה 1", { exact: true }).first().locator("xpath=ancestor::li[1]"), "call-course"); const z = p.getByRole("button", { name: /ZIP|הורדת כל|הורדת קבצי/ }).first(); await z.click({ timeout: 4000 }).catch(async (e) => console.log("zip?", (await p.getByRole("button").allInnerTexts()).join("|").slice(0, 700))); await sleep(900); await snap(p, "zip"); await part(p.getByText(/^18 קבצים/).last().locator("xpath=.."), "call-zip"); },
  async cards(b) { const p = await open(b, "/?demo=student" + course(1, "?tab=study")); console.log("study", (await p.getByRole("button").allInnerTexts()).join("|").replace(/\n/g, " ").slice(0, 900)); await snap(p, "study"); },
};
(async () => {
  const b = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
  await Promise.all(Object.entries(R).filter(([k]) => !want || want.includes(k)).map(([k, f]) => f(b).catch((e) => { console.log("FAILED", k, e.message.slice(0, 260)); process.exitCode = 1; })));
  await b.close();
})();
