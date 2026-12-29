// Pictures of the LIVE site (demo mode and the public calculators), 390x844 at 2.5x, light or dark. Made-up data only. capture(["exam:20:90:85@dark","zip@light"])
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const B = require("./config.cjs").truth.app_url, OUT = path.join(__dirname, "shots"), sleep = (n) => new Promise((r) => setTimeout(r, n));
const course = (n, q = "") => `/?demo=student#/course/demo-technion%3A1%3A${n}${q}`;
async function open(b, url) {
  const c = await b.b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, colorScheme: b.tone, locale: "he-IL", timezoneId: "Asia/Jerusalem" }), p = await c.newPage(); p.setDefaultTimeout(8000);
  await p.addInitScript(() => { localStorage.setItem("havruta.lang", "he"); sessionStorage.setItem("havruta.tour.seen", "1"); });
  await p.goto(B + url, { waitUntil: "load" }); await sleep(2600); await p.addStyleTag({ content: "*{scroll-behavior:auto!important;caret-color:transparent!important}nav.fixed{display:none!important}" });
  // Bars that stay on the screen would cover the content.
  await p.evaluate(() => { for (const e of document.querySelectorAll("body *")) { const s = getComputedStyle(e); if ((s.position === "fixed" || s.position === "sticky") && e.getBoundingClientRect().height < 140) e.style.setProperty("display", "none", "important"); } });
  return p;
}
const to = (p, l, y) => (typeof l === "string" ? p.getByText(l).first() : l).evaluate((e, y) => scrollBy(0, e.getBoundingClientRect().y - y), y).then(() => sleep(350));
const snap = (p, n) => p.screenshot({ path: `${OUT}/${n}.jpg`, type: "jpeg", quality: 90 });
const part = async (l, n) => { const q = await l.boundingBox({ timeout: 4000 }); if (q && q.y >= 0 && q.y < 720) LOOK[n] = [q.x / 390, q.y / 844, q.width / 390, Math.min(q.height, 844 - q.y) / 844].map((v) => +v.toFixed(3)); };
const calc = async (b, w = 20, g = 90) => { const p = await open(b, "/tools/exam-grade.html"); await p.locator("button", { hasText: "×" }).nth(1).click(); await p.locator("input").nth(1).fill(String(w)); await p.locator("input").nth(2).fill(String(g)); return p; };
const LOOK = {}; // where the important part of each picture is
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
  async quota(b, n) { const p = await open(b, course(1, "?tab=grades")), h = p.getByText("חובת הגשה והשמטת ציונים").first(); await h.click(); await sleep(500); await p.getByLabel("מתוך (כל הסמסטר)").first().fill("10"); await sleep(900); await p.getByLabel("חובה להגיש").first().fill("8"); await sleep(900); await p.evaluate(() => document.activeElement.blur()); await sleep(600); await to(p, h, 250); await snap(p, n); await part(p.locator("[data-quota]").last(), n); },
  async hub(b, n) { const p = await open(b, course(1, "?tab=notes")); await p.getByText("חמ״ל מבחן").first().click(); await sleep(900); await to(p, "כמה זמן נשאר", 60); await snap(p, n); },
  async cram(b, n) { const p = await open(b, course(1, "?tab=notes")); await p.getByText("חמ״ל מבחן").first().click(); await sleep(600); await p.getByText("כרטיסיות ומצב").first().click(); await sleep(1000); await p.getByText("כרטיסיות", { exact: true }).last().click(); await sleep(700); await p.locator("button[aria-pressed]", { hasText: "המבחן מחר" }).last().click(); await sleep(500); await p.locator("button", { hasText: "התחלה (" }).last().click(); await sleep(700); await to(p, p.getByRole("progressbar").last(), 170); await snap(p, n); },
  async sheet(b, n) { const p = await open(b, course(1, "?tab=notes")); await p.getByText("חמ״ל מבחן").first().click(); await sleep(700); await p.getByText("דף נוסחאות").first().click(); await sleep(1200); await snap(p, n); },
  async notion(b, n) { const p = await open(b, course(1, "?tab=notes")); await p.getByText("ייבוא מ-Notion").first().click(); await sleep(900); await snap(p, n); },
  async partner(b, n) { const p = await open(b, course(1, "?tab=assignments")); await p.getByText("עבודה בזוגות").first().click(); await sleep(900); await to(p, "עבודה בזוגות", 80); await snap(p, n); },
  async appeal(b, n) { const p = await open(b, course(1, "?tab=grades")); await p.getByRole("button", { name: "ערעור" }).first().click(); await sleep(800); for (const [k, v] of [["שאלה/סעיף", "3ב"], ["קיבלתי", "5"], ["מבקש/ת", "10"], ["נימוק עובדתי", "הוכחתי באינדוקציה במקום בשלילה, וכל השלבים מופיעים."]]) await p.getByLabel(k).last().fill(v); await p.getByLabel("סוג הפנייה").selectOption("solution"); await p.evaluate(() => document.activeElement.blur()); await p.getByText("הנוסח (אפשר לערוך)").last().evaluate((e) => e.scrollIntoView({ block: "start" })); await sleep(400); await snap(p, n); },
  async free(b, n) { const link = async (name, from, to_) => { const p = await open(b, "/?demo=student#/free"); await p.getByText("לסמן את השעות שלי").click(); await sleep(300); const g = await p.locator("table,[role=grid]").first().boundingBox(); for (const [x, a, z] of from) { await p.mouse.move(g.x + g.width * x, g.y + g.height * a); await p.mouse.down(); await p.mouse.move(g.x + g.width * x, g.y + g.height * z, { steps: 12 }); await p.mouse.up(); } const i = p.getByRole("button", { name: "יצירת קישור והעתקה" }).locator("xpath=preceding::input[1]"); await i.fill(name); await p.getByRole("button", { name: "יצירת קישור והעתקה" }).click(); await sleep(500); const u = await p.evaluate(() => [...document.querySelectorAll("input")].map((e) => e.value).find((v) => v.includes("#/s/"))); await p.context().close(); return u; };
    const links = [await link("מאיה", [[0.2, 0.15, 0.4], [0.5, 0.5, 0.8]]), await link("עומר", [[0.35, 0.1, 0.3], [0.65, 0.6, 0.85]])], p = await open(b, "/?demo=student#/free"); for (const u of links) { await p.getByPlaceholder("הדביקו קישור…").fill(u); await p.getByRole("button", { name: "הוספה", exact: true }).click(); await sleep(400); } await to(p, p.getByText("3 אנשים").first(), 60); await snap(p, n); },
  async starter(b, n) { const p = await open(b, course(1, "?pack=1")); await sleep(600); await snap(p, n); },
  async board(b, n) { const p = await open(b, "/?demo=student#/groups/demo-group-ds"); await p.getByText("לוח משותף").first().click(); await sleep(1800); await snap(p, n); },
  async room(b, n) { const p = await open(b, "/?demo=student#/groups/demo-group-ds"); await p.getByText("חדר חי").first().click(); await sleep(1200); await snap(p, n); },
  async group(b, n) { const p = await open(b, "/?demo=student#/groups/demo-group-ds"); await p.getByText("משימות").first().click(); await sleep(1200); await snap(p, n); },
  async chapters(b, n) { const p = await open(b, "/?demo=student#/recordings"); await p.getByText("מבני נתונים 1").last().click(); await sleep(500); const h = p.locator("button[aria-label^='פרקים']").first(); await h.click(); await sleep(700); await to(p, h, 200); await snap(p, n); },
  async study(b, n) { const p = await open(b, course(1, "?tab=study")); await snap(p, n); },
};
/** Returns { name: {ok, value} }. value = the answer the live calculator gave. A picture younger than an hour is used again. */
module.exports = async (names) => {
  const IX = `${OUT}/index.json`; fs.mkdirSync(OUT, { recursive: true }); const ix = fs.existsSync(IX) ? JSON.parse(fs.readFileSync(IX)) : {}, out = {}, work = [];
  for (const n of new Set(names)) if (ix[n] && Date.now() - ix[n].at < 36e5 && fs.existsSync(`${OUT}/${n.replace(/:/g, "-").replace("@", "-")}.jpg`)) out[n] = { ok: true, ...ix[n] }; else work.push(n);
  if (!work.length) return out; const b = await chromium.launch();
  await Promise.all(Array.from({ length: 4 }, async () => { for (let n; (n = work.shift()); ) { const [k, tone] = n.split("@"), [key, ...a] = k.split(":"), f = `${k.replace(/:/g, "-")}-${tone}`; for (let i = 0; i < 2 && !out[n]?.ok; i++) try { const value = await R[key]({ b, tone }, f, ...a); ix[n] = { value, look: LOOK[f], at: Date.now() }; out[n] = { ok: true, ...ix[n] }; } catch (e) { out[n] = { ok: false, why: e.message.split("\n")[0].slice(0, 160) }; } } }));
  await b.close(); fs.writeFileSync(IX, JSON.stringify(ix)); return out;
};
