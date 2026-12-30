// A laser blade wipes the grey mess into colour. p: title, bad [..], good [..]
const { U, plate, confetti, tw, esc } = require("./common.cjs");
const side = (items, bg, border, ink) => items.map((t, i) => `<div style="position:absolute;left:150px;width:780px;top:${440 + i * 165}px;background:${bg};border:5px solid ${border};border-radius:30px;padding:34px 0;text-align:center;font:800 52px Rubik;color:${ink};direction:rtl"><span data-t>${esc(t)}</span></div>`).join("");
module.exports = { mood: "win", sfx: [["whoosh", 0.7], ["chime", 1.4]], draw: (p, a, len) => {
  const at = a + Math.min(1.1, len * 0.4), t = 0.6;
  return `<div style="position:absolute;inset:0"${tw([at - 0.24, 0.22, { opacity: 1 }, { opacity: 0 }])}>${side(p.bad || [], "#3a3f4f", U.RED, "#e7e9ef")}</div>` +
    `<div style="position:absolute;inset:0"${tw([at, 0.02, { opacity: 0 }, { opacity: 1 }])}><div style="position:absolute;inset:0"${tw([at, t, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }, "power2.inOut"])}>${side(p.good || [], "#0f3a2e", U.GREEN, "#fff")}</div></div>` +
    `<div style="position:absolute;left:-40px;width:1160px;height:14px;top:390px;rotate:-4deg;background:var(--art);border-radius:7px;box-shadow:0 0 30px #fff,0 0 90px ${U.GREEN}"${tw([at, t, { y: 0, opacity: 1 }, { y: 780, opacity: 1 }, "power2.inOut"], [at + t, 0.2, { opacity: 1 }, { opacity: 0 }])}></div>` +
    (p.title ? plate(p.title, { y: 236, when: a }) : "") + confetti(at + t, 26);
} };
