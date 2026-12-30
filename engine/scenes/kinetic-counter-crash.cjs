// Numbers that run, on a gauge, and crash. p: title, from, to, pre, post, gauge, crash, label
const { U, plate, confetti, tw } = require("./common.cjs");
module.exports = { mood: "gold", sfx: [["riser", 0], ["hit", 1.2]], draw: (p, a, len) => {
  const run = Math.min(1.2, len * 0.6), color = p.crash ? U.RED : U.GOLD;
  const ticks = Array.from({ length: 25 }, (_, i) => { const t = Math.PI * (1 + i / 24); return `<path d="M${(400 + Math.cos(t) * 372).toFixed(1)} ${(420 + Math.sin(t) * 372).toFixed(1)}L${(400 + Math.cos(t) * 396).toFixed(1)} ${(420 + Math.sin(t) * 396).toFixed(1)}" style="stroke:var(--faint)" stroke-width="7"/>`; }).join("");
  const gauge = !p.gauge ? "" : U.svg(190, 360, 700, 402, `${ticks}<path d="M60 420A340 340 0 0 1 740 420" fill="none" style="stroke:var(--faint);opacity:.35" stroke-width="54"/>` + U.draw("M60 420A340 340 0 0 1 740 420", color, 54, a, run) +
    `<g${tw([a, run, { rotation: -88, svgOrigin: "400 420" }, { rotation: 78, svgOrigin: "400 420" }, "power3.inOut"], [a + run, 0.18, { rotation: 78 }, { rotation: 88 }, "sine.inOut"], [a + run + 0.18, 0.18, { rotation: 88 }, { rotation: 80 }, "sine.inOut"])}><path d="M400 420L386 404L400 108L414 404Z" style="fill:var(--on)"/></g><circle cx="400" cy="420" r="38" fill="${color}"/>`, "0 0 800 460").replace("<svg ", '<svg data-stage="gauge" ');
  return `<div style="position:absolute;inset:0"${tw([a, 0.6, { rotationX: 38, transformPerspective: 1300, scale: 0.7 }, { rotationX: 0, scale: 1 }, "back.out(1.4)"])}>${gauge}</div>` +
    `<div style="position:absolute;inset:0"${U.shake(a + run, p.crash ? 0.7 : 0.35)}>${U.counter(p.from ?? 0, p.to, a, run, { y: p.gauge ? 760 : 520, size: p.gauge ? 150 : 360, color, pre: p.pre || "", post: p.post ? ` <span style="font-size:70px">${U.esc(p.post)}</span>` : "" })}</div>` +
    (p.title ? plate(p.title, { y: 236, when: a }) : "") + (p.label ? plate(p.label, { y: p.gauge ? 930 : 915, size: 50, bg: color, ink: "#101b33", when: a + run }) : "") + (p.crash ? U.flash(a + run) : confetti(a + run, 30));
} };
