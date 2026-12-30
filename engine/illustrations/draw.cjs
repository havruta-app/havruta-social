// The pen all line art is drawn with. Colours are roles (ink, art, art2, red, green, gold): each style pack paints them.
const { r2, tw } = require("../ui.cjs");
const col = (c) => `var(--${c})`;
/** A stroke that draws itself, with a soft glow of its own colour. */
const L = (d, c, w, t, secs = 0.7) => `<path d="${d}" pathLength="1" stroke-dasharray="1" style="fill:none;stroke:${col(c)};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 var(--glow) ${col(c)})"${tw([r2(t), secs, { strokeDashoffset: 1 }, { strokeDashoffset: 0 }, "power1.inOut"])}/>`;
/** A filled shape that fades in after its outline. */
const F = (d, c, t, op = 0.22) => `<path d="${d}" style="fill:${col(c)}"${tw([r2(t), 0.4, { opacity: 0 }, { opacity: op }])}/>`;
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const rect = (x, y, w, h, q = 20) => `M${x + q} ${y}h${w - 2 * q}q${q} 0 ${q} ${q}v${h - 2 * q}q0 ${q} ${-q} ${q}h${-(w - 2 * q)}q${-q} 0 ${-q} ${-q}v${-(h - 2 * q)}q0 ${-q} ${q} ${-q}z`;
const g = (inner, ...moves) => `<g${tw(...moves)}>${inner}</g>`;
const spin = (inner, o, t, secs, deg, ease = "none") => g(inner, [t, secs, { rotation: 0, svgOrigin: o }, { rotation: deg, svgOrigin: o }, ease]);
/** Back and forth: swings, bounces and floats. */
const swing = (inner, t, len, from, to, period = 1.2) => g(inner, ...Array.from({ length: Math.max(1, Math.ceil(len / period)) }, (_, i) => [r2(t + i * period), period, i % 2 ? to : from, i % 2 ? from : to, "sine.inOut"]));
const pop = (inner, o, t) => g(inner, [r2(t), 0.45, { scale: 0, svgOrigin: o }, { scale: 1, svgOrigin: o }, "back.out(2)"]);
module.exports = { L, F, circle, rect, g, spin, swing, pop, col };
