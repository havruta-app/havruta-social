// The one renderer. Templates describe; motion.js moves; HyperFrames (Apache-2.0) films; sound.py plays.
const PY = process.platform === "win32" ? "python" : "python3";
const { chromium } = require("playwright"), exec = require("util").promisify(require("child_process").execFile), fs = require("fs"), path = require("path"), os = require("os");
const { ROOT, studio, registry } = require("./config.cjs"), K = require("./kit.cjs"), { safe_zone: Z, video: V } = studio, url = K.url;
const page = (body, css, w, h, dur, audio, loop, fit) => `<!doctype html><html lang="he"><head><meta charset="UTF-8"><meta name="viewport" content="width=${w}, height=${h}"><script src="${url("gsap.min.js")}"></script><style>${css}#root{width:${w}px;height:${h}px}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-loop="${loop}" data-width="${w}" data-height="${h}">${audio}${body}</div>${fit ? `<script>window.__FIT=${JSON.stringify(fit)}</script>` : ""}<script src="${url("motion.js")}"></script></body></html>`;

/** A folder with everything one page needs. The last picture of a clip stays on the screen after it ends. */
async function project(html, extra = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "hv-")); fs.mkdirSync(d + "/a/clips", { recursive: true });
  for (const f of ["logo.svg", "motion.js", "grain.png", "fonts"]) fs.cpSync(path.join(__dirname, f), `${d}/a/${f}`, { recursive: true });
  fs.copyFileSync(path.join(ROOT, "assets/duo.webp"), `${d}/a/duo.webp`);
  for (const [, f] of html.matchAll(/a\/shots\/([\w.-]+\.jpg)/g)) { fs.mkdirSync(d + "/a/shots", { recursive: true }); fs.copyFileSync(path.join(__dirname, "shots", f), `${d}/a/shots/${f}`); }
  for (const f of new Map([...html.matchAll(/a\/clips\/([\w-]+)-end\.jpg/g)].map((m) => [m[1], 1])).keys()) { fs.copyFileSync(path.join(ROOT, `assets/clips/${f}.mp4`), `${d}/a/clips/${f}.mp4`); await exec("ffmpeg", ["-v", "error", "-y", "-sseof", "-0.2", "-i", `${d}/a/clips/${f}.mp4`, "-update", "1", "-q:v", "2", `${d}/a/clips/${f}-end.jpg`]); }
  for (const [to, from] of Object.entries(extra)) { fs.mkdirSync(path.dirname(`${d}/${to}`), { recursive: true }); fs.copyFileSync(from, `${d}/${to}`); }
  fs.copyFileSync(require.resolve("gsap/dist/gsap.min.js"), d + "/a/gsap.min.js"); fs.writeFileSync(d + "/index.html", html); return d;
}
/** Measures every text ([data-t]) at one moment. reel: keep clear of Instagram's own buttons (safe_zone in config/studio.json). */
const measure = (p, t, reel, still) => p.evaluate(([t, reel, still, Z]) => {
  __timelines.main.seek(t); const out = [], boxes = [], W = innerWidth, H = innerHeight;
  for (const e of document.querySelectorAll("[data-t]")) {
    if (getComputedStyle(e).visibility === "hidden") continue;
    let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= /blur\((?!0px)/.test(getComputedStyle(n).filter) ? 0 : +getComputedStyle(n).opacity; if (o < 0.97) continue;
    if ([...e.querySelectorAll("span")].some((s) => +getComputedStyle(s).opacity < 0.97)) continue; // still arriving
    const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(), say = (m) => out.push(`${m}: ${e.textContent.trim().slice(0, 36)} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}] at ${t}s`);
    if (!e.textContent.trim()) { if (!e.hasAttribute("data-typed")) out.push(`empty text at ${t}s`); continue; }
    if (still) { for (const [o, n] of boxes) if (b.top < o.bottom - 14 && b.bottom > o.top + 14 && b.left < o.right - 8 && b.right > o.left + 8) say(`on top of "${n}"`); boxes.push([b, e.textContent.trim().slice(0, 20)]); }
    if (b.left < Z.side || b.right > W - Z.side || b.top < 0 || b.bottom > H) say("outside the picture");
    if (e.scrollWidth > e.clientWidth + 3 && getComputedStyle(e).display !== "inline") say("wider than its box");
    if (e.dataset.fit && e.scrollHeight > +e.dataset.fit.split(",")[2] + 6) say("too long for its place");
    if (reel && !e.closest("[data-behind]") && (b.top < Z.top || b.bottom > Z.bottom || (b.right > Z.right && b.bottom > Z.right_from))) say("under Instagram's buttons");
  }
  if (reel && document.querySelector(".ksub")) {
    const seen = (e) => { if (getComputedStyle(e).visibility === "hidden") return false; let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o > 0.6; };
    const boxOf = (e) => { if (e.tagName === "IMG") return e.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const things = [...document.querySelectorAll("[data-t], .ksub b, [data-mascot] img")].filter(seen).map((e) => ({ e, b: boxOf(e), kind: e.closest(".ksub") ? "subtitle" : e.tagName === "IMG" ? "mascot" : e.closest("[data-mascot], [data-bubble]") ? "bubble" : "text", name: (e.textContent || "").trim().slice(0, 24) || "mascot" }));
    for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) { const x = things[i], y = things[j];
      if ((x.kind === "subtitle" && y.kind === "subtitle") || (x.kind === "mascot" && y.kind === "mascot") || x.e.contains(y.e) || y.e.contains(x.e)) continue;
      if (x.b.left < y.b.right - 12 && x.b.right > y.b.left + 12 && x.b.top < y.b.bottom - 16 && x.b.bottom > y.b.top + 16) out.push(`overlap: ${x.kind} "${x.name}" on ${y.kind} "${y.name}" at ${t}s`); }
    for (const x of things) if (x.kind === "text" && x.b.bottom > 1300) out.push(`below the stage: "${x.name}" at ${t}s`);
    // Story reels: the stage is y 220 to 1050, the mascot's band is below it, the words are 400 to 435 from the bottom.
    for (const x of things) {
      const beat = x.e.closest("[data-beat]");
      if (x.kind === "text" && beat && t - beat.dataset.from >= 0.9 && (x.b.bottom > 1062 || x.b.top < 200)) out.push(`outside the stage: "${x.name}" [${Math.round(x.b.top)},${Math.round(x.b.bottom)}] at ${t}s`);
      if (x.kind === "mascot" && x.b.width > 220) out.push(`mascot wider than 220px at ${t}s`);
    }
    for (const e of document.querySelectorAll("[data-stage]")) {
      const beat = e.closest("[data-beat]"); if (!beat || t - beat.dataset.from < 0.9 || !seen(e)) continue;
      const b = e.getBoundingClientRect(); if (b.bottom > 1062 || b.top < 200) out.push(`picture outside the stage: ${e.dataset.stage} [${Math.round(b.top)},${Math.round(b.bottom)}] at ${t}s`);
    }
    const beats = new Set(things.map((x) => x.e.closest("[data-beat]")).filter(Boolean)); if (beats.size > 1) out.push(`text of two scenes at once at ${t}s`);
    for (const e of document.querySelectorAll(".ksub")) { if (getComputedStyle(e).visibility === "hidden") continue; const low = H - e.getBoundingClientRect().bottom; if (low < 400 || low > 435) out.push(`subtitles ${Math.round(low)}px from the bottom at ${t}s`); }
  }
  // A part with its own times stays on when the scene around it is over, unless it has an end.
  const on = (e) => getComputedStyle(e).visibility !== "hidden", timed = (e) => e.style.getPropertyValue("--s");
  for (const e of document.querySelectorAll("#root [style]")) { if (!timed(e) || !on(e) || !e.textContent.trim() || e.closest(".again")) continue; let n = e.parentElement; while (n && !(n.style && timed(n))) n = n.parentElement; if (n && !on(n)) out.push(`left over from an earlier scene: ${e.textContent.trim().slice(0, 30)} at ${t}s`); }
  return out;
}, [t, reel, still, Z]);
/** The longest time in which nothing new happens. A phone with a clip counts as moving. */
const pace = (p, dur) => p.evaluate((dur) => { const t = [0, dur]; for (const e of document.querySelectorAll("#root [style], #root [data-at], #root video")) { if (e.closest(".again")) continue; const m = (k) => e.style?.getPropertyValue(k).trim(); (m("--g") || "").split("/").forEach((g) => { const [n, a, d] = g.trim().split(" "); if (n && !["drift", "sway", "flow", "film", "blink", "pulse"].includes(n)) { t.push(+a); if (n === "type" || n === "drain") for (let x = +a; x < +a + +d; x += 0.5) t.push(x); } }); if (m("--s")) t.push(+m("--s").split(" ")[0]); if (m("--z")) JSON.parse(m("--z")).forEach((k) => t.push(k[0])); if (e.dataset.at) t.push(+e.dataset.at); if (e.tagName === "VIDEO") for (let x = 0; x <= +e.dataset.duration; x += 0.5) t.push(+e.dataset.start + x); } const s = t.filter((x) => x >= 0 && x <= dur).sort((a, b) => a - b); let gap = [0, 0]; s.forEach((x, i) => { if (i && x - s[i - 1] > gap[0]) gap = [x - s[i - 1], s[i - 1]]; }); return gap; }, dur);
/** Opens the page twice: once to size the type with the real fonts, then as it will be filmed. */
async function open(b, make, w, h, files) {
  const dir = await project(make(null), files), p = await b.newPage({ viewport: { width: w, height: h } }), lost = []; p.on("requestfailed", (r) => !/\.(wav|mp4)$/.test(r.url()) && lost.push(r.url().split("/").pop())); p.on("pageerror", (e) => lost.push(e.message));
  const go = async () => { await p.goto(require("url").pathToFileURL(path.join(dir, "index.html")).href); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); }); };
  await go(); const fit = await p.evaluate(() => __measure()); fs.writeFileSync(dir + "/index.html", make(fit)); await go();
  for (const f of ["Rubik", "Plex"]) if (!(await p.evaluate((f) => [...document.fonts].some((x) => x.family === f && x.status === "loaded"), f))) lost.push(`font ${f}`);
  return { p, lost, dir };
}
const css = (T, skin) => K.skinCss(skin) + (T.css || "");
/** The cover only: the profile grid shows the middle square (420 to 1500), so everything moves down until the whole hook is in it. */
function forGrid(t) {
  __timelines.main.seek(t); const shown = (e) => getComputedStyle(e).visibility !== "hidden", hook = [...document.querySelectorAll("[data-h]")].find((e) => shown(e) && !e.closest(".again")); if (!hook) return;
  const r = hook.getBoundingClientRect(), dy = Math.min(Math.max(0, 480 - r.top), Math.max(0, 1470 - r.bottom)); if (dy < 1) return;
  const walk = (n) => { for (const e of n.children) { if (e.matches("[data-keep]")) continue; const b = e.getBoundingClientRect(), text = e.matches("[data-t]") || e.querySelector("[data-t]"); if (b.width >= 1080 && b.height >= 1700) { if (text) walk(e); } else if (b.top > 5 && (text || b.width < 900)) e.style.translate = `0 ${dy}px`; } };
  walk(document.getElementById("root"));
}
/** Step 1: page, sound, layout checks and cover. Step 2 (film) comes when every piece passed. */
async function reel(b, id, T, { skin, bed }, out) {
  const audio = `<audio id="snd" src="a/s.wav" data-start="0" data-duration="${T.dur}" data-track-index="99" data-volume="1"></audio>`, body = K.backdrop(skin, T.dur) + T.body + K.grain(T.dur);
  const { p, lost, dir } = await open(b, (fit) => page(body, css(T, skin), 1080, 1920, T.dur, audio, V.loop_seconds, fit), 1080, 1920, T.files), bad = new Set(lost.map((x) => `missing: ${x}`));
  // A template with its own sound and length (voice_story: Dor's voice) says so; the rest are mixed here.
  if (T.audio) await T.audio(dir + "/a/s.wav"); else { fs.writeFileSync(dir + "/s.json", JSON.stringify({ dur: T.dur, sfx: [...T.sfx, [T.dur - V.loop_seconds, "whoosh"]].filter(([t]) => t >= 0 && t < T.dur), bed, mix: studio.audio })); await exec(PY, [path.join(__dirname, "sound.py"), dir + "/s.json", dir + "/a/s.wav"]); }
  if (!T.audio && (T.dur < V.min_seconds || T.dur > V.max_seconds)) bad.add(`${T.dur}s long, allowed ${V.min_seconds} to ${V.max_seconds}: ${T.dur > V.max_seconds ? "fewer or shorter texts" : "more texts"}`);
  const times = [...(T.at || []).flatMap((a) => [a - 0.02, a + 0.02])];
  for (let t = 0; t < T.dur - V.loop_seconds; t += 0.25) times.push(t);
  for (const t of times) if (t >= 0 && t < T.dur - V.loop_seconds) (await measure(p, K.r2(t), true)).forEach((x) => bad.add(x));
  const [gap, from] = await pace(p, T.dur - V.loop_seconds); if (!T.audio && gap > V.longest_beat_seconds) bad.add(`nothing new for ${gap.toFixed(1)}s from ${from.toFixed(1)}s`);
  if (!bad.size && !T.noCover) { await p.evaluate(forGrid, T.cover ?? 0.6); if (T.coverHide) await p.addStyleTag({ content: `${T.coverHide}{display:none}` }); await p.screenshot({ path: `${out}/${id}.jpg`, type: "jpeg", quality: 92 }); }
  await p.close(); if (bad.size) fs.rmSync(dir, { recursive: true, force: true }); return { bad: [...bad].slice(0, 6), dir };
}
/** The small headless Chrome films a third faster. Without it, the ordinary one does the job. */
const browser = () => { const full = chromium.executablePath(), root = process.env.PLAYWRIGHT_BROWSERS_PATH || path.resolve(full, "../../.."); try { for (const d of fs.readdirSync(root).filter((x) => /^chromium_headless_shell-\d/.test(x)).sort().reverse()) for (const s of fs.readdirSync(path.join(root, d))) for (const n of ["chrome-headless-shell", "headless_shell"]) if (fs.existsSync(path.join(root, d, s, n))) return path.join(root, d, s, n); } catch {} return full; };
async function film(id, dir, out, o = {}) {
  const env = { ...process.env, DO_NOT_TRACK: "1", HYPERFRAMES_RENDER_LOCK: "off", HYPERFRAMES_BROWSER_PATH: browser() };
  await exec(process.execPath, [path.join(ROOT, "node_modules/hyperframes/bin/hyperframes.mjs"), "render", dir, "-o", `${dir}/raw.mp4`, "-f", String(o.fps || V.fps), "--crf", "14", "--keyframe-interval", "2", "-w", "4", "--strict", "--quiet"], { maxBuffer: 1e8, timeout: o.timeout || 300000, env });
  await exec("ffmpeg", ["-v", "error", "-y", "-i", dir + "/raw.mp4", "-c:v", "libx264", "-preset", "medium", "-crf", String(o.crf || V.crf), "-maxrate", `${o.max_mbps || V.max_mbps}M`, "-bufsize", `${(o.max_mbps || V.max_mbps) * 2}M`, "-pix_fmt", "yuv420p", "-g", String((o.fps || V.fps) * 2), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-use_editlist", "0", "-movflags", "+faststart", `${out}/${id}.mp4`]);
  fs.rmSync(dir, { recursive: true, force: true });
}
async function stills(b, id, T, { skin }, w, h, out) {
  const bad = [];
  for (const [i, body] of T.pages.entries()) { const { p, lost, dir } = await open(b, (fit) => page(K.backdrop(skin, 1) + body + K.grain(1), css(T, skin), w, h, 1, "", 0, fit), w, h); try { bad.push(...lost.map((x) => `missing: ${x}`), ...(await measure(p, 1, h === 1920, true))); await p.screenshot({ path: `${out}/${id}${T.pages.length > 1 ? `-${i + 1}` : ""}.jpg`, type: "jpeg", quality: 93 }); await p.close(); } finally { fs.rmSync(dir, { recursive: true, force: true }); } }
  return bad;
}
/** The look of an item: its own skin and bed, or the first ones the registry allows its template. */
const style = (x) => { const r = registry.templates[x.template]; return { skin: x.theme_skin || r.skins[0], bed: x.audio_bed || r.beds[0] }; };
const build = (x) => require(`../${x.template}/index.cjs`)(structuredClone(x.p), style(x));
module.exports = { chromium, reel, film, stills, style, build, project };
