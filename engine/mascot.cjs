// The two of Havruta as characters that move with the voice. All movement is written ahead from the sound, so every run is the same.
const fs = require("node:fs");
const { r2, tw, esc } = require("./ui.cjs");
const path = require("node:path");
const ROOT = path.resolve(__dirname, "..");
const STEP = 0.1;
const SIZE = { gold: [411, 769], blue: [446, 739] };
const GLOW = { gold: "#F5C431", blue: "#4cc9ff" };

/** How loud the voice is every tenth of a second, 0..1. */
function envelope(wav) {
  if (!wav || !fs.existsSync(wav)) return [];
  const b = fs.readFileSync(wav);
  let p = 12, rate = 48000;
  while (p + 8 <= b.length) {
    const id = b.toString("ascii", p, p + 4), n = b.readUInt32LE(p + 4);
    if (id === "fmt ") rate = b.readUInt32LE(p + 12);
    if (id === "data") {
      const per = Math.round(rate * STEP), out = [];
      for (let s = 0; s + per <= n / 2; s += per) { let e = 0; for (let i = s; i < s + per; i += 8) e += b.readInt16LE(p + 8 + i * 2) ** 2; out.push(Math.sqrt(e / (per / 8)) / 32768); }
      const top = [...out].sort((x, y) => x - y)[Math.floor(out.length * 0.95)] || 1;
      return out.map((v) => r2(Math.min(1, v / top)));
    }
    p += 8 + n + (n % 2);
  }
  return [];
}
/** tw() entries that follow the voice between two moments. make(loudness, i) → the look at that moment. */
function follow(env, a, b, make) {
  let prev = make(0, 0);
  const out = [];
  for (let i = 0, t = a; t + STEP <= b; i++, t += STEP) { const next = make(env[Math.round(t / STEP)] || 0, i); out.push([r2(t), STEP, prev, next, "none"]); prev = next; }
  return out;
}
/** One character: squash and stretch with the voice, a rim light that grows with it, a slow float. */
function sprite(who, { height, env, a, b, flip = false }) {
  const [w, h] = SIZE[who], width = Math.round((height * w) / h), c = GLOW[who];
  return `<div style="position:relative;width:${width}px;height:${height}px"><div style="position:absolute;inset:8% -12%;border-radius:50%;background:radial-gradient(closest-side,${c}cc,transparent)"${tw(...follow(env, a, b, (v) => ({ opacity: r2(0.25 + v * 0.6), scale: r2(0.92 + v * 0.18) })))}></div>` +
    `<div style="position:absolute;inset:0;transform-origin:50% 100%"${tw(...follow(env, a, b, (v, i) => ({ scaleY: r2(1 + v * 0.055), scaleX: r2(1 - v * 0.03), y: r2(Math.sin(i / 5) * 7 - v * 16) })))}><img src="a/mascot/${who}.webp" style="width:100%;height:100%;${flip ? "transform:scaleX(-1);" : ""}filter:drop-shadow(0 0 5px ${c}) drop-shadow(0 30px 34px #000a)"></div></div>`;
}
/** A character that springs in from a side edge during a beat, with a few words. p: {who: gold|blue|both, say} */
function sidekick(p, a, len, env) {
  const height = 232; // fits between the stage and the subtitles, at most 150px wide
  const list = p.who === "both" ? ["gold", "blue"] : [p.who || "gold"];
  return list.map((who, i) => {
    const left = who === "gold", at = a + 0.25 + i * 0.15, floor = 1298;
    const say = p.say && i === 0 ? `<div data-bubble style="position:absolute;${left ? "left" : "right"}:170px;top:${floor - 170}px;background:#fff;color:#101b33;border:7px solid ${GLOW[who]};border-radius:44px;padding:16px 34px 22px;font:900 50px Rubik;direction:rtl;white-space:nowrap;box-shadow:0 20px 40px #0008"${tw([at + 0.25, 0.3, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }, "back.out(2.2)"])}><span data-t>${esc(p.say)}</span></div>` : "";
    return `<div data-mascot style="position:absolute;${left ? "left:20px" : "right:20px"};top:${floor - height}px"${tw([at, 0.45, { x: left ? -300 : 300, rotation: left ? -18 : 18 }, { x: 0, rotation: left ? 4 : -4 }, "back.out(1.6)"])}>${sprite(who, { height, env, a: at, b: a + len })}</div>${say}`;
  }).join("");
}
const files = () => Object.fromEntries(Object.keys(SIZE).map((w) => [`a/mascot/${w}.webp`, path.join(ROOT, `assets/mascot/${w}.webp`)]));
module.exports = { envelope, follow, sprite, sidekick, files, GLOW };
