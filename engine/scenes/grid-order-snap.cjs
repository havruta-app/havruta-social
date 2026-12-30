// A mess in the air snaps into three coloured columns. p: title, columns [3], label
const { U, plate, confetti, tw, esc } = require("./common.cjs");
module.exports = { mood: "win", sfx: [["riser", 0], ["hit", 0.9], ["chime", 1.1]], draw: (p, a, len) => {
  const cols = p.columns || ["היום", "השבוע", "אחר כך"], colors = ["#e11d48", "#2563eb", "#059669"];
  const blocks = Array.from({ length: 18 }, (_, i) => { const c = i % 3, r = Math.floor(i / 3);
    return `<div style="position:absolute;left:${115 + c * 290}px;top:${560 + r * 96}px;width:270px;height:74px;border-radius:18px;background:#fdfcf8;box-shadow:0 18px 40px #0008;border-right:16px solid ${colors[c]}"${tw([a + 0.55 + (i % 7) * 0.05, 0.6, { x: ((i * 197) % 700) - 350, y: ((i * 131) % 600) - 300, z: ((i * 89) % 700) - 250, rotation: ((i * 53) % 140) - 70, rotationX: (i * 41) % 90, transformPerspective: 1100 }, { x: 0, y: 0, z: 0, rotation: 0, rotationX: 0 }, "back.out(1.3)"])}></div>`; }).join("");
  return blocks + cols.map((h, c) => U.pop(a + 1.1 + c * 0.1, `<span data-t>${esc(h)}</span>`, `position:absolute;left:${115 + c * 290}px;width:270px;top:430px;text-align:center;background:${colors[c]};border-radius:18px;padding:18px 0;font:800 42px Rubik;color:#fff`)).join("") +
    (p.title ? plate(p.title, { y: 236, when: a }) : "") + (p.label ? plate(p.label, { y: 1140 - 10, size: 46, bg: U.GOLD, ink: "#101b33", when: a + 1.4 }) : "") + confetti(a + 1.1, 24);
} };
