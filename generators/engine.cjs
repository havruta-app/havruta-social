// Draws a page at exact times and joins it with procedural sound. Every movement is a CSS animation, so any moment can be redrawn exactly.
const { chromium } = require("playwright"), { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
const url = (f) => "file://" + path.join(__dirname, f);
const LOGO = `<svg style="width:1.25em;height:1.25em;vertical-align:-.28em;margin-inline-end:.3em" viewBox="0 0 64 64"><image href="${url("logo.svg")}" width="64" height="64"/></svg>`;
const BASE = `@font-face{font-family:R;src:url(${url("fonts/rubik-hebrew-wght-normal.woff2")});font-weight:300 900;unicode-range:U+0590-05FF,U+FB1D-FB4F,U+20AA}
@font-face{font-family:R;src:url(${url("fonts/rubik-latin-wght-normal.woff2")});font-weight:300 900}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;width:100%;height:100%}body{direction:rtl;font-family:R;position:relative;-webkit-font-smoothing:antialiased}
.sc{position:absolute;inset:0;overflow:hidden}.abs{position:absolute}.num{direction:ltr;unicode-bidi:isolate;display:inline-block;font-variant-numeric:tabular-nums}.bal{text-wrap:balance}
@keyframes on{from{visibility:hidden}to{visibility:visible}}@keyframes off{from{visibility:visible}to{visibility:hidden}}
@keyframes pop{0%{opacity:0;transform:scale(.6) translateY(30px)}65%{opacity:1;transform:scale(1.05)}100%{opacity:1;transform:none}}
@keyframes up{from{opacity:0;transform:translateY(70px)}to{opacity:1;transform:none}}@keyframes fade{from{opacity:0}to{opacity:1}}@keyframes out{to{opacity:0}}
@keyframes slam{0%{opacity:0;transform:scale(2.1)}70%{opacity:1;transform:scale(.96)}100%{opacity:1;transform:none}}
@keyframes drop{0%{opacity:0;transform:translateY(-160px) scale(.94)}70%{opacity:1;transform:translateY(12px)}100%{opacity:1;transform:none}}
@keyframes shake{0%,100%{transform:none}20%{transform:translateX(-16px) rotate(-.6deg)}40%{transform:translateX(14px) rotate(.6deg)}60%{transform:translateX(-10px)}80%{transform:translateX(7px)}}
@keyframes whip{from{transform:translateX(-105%) skewX(8deg);filter:blur(14px)}to{transform:none;filter:none}}
@keyframes swipe3d{from{transform:perspective(2200px) rotateY(-75deg) translateX(-70%);opacity:0}to{transform:none;opacity:1}}
@keyframes drift{from{transform:scale(1)}to{transform:scale(1.06)}}@keyframes grow{from{transform:scaleY(0)}to{transform:none}}@keyframes growx{from{transform:scaleX(0)}to{transform:none}}
@keyframes pulse{0%,100%{transform:none}50%{transform:scale(1.05)}}@keyframes blink{0%,100%{opacity:.25}50%{opacity:1}}`;
const an = (name, at, dur = 0.35, ease = "cubic-bezier(.2,.8,.2,1)") => `animation:${name} ${dur}s ${ease} ${at}s both;`;
/** A part of the film between two moments. `enter` is a keyframe name. */
const scene = (from, to, css, html, enter, drift) => `<div class=sc style="animation:on .001s linear ${from}s both${to ? `,off .001s linear ${to}s forwards` : ""}"><div class=sc style="${enter ? an(enter, from, 0.38) : ""}${css}">${drift ? `<div class=sc style="${an("drift", from, drift, "linear")}">${html}</div>` : html}</div></div>`;
/** A live screen in a rounded frame. moves: [[time, zoom, x%, y%]...]: where the camera looks (percent of the picture). */
let uid = 0;
function screen(img, { w = 860, h = 1000, moves, css = "" }) {
  const id = `cam${uid++}`, H = w * 2196 / 1236, T0 = moves[0][0], T1 = moves[moves.length - 1][0];
  const at = ([t, z, x, y]) => { const c = (v, size, full) => Math.min(0, Math.max(size - full * z, size / 2 - full * z * v / 100)); return `${((t - T0) / (T1 - T0) * 100).toFixed(2)}%{transform:translate(${c(x, w, w).toFixed(1)}px,${c(y, h, H).toFixed(1)}px) scale(${z})}`; };
  return `<style>@keyframes ${id}{${moves.map(at).join("")}}</style><div style="position:relative;direction:ltr;width:${w}px;height:${h}px;border-radius:44px;overflow:hidden;background:#fff;${css}"><img src="${url(`shots/${img}.jpg`)}" style="position:absolute;top:0;left:0;width:${w}px;transform-origin:0 0;animation:${id} ${T1 - T0}s cubic-bezier(.45,.05,.3,1) ${T0}s both"></div>`;
}
/** A close-up of one real element, popping out over the screen. Nothing in it is cut. */
const closeup = (img, at, top, w = 940, line = "#111") => `<div class=abs style="top:${top}px;left:${(1080 - w) / 2}px;z-index:4;${an("pop", at, 0.4)}"><div style="animation:pulse 1.6s ease-in-out ${at + 0.5}s infinite"><img src="${url(`shots/${img}.jpg`)}" style="display:block;width:${w}px;background:#fff;padding:22px;border-radius:34px;border:6px solid ${line};box-shadow:0 40px 90px #0006"></div></div>`;
const count = (a, b, from, to, dec = 0) => `<span class=num data-count="${a},${b},${from},${to},${dec}"></span>`;
const type = (s, from, to) => `<span data-type="${from},${to}">${s}</span>`;
const page = (body, css = "") => `<!doctype html><html lang=he><meta charset=utf-8><style>${BASE}${css}</style><body>${body}</body></html>`;

async function load(b, html, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), f = path.join(fs.mkdtempSync("/tmp/hv-"), "p.html");
  fs.writeFileSync(f, html); await p.goto("file://" + f); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); window.AN = document.getAnimations(); AN.forEach((a) => a.pause());
    document.querySelectorAll("[data-type]").forEach((e) => { e.full = [...e.textContent]; });
    window.seek = (t) => { AN.forEach((a) => { a.currentTime = t * 1000; });
      document.querySelectorAll("[data-count]").forEach((e) => { const [a, b, s, f, d] = e.dataset.count.split(",").map(Number), k = Math.max(0, Math.min(1, (t - s) / (f - s))), v = a + (b - a) * (1 - (1 - k) ** 3); e.textContent = v.toFixed(d); });
      document.querySelectorAll("[data-type]").forEach((e) => { const [s, f] = e.dataset.type.split(",").map(Number), n = Math.floor(e.full.length * Math.max(0, Math.min(1, (t - s) / (f - s)))); e.innerHTML = ""; e.append(e.full.slice(0, n).join("")); const r = document.createElement("span"); r.style.opacity = 0; r.textContent = e.full.slice(n).join(""); e.append(r); }); };
    return document.fonts.size; });
  return p;
}
/** Text that leaves the picture or its own box, measured at the given moments. */
const overflow = (p) => p.evaluate(() => { const out = [], W = innerWidth, H = innerHeight; for (const e of document.querySelectorAll("[data-t]")) { const s = getComputedStyle(e); if (s.visibility === "hidden") continue; let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; if (o < 0.95) continue; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); if (b.width && (b.left < 36 || b.right > W - 36 || b.top < 0 || b.bottom > H)) out.push(`${e.textContent.trim().slice(0, 40)} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]`); } return out; });

