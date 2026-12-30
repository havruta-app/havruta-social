// story.json + the heard timeline → one film: moods behind, scenes on the spoken words, subtitles, sound.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const U = require("./ui.cjs");
const SCENES = require("./scenes/index.cjs");
const M = require("./mascot.cjs");
const { r2, tw, esc } = U;
const ROOT = path.resolve(__dirname, "..");
const clips = require("../assets/clips/index.json");
const studio = require("../config/studio.json");

const STYLES = require("./styles/index.cjs");

const bare = (s) => String(s).replace(/[^0-9a-zא-ת]/gi, "");

/** When each scene starts: on its word as spoken, after the scene before it; else evenly in what is left. */
function starts(scenes, tl, log) {
  const words = tl.subtitles.flatMap((c) => c.words);
  let after = 0;
  const at = scenes.map((s, i) => {
    if (i === 0) return 0;
    const w = words.find((w) => w[1] > after + 0.7 && bare(w[0]).includes(bare(s.on || "\0")));
    if (!w) { if (s.on) log.push(`word not heard: ${s.on}`); return null; }
    return (after = r2(w[1] - 0.08));
  });
  for (let i = 1; i < at.length; i++) if (at[i] === null) { let j = i; while (j < at.length && at[j] === null) j++; const end = j < at.length ? at[j] : tl.seconds; for (let k = i; k < j; k++) at[k] = r2(at[i - 1] + (end - at[i - 1]) * (k - i + 1) / (j - i + 1)); }
  return at;
}

const subtitles = (tl, dur, col) => tl.subtitles.map((c, i) => {
  const end = Math.min(dur, tl.subtitles[i + 1]?.start ?? c.end + 0.6);
  return `<div class="sc ksub" data-behind style="--s:${r2(c.start)} ${r2(end)}"><div${tw([c.start, 0.16, { scale: 0.86 }, { scale: 1 }, "back.out(2)"])}>${c.words.map(([w, a, b]) => `<b${tw([a, 0.1, { color: col.color, scale: 1 }, { color: col.active, scale: 1.08 }, "power1.out"], [Math.max(a + 0.12, b), 0.1, { color: col.active, scale: 1.08 }, { color: col.color, scale: 1 }, "power1.in"])}>${esc(w)}</b>`).join(" ")}</div></div>`;
}).join("");

const CSS = `
.kmood{position:absolute;inset:0}
.kmood i{position:absolute;width:1100px;height:1100px;border-radius:50%}
.kray{position:absolute;inset:-300px;background:repeating-linear-gradient(115deg,transparent 0 150px,#ffffff0c 150px 260px)}
.kdots{position:absolute;inset:-160px;background-image:radial-gradient(#ffffff2b 2.5px,transparent 3px);background-size:54px 54px}
.ksub{position:absolute;left:40px;width:1000px;top:1308px;height:192px;display:flex;align-items:flex-end;justify-content:center;text-align:center;z-index:40}
.ksub div{direction:rtl;font:900 68px/1.32 Rubik;color:#fff;text-shadow:0 4px 18px #000c}
.ksub b{display:inline-block;margin:0 6px;-webkit-text-stroke:10px #060b16;paint-order:stroke fill}
.ktx{background:linear-gradient(90deg,#B79CED,#7CC4FA,#8CE0B0,#F6C84C);-webkit-background-clip:text;background-clip:text;color:transparent}
`;

module.exports = (story, tl, files, styleId = "havruta-3d-navy") => {
  const style = STYLES.styles[styleId];
  if (!style) throw new Error(`no style "${styleId}": ${Object.keys(STYLES.styles).join(", ")}`);
  const log = [], dur = r2(tl.seconds + 1.1), scenes = story.scenes, at = starts(scenes, tl, log);
  const sfx = [], env = M.envelope(files.voice);
  let body = "", back = "";
  scenes.forEach((s, i) => {
    const sc = SCENES[s.type];
    if (!sc) throw new Error(`no scene "${s.type}"`);
    if (s.clip && !clips[s.clip]) throw new Error(`no clip "${s.clip}" in clips-library`);
    const a = at[i], end = i + 1 < at.length ? at[i + 1] : dur, len = r2(end - a);
    const mood = s.mood || sc.mood, [c1, c2, l1, l2, l3] = style.moods[mood] || style.moods.night;
    for (const [n, o] of sc.sfx) if (a + o < dur - 0.4 && o < len) sfx.push([r2(a + o), style.sfx.swap[n] || n]);
    const light = (x, y, c, dx, dy) => `<i style="left:${x}px;top:${y}px;background:radial-gradient(closest-side,${c}${style.lights},transparent)"${tw([a, len, { x: 0, y: 0 }, { x: dx, y: dy }, "sine.inOut"])}></i>`;
    back += `<div class="sc kmood" data-behind style="--s:${a} ${i + 1 < at.length ? end + 0.2 : 0};background:linear-gradient(170deg,${c1},${c2} 55%,${style.floor})"${tw([a, i ? 0.22 : 0.01, { opacity: i ? 0 : 1 }, { opacity: 1 }])}>${light(420, -420, l1, -260, 220)}${light(-460, 380, l2, 380, -160)}${light(-420, 1150, l3, 300, -240)}</div>`;
    // the camera: every scene pushes in a little, so nothing ever stands still. It ends at 1, never past what the scene drew.
    body += `<div class="sc" data-beat="${i}" data-from="${a}" style="--s:${a} ${i + 1 < at.length ? end : 0};position:absolute;inset:0"><div style="position:absolute;inset:0;transform-origin:540px 250px"${tw([a, len, { scale: 0.94 }, { scale: 1 }, "none"])}>${sc.draw(s, a, len, i, clips, env)}</div>${s.mascot ? M.sidekick(s.mascot, a, len, env) : ""}</div>`;
    if (s.mascot?.say) sfx.push([r2(a + 0.5), "wa_pop"]);
  });
  back += style.deco(tw, dur);
  const mix = { dur, voice: files.voice, sfx, bed: null, mix: { ...studio.audio, sfx_db: style.sfx.db } };
  return {
    log, at, dur, sfx, cover: story.cover_at ?? 1.3, coverHide: ".ksub", body: back + body + subtitles(tl, dur, style.sub), css: CSS + style.css + `.ksub div{color:${style.sub.color};text-shadow:none}.ksub b{-webkit-text-stroke-color:${style.sub.stroke}}`, files: Object.assign(M.files(), Object.fromEntries((files.media ? fs.readdirSync(files.media) : []).map((f) => [`a/media/${f}`, path.join(files.media, f)]))),
    audio: async (out) => { fs.writeFileSync(out + ".json", JSON.stringify(mix)); execFileSync(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "voice/mix.py"), out + ".json", out]); },
  };
};
