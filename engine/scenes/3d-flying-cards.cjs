// A storm of pages, files or tabs in depth. p: title, cards [names], count, badge
const { U, plate, fly, paper } = require("./common.cjs");
module.exports = { mood: "alarm", sfx: [["whoosh", 0], ["wa_pop", 0.25], ["wa_pop", 0.5], ["wa_pop", 0.75]], draw: (p, a, len) => {
  const names = p.cards?.length ? p.cards : ["PDF"], n = p.count || 11, colors = ["#e11d48", "#2563eb", "#7c3aed", "#d97706"];
  const spot = [[60, 420], [620, 470], [330, 620], [40, 830], [640, 860], [340, 390], [200, 960], [560, 690], [120, 620], [470, 900], [700, 380], [380, 780]];
  return Array.from({ length: n }, (_, i) => { const [x, y] = spot[i % spot.length]; return fly(a + i * 0.09, len - i * 0.09, paper(390, 260, names[i % names.length], colors[i % 4], 4), { x, y, rx: 10 + (i % 3) * 8, ry: i % 2 ? 28 : -28, rz: ((i * 37) % 26) - 13, dx: i % 2 ? 50 : -50, dy: -40 - (i % 4) * 20, blur: i % 5 === 4 ? 0 : i % 4 === 3 ? 4 : 0 }); }).join("") +
    (p.title ? plate(p.title, { y: 236, when: a, bg: U.RED }) : "") + (p.badge ? plate(p.badge, { y: 880, size: 110, bg: U.GOLD, ink: "#101b33", when: a + Math.min(1.2, len * 0.55), tilt: -4 }) : "");
} };
