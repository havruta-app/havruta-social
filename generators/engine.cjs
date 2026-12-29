// Page building blocks and the one renderer. Templates describe; motion.js moves; HyperFrames (Apache-2.0) films; sound.py plays.
const { chromium } = require("playwright"), exec = require("util").promisify(require("child_process").execFile), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), url = (f) => "a/" + f;
const LOGO = `<svg style="width:1.25em;height:1.25em;vertical-align:-.28em;margin-inline-end:.3em" viewBox="0 0 64 64"><image href="${url("logo.svg")}" width="64" height="64"/></svg>`;
const BASE = `@font-face{font-family:Rubik;src:url(${url("fonts/rubik-hebrew-wght-normal.woff2")});font-weight:300 900;unicode-range:U+0590-05FF,U+FB1D-FB4F,U+20AA}
@font-face{font-family:Rubik;src:url(${url("fonts/rubik-latin-wght-normal.woff2")});font-weight:300 900;unicode-range:U+0000-024F,U+2000-20A9,U+20AB-22FF}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden}#root{direction:rtl;font-family:Rubik;position:relative;overflow:hidden;-webkit-font-smoothing:antialiased}
.sc{position:absolute;inset:0;overflow:hidden}.abs{position:absolute}.num{direction:ltr;unicode-bidi:isolate;display:inline-block;font-variant-numeric:tabular-nums}`;
const r2 = (n) => +(+n).toFixed(3), an = (name, at, dur = 0.35) => `--g:${name} ${r2(at)} ${r2(dur)};`;
/** A part of the film between two moments. enter: a movement of motion.js. drift: seconds of slow zoom, so nothing is ever still. */
const scene = (from, to, css, html, enter, drift) => `<div class=sc style="--s:${r2(from)} ${to ? r2(to) : 0}"><div class=sc style="${enter ? an(enter, from, 0.38) : ""}${css}">${drift ? `<div class=sc style="${an("drift", from, drift)}">${html}</div>` : html}</div></div>`;
/** A live screen in a frame. moves: [[time, zoom, x%, y%]...] = where the camera looks. */
function screen(img, { w = 780, h = 760, moves, css = "" }) {
  const H = w * 2196 / 1236, c = (v, size, full) => Math.min(0, Math.max(size - full, size / 2 - full * v / 100));
  const cam = moves.map(([t, z, x, y]) => [r2(t), r2(c(x, w, w * z)), r2(c(y, h, H * z)), z]);
  return `<div style="position:relative;direction:ltr;width:${w}px;height:${h}px;border-radius:44px;overflow:hidden;background:#fff;${css}"><img src="${url(`shots/${img}.jpg`)}" style="position:absolute;top:0;left:0;width:${w}px;--c:${JSON.stringify(cam)}"></div>`;
}
/** A close-up of one real element of the site, whole. */
const closeup = (img, at, top, end, line = "#111") => `<div class=abs style="top:${top}px;left:140px;z-index:4;${an("pop", at, 0.4)}"><div style="${an("pulse", at + 0.5, end - at - 0.6)}"><img src="${url(`shots/${img}.jpg`)}" style="display:block;width:800px;background:#fff;padding:18px;border-radius:34px;border:6px solid ${line};box-shadow:0 40px 90px #0006"></div></div>`;
const count = (a, b, from, to, dec = 0) => `<span class=num data-count="${a},${b},${r2(from)},${r2(to)},${dec}"></span>`;
/** Sums in a spec may be written out ("0.8*74+0.2*90"), so that the code does the arithmetic. */
const sum = (v) => { if (typeof v === "number") return v; if (!/^[\d+\-*/(). ]+$/.test(v)) throw new Error(`not a sum: ${v}`); return Function(`"use strict";return (${v})`)(); };
/** Screens by name: see screens.json. "exam:20:90:85" = homework 20% with 90, aiming at 85. */
const SCREENS = JSON.parse(fs.readFileSync(path.join(__dirname, "screens.json"))), file = (n) => n.replace(/:/g, "-");
const live = (name, at, end) => { const s = SCREENS[name.split(":")[0]]; if (!s) throw new Error(`no screen ${name}`); const [a, b] = s.look; return { img: file(name), call: s.close ? `call-${file(name)}` : null, callTop: s.closeTop || 1080, moves: [[at, s.zoom || 1, s.x || 50, a], [at + 1.3, s.zoom || 1, s.x || 50, b], [end, (s.zoom || 1) * 1.03, s.x || 50, b + 3]] }; };
const page = (body, css, w = 1080, h = 1920, dur = 1, audio = "") => `<!doctype html><html lang="he"><head><meta charset="UTF-8"><meta name="viewport" content="width=${w}, height=${h}"><script src="${url("gsap.min.js")}"></script><style>${BASE}#root{width:${w}px;height:${h}px}${css}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="${w}" data-height="${h}">${audio}${body}</div><script src="${url("motion.js")}"></script></body></html>`;

