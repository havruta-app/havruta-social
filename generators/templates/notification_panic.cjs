// A lock screen at a bad hour, a loud turn, the live screen.
// p: { clock, date, theme?: 0-3, hook, alerts: [{app: "group"|"grades"|"mom"|"moodle"|"clock", name?, title, text?}] (2 to 4), turn, payoff: {screen, title}, cta }
const { an, scene, screen, closeup, live, LOGO } = require("../engine.cjs"), ic = require("../icons.cjs");
const APP = { group: ["הקבוצה של הקורס", "chat", "#25a35a"], grades: ["ציונים", "bell", "#e0443e"], mom: ["אמא", "phone", "#3b82f6"], moodle: ["מודל", "warn", "#e07b1a"], clock: ["שעון מעורר", "clock", "#6b5bd6"] };
const THEME = [["#5a1230", "#7a2a12", "#ffd23f"], ["#0b2f6b", "#2b0f66", "#7df3ff"], ["#0d4a3a", "#123a5a", "#9dff8a"], ["#4a0f5e", "#7a1238", "#ff9ecb"]];
module.exports = (o) => {
  const step = o.alerts.length > 3 ? 1.05 : 1.25, a = o.alerts.map((x, i) => ({ ...x, at: 0.35 + i * step })), turn = +(a[a.length - 1].at + 1.15).toFixed(2), pay = turn + 1.5, dur = +(pay + 4.3).toFixed(1), L = live(o.payoff.screen, pay, dur), sfx = [];
  a.forEach((x, i) => sfx.push([x.at, "ping"], ...(i ? [[x.at, "buzz"]] : []))); for (let t = 0.7; t < turn; t += 0.85) sfx.push([t, "heart"]);
  sfx.push([turn, "hit"], [pay - 0.12, "whoosh"], [pay + 1.4, "chime"], [dur - 1.6, "pop"]);
  const [c1, c2, hi] = THEME[o.theme || 0];
  return { dur, sfx, cover: o.cover ?? turn + 0.9,
    body: scene(0, turn, `background:radial-gradient(900px 900px at 80% 12%,${c2},transparent 70%),radial-gradient(1000px 1000px at 10% 90%,${c1},transparent 70%),#0a0a12;color:#fff`, `<div class=abs style="inset:0;${an("drift", 0, turn)}"><div class=dt data-t>${o.date}</div><div class=ck>${o.clock}</div></div>
      <div class=hk data-t>${o.hook}</div><div class=st>${a.map((x) => `<div style="${an("drop", x.at, 0.4)}"><div class=nt style="${an("shake", x.at + 0.45, 0.4)}"><div class=ap style="background:${APP[x.app][2]}">${ic(APP[x.app][1], 56, "#fff", 2.2)}</div><div style="flex:1"><div class=nh><span>${x.name || APP[x.app][0]}</span><span>עכשיו</span></div><div class=n1 data-t>${x.title}</div>${x.text ? `<div class=n2 data-t>${x.text}</div>` : ""}</div></div></div>`).join("")}</div>`) +
      scene(turn, pay + 0.4, `background:${hi};color:#14101f`, `<div class=tu data-t style="${an("slam", turn, 0.28)}">${o.turn}</div>`, null, 2) +
      scene(pay, 0, "background:#f5f3ff;color:#14101f", `<div class=pt data-t style="${an("slam", pay + 0.2, 0.3)}">${o.payoff.title}</div><div class=abs style="top:520px;left:150px;${an("up", pay + 0.1, 0.5)}">${screen(L.img, { moves: L.moves, css: "box-shadow:0 40px 90px #1b124036;border:3px solid #14101f" })}</div>
      ${L.call ? closeup(L.call, pay + 1.4, L.callTop, dur) : ""}<div class=ct data-t style="${an("pop", dur - 1.65, 0.35)}">${o.cta}</div><div class=lg data-t>${LOGO}חברותא</div>`, "up"),
    css: `.dt{position:absolute;top:262px;width:100%;text-align:center;font-size:44px;font-weight:500;opacity:.99}.ck{position:absolute;top:306px;width:100%;text-align:center;font-size:220px;font-weight:600;line-height:1;direction:ltr;font-variant-numeric:tabular-nums}
     .hk{position:absolute;top:535px;inset-inline:60px;text-align:center;font-size:88px;font-weight:900;line-height:1.05;color:${hi};text-wrap:balance}.st{position:absolute;top:765px;inset-inline:146px;display:flex;flex-direction:column;gap:18px}
     .nt{display:flex;gap:24px;align-items:center;background:#2b2a3a;border:1px solid #ffffff22;border-radius:40px;padding:22px 28px}.ap{width:96px;height:96px;border-radius:26px;display:grid;place-items:center;flex:none}.nh{display:flex;justify-content:space-between;font-size:28px;opacity:.65}.n1{font-size:44px;font-weight:700;line-height:1.2}.n2{font-size:36px;line-height:1.25}
     .tu{position:absolute;inset:560px 80px auto;text-align:center;font-size:146px;font-weight:900;line-height:1.02;text-wrap:balance}.pt{position:absolute;top:240px;inset-inline:80px;height:250px;display:flex;flex-wrap:wrap;gap:0 .25em;align-content:center;justify-content:center;font-size:84px;font-weight:900;line-height:1.1}
     .ct{position:absolute;top:1330px;inset-inline:150px;text-align:center;font-size:54px;font-weight:800;color:#5b2fd6;text-wrap:balance}.lg{position:absolute;top:1470px;width:100%;text-align:center;font-size:42px;font-weight:700}` };
};
