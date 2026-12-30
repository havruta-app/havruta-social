// The last shot: the two of Havruta, a yellow card with the one thing to do, and the handle. p: lines [..], note
const { U, plate, confetti, tw, esc } = require("./common.cjs");
module.exports = { mood: "night", sfx: [["chime", 0.1]], draw: (p, a, len) => {
  // the card, the note, the handle, then the two of Havruta in what is left above y 1045
  const low = p.note ? 780 : 690, height = 1040 - low, width = Math.round(height * 320 / 283);
  return `<div style="position:absolute;left:90px;top:250px;width:900px"${tw([a, 0.45, { rotation: -10, scale: 0.6, opacity: 0 }, { rotation: -2, scale: 1, opacity: 1 }, "back.out(1.5)"], [a + 0.45, Math.max(0.4, len - 0.45), { rotation: -2 }, { rotation: 1.5 }, "sine.inOut"])}><div style="background:#F5C431;border:8px solid #fff;border-radius:52px;padding:30px 30px 36px;text-align:center;box-shadow:0 40px 90px #000a">${(p.lines || []).map((l) => `<div style="font:900 80px/1.42 Rubik;color:#101b33;direction:rtl"><span data-t>${esc(l)}</span></div>`).join("")}</div></div>` +
    (p.note ? plate(p.note, { y: 575, size: 46, when: a + 0.35 }) : "") + plate("חינם בביו · \u2066@havrutaapp\u2069", { y: p.note ? 675 : 585, size: 46, bg: "#101b33", ink: U.GOLD, when: a + 0.55 }) +
    `<img data-stage="duo" src="a/duo.webp" style="position:absolute;left:${540 - Math.round(width / 2)}px;top:${low}px;width:${width}px;height:${height}px;filter:drop-shadow(0 40px 50px #000a)"${tw([a + 0.2, 0.6, { y: 700, scale: 0.6 }, { y: 0, scale: 1 }, "back.out(1.3)"], [a + 0.8, Math.max(0.4, len - 0.8), { y: 0, rotation: -1.5 }, { y: -14, rotation: 1.5 }, "sine.inOut"])}>` + confetti(a + 0.1, 30);
} };
