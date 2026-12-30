// A beam sweeps the dark and finds what was hidden. p: title, items [..], stamp
const { U, plate, tw, esc } = require("./common.cjs");
module.exports = { mood: "night", sfx: [["click", 0], ["riser", 0.2], ["hit", 1.4]], draw: (p, a, len) => {
  const items = p.items || [], spots = [[90, 560], [560, 700], [180, 880], [520, 470], [330, 1010]];
  return `<svg width=1080 height=1920 style="position:absolute;left:0;top:0"><g${tw([a, len, { rotation: -24, svgOrigin: "540 1220" }, { rotation: 24, svgOrigin: "540 1220" }, "sine.inOut"])}><path d="M540 1220L170 260H910Z" fill="#fff3b0" opacity=".34"/><ellipse cx=540 cy=300 rx=370 ry=110 fill="#fff3b0" opacity=".3"/></g></svg>` +
    items.map((t, i) => U.pop(a + 0.35 + i * 0.3, `<span data-t>${esc(t)}</span>`, `position:absolute;left:${spots[i % 5][0]}px;top:${spots[i % 5][1]}px;max-width:430px;background:#111c33;border:4px solid ${U.RED};border-radius:28px;padding:24px 34px;font:800 46px Rubik;color:#fff;box-shadow:0 0 50px ${U.RED}77;direction:rtl`)).join("") +
    (p.title ? plate(p.title, { y: 236, when: a }) : "") + (p.stamp ? plate(p.stamp, { y: 1050, size: 90, bg: U.RED, when: a + Math.min(1.5, len * 0.65), tilt: -6 }) : "");
} };