async function reel(b, id, { html, dur, sfx, cover, bed }, out, fps = 30) {
  const p = await load(b, html, 1080, 1920), wav = `${out}/${id}.wav`, n = Math.round(dur * fps), bad = new Set();
  fs.writeFileSync(`${out}/${id}.sfx.json`, JSON.stringify({ dur, sfx, bed })); execFileSync("python3", [path.join(__dirname, "sound.py"), `${out}/${id}.sfx.json`, wav]);
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(fps), "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-g", "60", "-flags", "+cgop", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-use_editlist", "0", "-movflags", "+faststart", "-t", String(dur), `${out}/${id}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((r, x) => ff.on("close", (c) => (c ? x(new Error("ffmpeg " + c)) : r())));
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => seek(t), i / fps);
    if (i % 9 === 0) (await overflow(p)).forEach((x) => bad.add(x));
    if (!ff.stdin.write(await p.screenshot({ type: "jpeg", quality: 93 }))) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await done;
  await p.evaluate((t) => seek(t), cover); await p.screenshot({ path: `${out}/${id}.jpg`, type: "jpeg", quality: 92 }); await p.close();
  fs.unlinkSync(wav); fs.unlinkSync(`${out}/${id}.sfx.json`); return [...bad];
}
async function stills(b, id, pages, w, h, out) {
  const bad = [];
  for (const [i, html] of pages.entries()) { const p = await load(b, html, w, h); await p.evaluate(() => seek(99)); bad.push(...(await overflow(p))); await p.screenshot({ path: `${out}/${id}${pages.length > 1 ? `-${i + 1}` : ""}.jpg`, type: "jpeg", quality: 93 }); await p.close(); }
  return bad;
}
module.exports = { chromium, an, scene, screen, closeup, count, type, page, reel, stills, LOGO, url };
