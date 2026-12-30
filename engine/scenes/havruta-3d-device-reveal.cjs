// The product: a tilted phone with a real recording from the demo, zooming to what matters, a finger and a ring. p: clip, title
const { U, confetti, plate, r2, tw, esc } = require("./common.cjs");
const PHONE = { w: 440, top: 322, h: 705, full: 952 }; // ends above y 1050; the screen is slid to what matters
module.exports = { mood: "win", sfx: [["whoosh", 0], ["chime", 0.3], ["click", 1.1]], draw: (p, a, len, n, clips) => {
  const c = clips[p.clip], tone = c.tone || "dark", run = Math.min(c.dur, len);
  const [lx, ly, lw, lh] = c.look, cx = (lx + lw / 2) * 100, cy = (ly + lh / 2) * 100;
  const clip = `<img src="a/clips/${p.clip}-${tone}-end.jpg" style="position:absolute;inset:0;width:100%"><video id="v${n}" class=clip muted playsinline src="a/clips/${p.clip}-${tone}.mp4" data-start="${a}" data-duration="${r2(Math.min(run, c.dur - 0.05))}" style="position:absolute;inset:0;width:100%"></video>`;
  const ring = `<div style="position:absolute;left:${r2(lx * 100)}%;top:${r2(ly * 100)}%;width:${r2(lw * 100)}%;height:${r2(lh * 100)}%;border:7px solid ${U.GOLD};border-radius:24px;box-shadow:0 0 40px ${U.GOLD}"${tw([a + 0.8, 0.35, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1 }, "back.out(2)"], [a + 1.5, 0.3, { opacity: 1 }, { opacity: 0.35 }, "sine.inOut"])}></div>`;
  const up = r2(Math.max(0, Math.min(PHONE.full - PHONE.h, (ly + lh / 2) * PHONE.full - PHONE.h / 2)));
  const finger = `<div style="position:absolute;left:${r2(cx)}%;top:${r2(cy)}%;width:70px;height:70px;margin:-35px;border-radius:35px;background:#fffc;border:6px solid #101b33;box-shadow:0 10px 30px #000a"${tw([a + 0.35, 0.7, { x: 240, y: 340, opacity: 0 }, { x: 0, y: 0, opacity: 1 }, "power3.out"], [a + 1.1, 0.12, { scale: 1 }, { scale: 0.65 }, "power1.in"], [a + 1.22, 0.2, { scale: 0.65 }, { scale: 1 }, "back.out(3)"])}></div>`;
  return `<div data-stage="phone" style="position:absolute;left:${(1080 - PHONE.w) / 2}px;top:${PHONE.top}px;width:${PHONE.w}px;height:${PHONE.h}px;border:11px solid #070b14;border-radius:52px;overflow:hidden;box-shadow:0 0 0 3px #ffffff40,0 0 110px #7CC4FA77,0 70px 130px #000c"${tw([a, 0.7, { rotationY: -75, rotationX: 22, z: -1100, x: -500, opacity: 0, transformPerspective: 1400 }, { rotationY: -9, rotationX: 5, z: 0, x: 0, opacity: 1 }, "expo.out"], [a + 0.7, Math.max(0.5, len - 0.7), { rotationY: -9, rotationX: 5 }, { rotationY: 7, rotationX: 2 }, "sine.inOut"])}>` +
    `<div style="position:absolute;left:0;width:100%;top:${-up}px;height:${PHONE.full}px;transform-origin:${r2(cx)}% ${r2(cy)}%"${tw([a + 0.4, 1.4, { scale: 1 }, { scale: 1.12 }, "power2.inOut"])}>${clip}${ring}${finger}</div></div>` +
    (p.title ? plate(p.title, { y: 214, size: 58, bg: U.GREEN, ink: "#07261a", when: a + 0.15 }) : "") + confetti(a + 0.3, 30);
} };
