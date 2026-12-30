// Words that hit: the hook, the turn, the punchline. p: lines [{t, color, size}], shake
const { U, plate } = require("./common.cjs");
const { lineArt } = require("../visuals/AnimatedLineArt.mjs");
module.exports = { mood: "night", sfx: [["hit", 0]], draw: (p, a, len) => {
  // shrink and lift the block so that it always ends above y 1040
  const tall = (p.lines || []).reduce((s, l) => s + (l.size || 130) * 1.45 + 24, 0), k = Math.min(1, (p.visual ? 320 : 780) / tall);
  let y = p.visual ? 720 : Math.max(240, Math.min(p.y || 420, 1040 - tall * k));
  const out = (p.lines || []).map((l, i) => {
    const size = Math.round((l.size || 130) * k), html = l.plate ? plate(l.t, { y, size, bg: { RED: U.RED, GOLD: U.GOLD, GREEN: U.GREEN }[l.color] || "#101b33", ink: l.color === "GOLD" || l.color === "GREEN" ? "#101b33" : "#fff", when: a + i * 0.28, tilt: i % 2 ? 2 : -2 })
      : U.title(l.t, { y, size, color: { RED: U.RED, GOLD: U.GOLD, GREEN: U.GREEN, SIGN: "sign" }[l.color] || "#fff", at: a + i * 0.28, x: 80, w: 920 });
    y += size * 1.45 + 24;
    return html;
  }).join("");
  return `<div style="position:absolute;inset:0"${p.shake ? U.shake(a + 0.1, 0.5) : ""}>${out}</div>` + (p.shake ? U.flash(a) : "") + (p.visual ? lineArt(p, a, len, { x: 320, y: 250, size: 430 }) : "");
} };
