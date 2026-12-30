// One drawing of the dictionary, large and alive: it draws itself stroke by stroke and then moves (8 presets).
// Colours, line weight, glow and paper shadow come from the style pack (--art, --art2, --lw, --glow, --echo, --ex).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { dictionary, PRESETS } from "./matcher.mjs";

const need = createRequire(import.meta.url);
const { r2, tw } = need("../ui.cjs");
const { art, names } = need("../illustrations/index.cjs");
const ICONS = path.join(path.dirname(need.resolve("@tabler/icons/package.json")), "icons/outline");
const byId = Object.fromEntries(dictionary.map((e) => [e.id, e]));

/** The paths of a Tabler icon (the invisible 24x24 box it carries is left out). Throws on a wrong name. */
export function paths(name) {
  const svg = fs.readFileSync(path.join(ICONS, `${name}.svg`), "utf8");
  const d = [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]).filter((d) => d !== "M0 0h24v24H0z");
  if (!d.length) throw new Error(`no paths in tabler:${name}`);
  return d;
}
/** Throws when the entry points at nothing. */
export function resolve(entry) {
  const [from, name] = entry.iconSource.split(":");
  if (from === "tabler") return { tabler: paths(name) };
  if (!names.includes(name)) throw new Error(`no illustration "${name}"`);
  return { custom: name };
}

function icon(d, t, len, size) {
  const secs = Math.min(1.1, len * 0.55), each = secs / d.length;
  const stroke = (color, width, extra) => d.map((p, i) => `<path d="${p}" pathLength="1" stroke-dasharray="1 2" style="fill:none;stroke:var(--${color});stroke-width:${width};stroke-linecap:round;stroke-linejoin:round;${extra}"${tw([t + 0.08 + i * each, Math.max(0.18, each * 1.6), { strokeDashoffset: 1.02, opacity: 0 }, { strokeDashoffset: 0, opacity: 1 }, "power1.inOut"])}/>`).join("");
  return `<svg data-stage="drawing" width="${size}" height="${size}" viewBox="0 0 24 24" style="overflow:visible;display:block">
<g style="opacity:var(--echo,.35);transform:translate(var(--ex,.35px),var(--ex,.35px))">${stroke("art2", "var(--lw,1.15px)", "")}</g>
<g style="filter:drop-shadow(0 0 var(--glow) var(--art))">${stroke("art", "var(--lw,1.15px)", "")}</g></svg>`;
}

