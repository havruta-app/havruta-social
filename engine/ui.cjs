// Pieces of the motion graphics. Everything is drawn here in HTML and SVG, in screen coordinates (1080x1920).
const r2 = (n) => +(+n).toFixed(3), esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const RED = "#EF4444", GOLD = "#F5C431", GREEN = "#10B981", SIGN = "linear-gradient(90deg,#8CE0B0,#7CC4FA,#B79CED)";
const tw = (...k) => ` data-tw='${JSON.stringify(k.map(([at, d, from, to, ease]) => [r2(at), r2(d), from, to, ease || "power2.out"]))}'`;
const box = (x, y, w, h, css = "") => `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}`;
/** Springs in at `at`, then keeps breathing so nothing is ever still. */
const pop = (at, html, style, extra = "") => `<div style="${style}"${tw([at, 0.42, { opacity: 0, scale: 0.55, y: 70 }, { opacity: 1, scale: 1, y: 0 }, "back.out(1.9)"])}${extra}>${html}</div>`;
const float = (at, d, html, style, dy = 14) => `<div style="${style}"${tw([at, d, { y: -dy, rotation: -1 }, { y: dy, rotation: 1 }, "sine.inOut"])}>${html}</div>`;
/** A big line of type, centred. color "sign" = the gradient. */
function title(text, { y, size = 120, color = "#fff", at = 0, x = 60, w = 960, from = { opacity: 0, scale: 1.5, y: 40 } }) {
  const paint = color === "sign" ? `background:var(--sign,${SIGN});-webkit-background-clip:text;background-clip:text;color:transparent` : `color:${{ "#fff": "var(--on,#fff)", [RED]: "var(--red)", [GOLD]: "var(--gold)", [GREEN]: "var(--green)" }[color] || color};text-shadow:var(--shade,0 8px 40px #000c)`;
  return `<div style="position:absolute;left:${x}px;width:${w}px;top:${y}px;text-align:center;font-family:Rubik;font-weight:900;font-size:${size}px;line-height:1.08"${tw([at, 0.36, from, { opacity: 1, scale: 1, x: 0, y: 0 }, "back.out(1.5)"])}><span data-t style="display:inline-block;${paint}">${esc(text)}</span></div>`;
}
const chip = (text, color, { size = 52, ink = "#07101f" } = {}) => `<span data-t style="display:inline-block;font-family:Rubik;font-weight:800;font-size:${size}px;color:${ink};background:${color};border-radius:999px;padding:14px 40px 18px;box-shadow:0 0 60px ${color}88">${esc(text)}</span>`;
const at = (x, y, w, html, when, extra = "") => pop(when, html, `position:absolute;left:${x}px;top:${y}px;width:${w}px;text-align:center`, extra);
const svg = (x, y, w, h, body, view = `0 0 ${w} ${h}`) => `<svg style="${box(x, y, w, h, "overflow:visible")}" viewBox="${view}">${body}</svg>`;
/** A stroke that draws itself. */
const draw = (d, color, width, when, secs, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" ${extra}${tw([when, secs, { strokeDashoffset: 1 }, { strokeDashoffset: 0 }, "power1.inOut"])}/>`;
/** A number that runs from a to b. */
const counter = (a, b, when, secs, { x = 0, y, w = 1080, size = 260, color = "#fff", pre = "", post = "" }) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;text-align:center;font-family:Rubik;font-weight:900;font-size:${size}px;color:${{ "#fff": "var(--on,#fff)", [RED]: "var(--red)", [GOLD]: "var(--gold)", [GREEN]: "var(--green)" }[color] || color};direction:ltr;text-shadow:var(--shade);line-height:1"${tw([when, 0.3, { opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1 }, "back.out(1.6)"])}><span data-t style="display:inline-block">${pre}<span data-count="${a},${b},${r2(when)},${r2(when + secs)},0">${a}</span>${post}</span></div>`;
const glass = (x, y, w, h, html, edge = "#ffffff24", bg = "#101b33e8") => `<div style="${box(x, y, w, h, `background:${bg};border:3px solid ${edge};border-radius:40px;box-shadow:0 40px 100px #000b;overflow:hidden`)}">${html}</div>`;
const shake = (when, d = 0.45) => tw([when, d / 5, { x: 0 }, { x: -26 }], [when + d / 5, d / 5, { x: -26 }, { x: 22 }], [when + (2 * d) / 5, d / 5, { x: 22 }, { x: -14 }], [when + (3 * d) / 5, d / 5, { x: -14 }, { x: 8 }], [when + (4 * d) / 5, d / 5, { x: 8 }, { x: 0 }]);
const flash = (when, color = RED) => `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,${color}cc,${color}33 70%);opacity:0"${tw([when, 0.07, { opacity: 0 }, { opacity: 0.85 }], [when + 0.07, 0.5, { opacity: 0.85 }, { opacity: 0 }])}></div>`;
const LOCK = (color, s = 1) => `<svg width="${200 * s}" height="${240 * s}" viewBox="0 0 200 240"><path d="M50 110V74a50 50 0 0 1 100 0v36" fill="none" stroke="#dbe4f5" stroke-width="22"/><rect x="24" y="106" width="152" height="120" rx="28" fill="${color}"/><circle cx="100" cy="155" r="18" fill="#07101f"/><rect x="92" y="160" width="16" height="36" rx="8" fill="#07101f"/></svg>`;
const PERSON = (color) => `<svg width="100%" height="100%" viewBox="0 0 200 200"><circle cx="100" cy="100" r="94" fill="#0e1b2e" stroke="${color}" stroke-width="10"/><circle cx="100" cy="80" r="34" fill="${color}"/><path d="M40 164c8-38 34-52 60-52s52 14 60 52" fill="${color}"/></svg>`;
module.exports = { r2, esc, RED, GOLD, GREEN, SIGN, tw, box, pop, float, title, chip, at, svg, draw, counter, glass, shake, flash, LOCK, PERSON };
