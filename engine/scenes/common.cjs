// What every scene draws with: ui.cjs and a few 3D pieces. Scenes keep their content between y 220 and 1050; mark a big picture with data-stage.
const U = require("../ui.cjs");
const { r2, tw, esc } = U;
const F = "font-family:Rubik;font-weight:800;color:#fff";
/** A label on a solid plate, the way a creator titles a shot. */
const plate = (text, { y, size = 92, bg = "#101b33", ink = "#fff", when, tilt = 0, width = 900 }) =>
  `<div style="position:absolute;left:${(1080 - width) / 2}px;width:${width}px;top:${y}px;text-align:center"${tw([when, 0.34, { opacity: 0, scale: 1.7, rotationX: -70, transformPerspective: 900 }, { opacity: 1, scale: 1, rotationX: 0 }, "back.out(1.7)"])}>` +
  `<span data-t class="kplate${bg === "#101b33" ? " kplate-d" : ""}" style="display:inline-block;background:${bg};color:${ink};font:900 ${size}px/1.18 Rubik;padding:12px 34px 18px;border-radius:26px;box-shadow:0 26px 60px #000a;rotate:${tilt}deg;max-width:${width}px">${esc(text)}</span></div>`;
/** Flies in from deep in the frame, then keeps drifting and turning. */
const fly = (when, len, html, { x, y, z = -2600, rx = 24, ry = -30, rz = 0, dx = 0, dy = -30, blur = 0 }) =>
  `<div style="position:absolute;left:${x}px;top:${y}px"${tw([when, 0.55, { opacity: 0, z, rotationX: rx * 3, rotationY: ry * 3, transformPerspective: 1100 }, { opacity: 1, z: 0, rotationX: rx, rotationY: ry, rotation: rz }, "expo.out"], [when + 0.55, Math.max(0.5, len - 0.55), { x: 0, y: 0, rotationY: ry }, { x: dx, y: dy, rotationY: -ry / 2 }, "sine.inOut"])}><div style="filter:blur(${blur}px)">${html}</div></div>`;
/** Small squares falling, for a win. Always the same ones. */
const confetti = (when, n = 46) => Array.from({ length: n }, (_, i) => {
  const x = (i * 241) % 1040 + 20, c = ["#F5C431", "#8CE0B0", "#7CC4FA", "#B79CED", "#ff8fa3"][i % 5], s = 14 + (i % 4) * 6;
  return `<i style="position:absolute;left:${x}px;top:-40px;width:${s}px;height:${s}px;border-radius:${i % 3 ? 4 : 20}px;background:${c}"${tw([when + (i % 9) * 0.05, 1.7 + (i % 5) * 0.2, { y: 0, x: 0, rotation: 0, opacity: 1 }, { y: 1500 + (i % 7) * 90, x: ((i * 53) % 240) - 120, rotation: 540, opacity: 0.2 }, "power1.in"])}></i>`;
}).join("");
const paper = (w, h, head, color, lines = 6) => `<div style="width:${w}px;height:${h}px;background:#fdfcf8;border-radius:22px;box-shadow:0 40px 80px #0009;overflow:hidden;direction:rtl"><div style="background:${color};padding:14px 24px;font:800 34px Rubik;color:#fff;white-space:nowrap" dir=auto>${esc(head)}</div>${Array.from({ length: lines }, (_, i) => `<div style="height:14px;border-radius:7px;background:#c3cadb;margin:30px 26px 0 ${26 + ((i * 47) % 110)}px"></div>`).join("")}</div>`;
module.exports = { U, F, plate, fly, confetti, paper, r2, tw, esc };