const loop = (t, len, period, a, b, ease = "sine.inOut") => Array.from({ length: Math.max(1, Math.ceil((len - 0.7) / period)) }, (_, i) => [r2(t + 0.7 + i * period), period, i % 2 ? b : a, i % 2 ? a : b, ease]);
const wrap = (html, ...tracks) => `<div style="position:relative"${tracks.length ? tw(...tracks) : ""}>${html}</div>`;
const fill = (css, ...tracks) => `<div style="position:absolute;inset:0;pointer-events:none;${css}"${tw(...tracks)}></div>`;
const zero = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };
/** name → (drawing, start, length, size) → html. Every entrance has settled within 0.8s. */
export const MOTIONS = {
  "draw-float": (h, t, len) => wrap(wrap(h, ...loop(t, len, 1.3, { y: -14 }, { y: 14 })), [t, 0.5, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }]),
  "slam-bounce": (h, t) => wrap(wrap(h, [t + 0.42, 0.14, { scaleY: 1, scaleX: 1 }, { scaleY: 0.9, scaleX: 1.07 }], [t + 0.56, 0.22, { scaleY: 0.9, scaleX: 1.07 }, { scaleY: 1, scaleX: 1 }, "back.out(3)"]), [t, 0.45, { ...zero, scale: 2.2, y: -160, opacity: 0 }, zero, "bounce.out"]),
  "shake-alarm": (h, t, len) => wrap(wrap(h, ...Array.from({ length: Math.max(1, Math.floor((len - 0.8) / 0.9)) }, (_, i) => [0, 1, 2, 3, 4, 5].map((k) => [r2(t + 0.8 + i * 0.9 + k * 0.07), 0.07, { rotation: [0, -7, 7, -5, 5, -2][k] }, { rotation: [-7, 7, -5, 5, -2, 0][k] }])).flat()), [t, 0.4, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }, "back.out(2.4)"])
    + fill("border:6px solid var(--red);border-radius:50%;opacity:0", ...Array.from({ length: Math.max(1, Math.floor(len / 0.9)) }, (_, i) => [r2(t + 0.3 + i * 0.9), 0.8, { scale: 0.7, opacity: 0.55 }, { scale: 1.12, opacity: 0 }])),
  "orbit-tilt-3d": (h, t, len) => wrap(wrap(h, ...loop(t, len, 1.6, { rotationY: 0, rotationX: 0, transformPerspective: 900 }, { rotationY: 26, rotationX: -9, transformPerspective: 900 })), [t, 0.7, { opacity: 0, rotationY: -80, transformPerspective: 900 }, { opacity: 1, rotationY: 0, transformPerspective: 900 }]),
  "laser-scan": (h, t, len, size) => wrap(h, [t, 0.35, { opacity: 0 }, { opacity: 1 }])
    + `<div style="position:absolute;left:-30px;top:0;width:${size + 60}px;height:8px;border-radius:8px;background:var(--art2);box-shadow:0 0 34px 10px var(--art2);opacity:0"${tw(...Array.from({ length: Math.max(1, Math.floor((len - 0.6) / 1.1)) }, (_, i) => [r2(t + 0.6 + i * 1.1), 1, { y: i % 2 ? size : 0, opacity: 0.85 }, { y: i % 2 ? 0 : size, opacity: 0.85 }, "sine.inOut"]), [r2(t + Math.max(1.7, len - 0.2)), 0.15, { opacity: 0.85 }, { opacity: 0 }])}></div>`,
  "pulse-glow": (h, t, len) => fill("border-radius:50%;background:radial-gradient(closest-side,var(--art),transparent);opacity:0", ...loop(t, len, 0.8, { opacity: 0.05, scale: 0.8 }, { opacity: 0.3, scale: 1.15 }))
    + wrap(wrap(h, ...loop(t, len, 0.8, { scale: 1 }, { scale: 1.06 })), [t, 0.45, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }, "back.out(2)"]),
  "fly-across": (h, t, len) => wrap(wrap(h, ...loop(t, len, 1.7, { x: 0, rotation: 0 }, { x: -34, rotation: -3 })), [t, 0.65, { x: 900, rotation: 14, opacity: 0 }, { x: 0, rotation: 0, opacity: 1 }, "back.out(1.3)"]),
  "flip-reveal": (h, t, len) => wrap(wrap(h, ...loop(t, len, 1.4, { y: -8 }, { y: 8 })), [t, 0.7, { rotationY: 180, scale: 0.6, opacity: 0, transformPerspective: 1100 }, { rotationY: 0, scale: 1, opacity: 1, transformPerspective: 1100 }, "back.out(1.5)"]),
};

/** Depth behind the drawing: rings, a grid or sparks, faint and out of the way of the words. */
function motif(seed, t, len, size) {
  const n = [...seed].reduce((h, c) => h + c.charCodeAt(0), 0) % 3, R = size * 0.64, C = size / 2;
  const spin = tw([t, len, { rotation: 0, svgOrigin: `${C} ${C}` }, { rotation: n === 1 ? 8 : 40, svgOrigin: `${C} ${C}` }, "none"]);
  const body = n === 0 ? [0.72, 0.86, 1].map((k) => `<circle cx="${C}" cy="${C}" r="${R * k}" fill="none" stroke="var(--art2)" stroke-width="2.5" stroke-dasharray="${k * 40} ${k * 26}"/>`).join("")
    : n === 1 ? Array.from({ length: 7 }, (_, i) => { const p = C - R + (i * R) / 3; return `<path d="M${p} ${C - R}V${C + R}M${C - R} ${p}H${C + R}" stroke="var(--art2)" stroke-width="2"/>`; }).join("")
    : Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = R * (0.75 + (i % 5) * 0.07); return `<circle cx="${r2(C + Math.cos(a) * r)}" cy="${r2(C + Math.sin(a) * r)}" r="${4 + (i % 3) * 3}" fill="var(--art2)"/>`; }).join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="position:absolute;left:0;top:0;overflow:visible;opacity:.16"><g${spin}>${body}</g></svg>`;
}

/** The drawing on screen. x, y, size: a square in screen coordinates. */
export function lineArt({ visual, motion }, t, len, { x = 190, y = 320, size = 700 } = {}) {
  const entry = byId[visual];
  if (!entry) throw new Error(`no visual "${visual}" in engine/visuals/dictionary.json`);
  const move = MOTIONS[PRESETS.includes(motion) ? motion : entry.motionPreset];
  const got = resolve(entry), w = Math.min(900, Math.round(size * 1.2));
  const drawing = got.tabler ? icon(got.tabler, t, len, size) : art(got.custom, t, len, { x: (size - w) / 2, y: (size - w * 0.78) / 2, w });
  const inner = got.tabler ? drawing : `<div style="width:${size}px;height:${size}px;position:relative">${drawing}</div>`;
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px">${motif(visual, t, len, size)}${move(inner, t, len, size)}</div>`;
}
