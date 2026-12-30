// One line drawing turning in space, with at most a few words. p: prop (any name in engine/illustrations), title, label, text
const { U, plate } = require("./common.cjs");
const { art } = require("../illustrations/index.cjs");
module.exports = { mood: "royal", sfx: [["whoosh", 0], ["chime", 0.6]], draw: (p, a, len) =>
  art(p.prop || "trophy-medal", a, len, p.title ? { x: 140, y: 420, w: 800 } : { x: 90, y: 310, w: 900 }) +
  (p.title ? plate(p.title, { y: 236, when: a, size: p.title.length > 16 ? 62 : p.title.length > 11 ? 74 : 100 }) : "") + (p.text ? plate(p.text, { y: 640, size: 130, when: a + 0.5 }) : "") +
  (p.label ? plate(p.label, { y: 945, size: 52, bg: { RED: U.RED, GREEN: U.GREEN, BLUE: "#7CC4FA" }[p.color] || U.GOLD, ink: "#101b33", when: a + Math.min(0.9, len * 0.5) }) : "") };
