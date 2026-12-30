// The two of Havruta talking. p: title, dialogue [{speaker gold|blue, text, mood panic|smug|shock|win, start, end, appClipId}] (times from the scene's start)
const { U, plate, confetti, r2, tw, esc } = require("./common.cjs");
const M = require("../mascot.cjs");
module.exports = { mood: "royal", sfx: [["wa_pop", 0.1]], draw: (p, a, len, n, clips, env = []) => {
  const lines = p.dialogue || [], each = len / Math.max(1, lines.length);
  const at = lines.map((l, i) => { const s = a + (l.start ?? i * each); return { ...l, s: r2(s), e: r2(Math.min(a + len, l.end != null ? a + l.end : s + each)) }; });
  const actor = (who, x) => {
    const moves = at.map((l) => { const on = l.speaker === who;
      return [l.s, 0.25, { scale: 1, opacity: 1, rotation: 0 }, { scale: on ? 1.08 : 0.94, opacity: on ? 1 : 0.65, rotation: on ? 0 : who === "gold" ? -5 : 5 }, "back.out(2)"]; });
    const acts = at.filter((l) => l.speaker === who).flatMap((l) => l.mood === "panic" ? Array.from({ length: 6 }, (_, k) => [r2(l.s + 0.3 + k * 0.08), 0.08, { x: k % 2 ? -18 : 18 }, { x: k === 5 ? 0 : k % 2 ? 18 : -18 }, "none"])
      : l.mood === "shock" ? [[l.s + 0.2, 0.18, { y: 0 }, { y: -90 }, "power2.out"], [l.s + 0.38, 0.3, { y: -90 }, { y: 0 }, "bounce.out"]]
      : l.mood === "smug" ? [[l.s + 0.2, 0.5, { rotation: 0 }, { rotation: who === "gold" ? 7 : -7 }, "sine.inOut"]] : [[l.s + 0.2, 0.2, { y: 0 }, { y: -50 }, "power2.out"], [l.s + 0.4, 0.25, { y: -50 }, { y: 0 }, "power2.in"]]);
    return `<div data-stage="actor" style="position:absolute;left:${x}px;top:640px"${tw([a, 0.5, { y: 700 }, { y: 0 }, "back.out(1.3)"])}><div style="transform-origin:50% 100%"${tw(...acts)}><div style="transform-origin:50% 100%"${tw(...moves)}>${M.sprite(who, { height: 400, env, a, b: a + len })}</div></div></div>`;
  };
  const cards = at.map((l) => { const left = l.speaker === "gold", c = M.GLOW[l.speaker];
    return `<div class="sc" style="--s:${l.s} ${l.e};position:absolute;inset:0"><div style="position:absolute;${left ? "left:60px" : "right:60px"};top:${p.title ? 420 : 300}px;width:820px;background:#fffffff2;border:9px solid ${c};border-radius:50px;padding:34px 36px 40px;text-align:center;font:900 70px/1.25 Rubik;color:#101b33;direction:rtl;box-shadow:0 34px 70px #000a,0 0 60px ${c}88"${tw([l.s, 0.28, { scale: 0.4, rotationX: -50, transformPerspective: 900 }, { scale: 1, rotationX: 0 }, "back.out(1.8)"])}><span data-t>${esc(l.text)}</span><i style="position:absolute;bottom:-34px;${left ? "left:150px" : "right:150px"};width:50px;height:50px;background:${c};rotate:45deg;z-index:-1"></i></div>` +
      (l.appClipId ? `<div style="position:absolute;left:340px;top:640px;width:400px;height:400px;border-radius:40px;border:8px solid #070b14;overflow:hidden;box-shadow:0 0 70px #7CC4FA"${tw([l.s + 0.2, 0.4, { scale: 0, rotationY: -60, transformPerspective: 900 }, { scale: 1, rotationY: -8 }, "back.out(1.5)"])}><video id="d${n}_${Math.round(l.s * 100)}" class=clip muted playsinline src="a/clips/${l.appClipId}-${clips[l.appClipId].tone || "dark"}.mp4" data-start="${l.s}" data-duration="${r2(Math.min(l.e - l.s, clips[l.appClipId].dur - 0.05))}" style="width:100%"></video></div>` : "") + (l.mood === "win" ? confetti(l.s, 24) : "") + `</div>`; }).join("");
  return actor("gold", 40) + actor("blue", 685) + cards + (p.title ? plate(p.title, { y: 236, when: a, size: 70 }) : "");
} };
