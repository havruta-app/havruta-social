// A year or a place comes out of rings in depth, with a sweep of light. p: year, title, label
const { U, plate, tw, esc } = require("./common.cjs");
module.exports = { mood: "royal", sfx: [["riser", 0], ["hit", 0.6]], draw: (p, a, len) => {
  const rings = Array.from({ length: 7 }, (_, i) => `<div style="position:absolute;left:${540 - 380}px;top:${700 - 380}px;width:760px;height:760px;border-radius:50%;border:${5 + i}px ${i % 2 ? "dashed" : "solid"} ${["#F5C431", "#7CC4FA", "#B79CED"][i % 3]}88"${tw([a + i * 0.05, len, { z: -2600 + i * 90, rotation: 0, rotationX: 62, transformPerspective: 1200, opacity: 0 }, { z: 120 - i * 180, rotation: i % 2 ? 140 : -140, rotationX: 48, opacity: 0.9 }, "power2.out"])}></div>`).join("");
  const stars = Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 397) % 1080}" cy="${(i * 211) % 1100 + 150}" r="${2 + (i % 4)}" style="fill:var(--faint)" opacity="${0.25 + (i % 5) / 8}"/>`).join("");
  return `<svg style="position:absolute;left:0;top:0" width=1080 height=1920${tw([a, len, { scale: 0.8 }, { scale: 1.25 }, "none"])}>${stars}</svg>${rings}` +
    `<div style="position:absolute;left:0;width:1080px;top:520px;text-align:center"${tw([a + 0.1, 0.9, { z: -3000, opacity: 0, transformPerspective: 1100 }, { z: 0, opacity: 1 }, "expo.out"], [a + 1, Math.max(0.5, len - 1), { scale: 1 }, { scale: 1.14 }, "none"])}><span data-t style="font:900 ${String(p.year).length > 6 ? 170 : 300}px/1.1 Rubik;color:var(--on);text-shadow:0 0 60px #F5C431,0 14px 0 #b8860b" dir=auto>${esc(p.year)}</span></div>` +
    `<div style="position:absolute;top:430px;left:-500px;width:200px;height:600px;background:linear-gradient(90deg,transparent,#fff8,transparent);rotate:18deg"${tw([a + 0.9, 0.7, { x: 0 }, { x: 1900 }, "power2.inOut"])}></div>` +
    (p.title ? plate(p.title, { y: 250, when: a + 0.05 }) : "") + (p.label ? plate(p.label, { y: 930, size: 56, bg: U.GOLD, ink: "#101b33", when: a + 0.8 }) : "");
} };