function project(html) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "hv-")); fs.mkdirSync(d + "/a");
  for (const f of ["logo.svg", "motion.js", "fonts", "shots"]) fs.cpSync(path.join(__dirname, f), `${d}/a/${f}`, { recursive: true });
  fs.copyFileSync(require.resolve("gsap/dist/gsap.min.js"), d + "/a/gsap.min.js"); fs.writeFileSync(d + "/index.html", html); return d;
}
/** Measures every text ([data-t]) at one moment. reel: keep clear of Instagram's own buttons (top 220, bottom 380, lower right 150). */
const measure = (p, t, reel, still) => p.evaluate(([t, reel, still]) => {
  __timelines.main.seek(t); const out = [], boxes = [], W = innerWidth, H = innerHeight;
  for (const e of document.querySelectorAll("[data-t]")) {
    if (getComputedStyle(e).visibility === "hidden") continue;
    let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= /blur\((?!0px)/.test(getComputedStyle(n).filter) ? 0 : +getComputedStyle(n).opacity; if (o < 0.97) continue;
    if ([...e.querySelectorAll("span")].some((s) => +getComputedStyle(s).opacity < 0.97)) continue; // still arriving
    const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(), say = (m) => out.push(`${m}: ${e.textContent.trim().slice(0, 36)} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}] at ${t}s`);
    if (!e.textContent.trim()) { out.push(`empty text at ${t}s`); continue; }
    if (still) { for (const [o, n] of boxes) if (b.top < o.bottom - 14 && b.bottom > o.top + 14 && b.left < o.right - 8 && b.right > o.left + 8) say(`on top of "${n}"`); boxes.push([b, e.textContent.trim().slice(0, 20)]); }
    if (b.left < 30 || b.right > W - 30 || b.top < 0 || b.bottom > H) say("outside the picture");
    if (e.scrollWidth > e.clientWidth + 3 && getComputedStyle(e).display !== "inline") say("wider than its box");
    if (reel && !e.closest(".cut") && (b.top < 215 || b.bottom > 1545 || (b.right > 935 && b.bottom > 1260))) say("under Instagram's buttons");
  }
  return out;
}, [t, reel, still]);
async function open(b, dir, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), lost = []; p.on("requestfailed", (r) => !r.url().endsWith(".wav") && lost.push(r.url().split("/").pop())); p.on("pageerror", (e) => lost.push(e.message));
  await p.goto(`file://${dir}/index.html`); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  if (!(await p.evaluate(() => [...document.fonts].some((f) => f.status === "loaded")))) lost.push("font");
  return { p, lost };
}
/** Step 1: page, sound, layout checks and cover. Step 2 (film) comes when every piece passed. */
async function reel(b, id, T, out) {
  const audio = `<audio id="snd" src="a/s.wav" data-start="0" data-duration="${T.dur}" data-track-index="9" data-volume="1"></audio>`, dir = project(page(T.body, T.css, 1080, 1920, T.dur, audio));
  fs.writeFileSync(dir + "/s.json", JSON.stringify({ dur: T.dur, sfx: T.sfx, bed: T.bed })); await exec("python3", [path.join(__dirname, "sound.py"), dir + "/s.json", dir + "/a/s.wav"]);
  const { p, lost } = await open(b, dir, 1080, 1920), bad = new Set(lost.map((x) => `missing: ${x}`));
  for (let t = 0; t < T.dur; t += 0.25) (await measure(p, r2(t), true)).forEach((x) => bad.add(x));
  if (!bad.size) { await p.evaluate((t) => void __timelines.main.seek(t), T.cover); await p.screenshot({ path: `${out}/${id}.jpg`, type: "jpeg", quality: 92 }); }
  await p.close(); if (bad.size) fs.rmSync(dir, { recursive: true, force: true }); return { bad: [...bad].slice(0, 6), dir };
}
async function film(id, dir, out) {
  const env = { ...process.env, DO_NOT_TRACK: "1", HYPERFRAMES_RENDER_LOCK: "off", HYPERFRAMES_BROWSER_PATH: chromium.executablePath() };
  await exec(path.join(ROOT, "node_modules/.bin/hyperframes"), ["render", dir, "-o", `${dir}/raw.mp4`, "-f", "30", "--crf", "18", "--keyframe-interval", "2", "-w", "2", "--strict", "--quiet"], { maxBuffer: 1e8, timeout: 240000, env });
  await exec("ffmpeg", ["-v", "error", "-y", "-i", dir + "/raw.mp4", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-use_editlist", "0", "-movflags", "+faststart", `${out}/${id}.mp4`]);
  fs.rmSync(dir, { recursive: true, force: true });
}
async function stills(b, id, pages, w, h, out) {
  const bad = [];
  for (const [i, [body, css]] of pages.entries()) { const dir = project(page(body, css, w, h)); try { const { p, lost } = await open(b, dir, w, h); bad.push(...lost.map((x) => `missing: ${x}`), ...(await measure(p, 1, h === 1920, true))); await p.screenshot({ path: `${out}/${id}${pages.length > 1 ? `-${i + 1}` : ""}.jpg`, type: "jpeg", quality: 93 }); await p.close(); } finally { fs.rmSync(dir, { recursive: true, force: true }); } }
  return bad;
}
module.exports = { chromium, an, scene, screen, closeup, count, sum, live, reel, film, stills, LOGO, url, SCREENS };
