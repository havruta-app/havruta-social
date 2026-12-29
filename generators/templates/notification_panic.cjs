// A lock screen at a bad hour, then the way out. {clock,date,theme,hook,alerts:[{app,icon,color,title,text,at}],turn,payoff:{img,moves,title},cta}
const { an, scene, screen, closeup, page, LOGO } = require("../engine.cjs"), ic = require("../icons.cjs");
module.exports = (o) => {
  const a = o.alerts, turn = o.turnAt, pay = turn + 1.5, dur = pay + (o.hold || 4.4), P = o.payoff, sfx = [];
  a.forEach((x, i) => sfx.push([x.at, i ? "buzz" : "ping"], [x.at, "ping"])); for (let t = 0.7; t < turn; t += 0.85) sfx.push([t, "heart"]);
  sfx.push([turn, "hit"], [pay - 0.12, "whoosh"], [pay + 1.5, "chime"], [dur - 1.7, "pop"]);
  const [c1, c2, hi] = o.theme;
  const html = page(
    scene(0, turn, `background:radial-gradient(900px 900px at 80% 12%,${c2},transparent 70%),radial-gradient(1000px 1000px at 10% 90%,${c1},transparent 70%),#0a0a12;color:#fff`, `<div class=abs style="inset:0;${an("drift", 0, turn, "linear")}"><div class=dt data-t>${o.date}</div><div class=ck>${o.clock}</div></div>
      <div class=hk data-t style="${an("pop", 0, 0.01)}">${o.hook}</div><div class=st>${a.map((x) => `<div style="${an("drop", x.at - 0.05, 0.4)}"><div class=nt style="animation:shake .4s linear ${x.at + 0.35}s both"><div class=ap style="background:${x.color}">${ic(x.icon, 56, "#fff", 2.2)}</div><div style="flex:1"><div class=nh><span>${x.app}</span><span>עכשיו</span></div><div class=n1 data-t>${x.title}</div>${x.text ? `<div class=n2 data-t>${x.text}</div>` : ""}</div></div></div>`).join("")}</div>`) +
    scene(turn, pay + 0.3, `background:${hi};color:#14101f`, `<div class=tu data-t style="${an("slam", turn, 0.28)}">${o.turn}</div>`) +
    scene(pay, 0, "background:#f5f3ff;color:#14101f", `<div class=pt data-t style="${an("up", pay + 0.2)}">${P.title}</div><div class=abs style="top:570px;left:90px;${an("up", pay + 0.1, 0.5)}">${screen(P.img, { w: 900, h: 820, moves: P.moves.map(([t, ...r]) => [pay + t, ...r]), css: "box-shadow:0 40px 90px #1b124036;border:3px solid #14101f" })}</div>
      ${P.call ? closeup(P.call, pay + 1.4, P.callTop || 1130) : ""}<div class=ct data-t style="${an("pop", dur - 1.75, 0.35)}">${o.cta}</div><div class=lg data-t>${LOGO}חברותא</div>`, "up"),
    `.dt{position:absolute;top:250px;width:100%;text-align:center;font-size:44px;font-weight:500;opacity:.85}.ck{position:absolute;top:290px;width:100%;text-align:center;font-size:230px;font-weight:600;line-height:1;direction:ltr;font-variant-numeric:tabular-nums}
     .hk{position:absolute;top:580px;inset-inline:60px;text-align:center;font-size:88px;font-weight:900;line-height:1.05;color:${hi};text-wrap:balance}.st{position:absolute;top:${o.top || 810}px;inset-inline:50px;display:flex;flex-direction:column;gap:22px}
     .nt{display:flex;gap:26px;align-items:center;background:#2b2a3aee;border:1px solid #ffffff22;border-radius:40px;padding:28px 32px}.ap{width:100px;height:100px;border-radius:26px;display:grid;place-items:center;flex:none}.nh{display:flex;justify-content:space-between;font-size:29px;opacity:.65}.n1{font-size:46px;font-weight:700;line-height:1.2}.n2{font-size:38px;opacity:.85;line-height:1.25}
     .tu{position:absolute;inset:520px 70px auto;text-align:center;font-size:150px;font-weight:900;line-height:1;text-wrap:balance}.pt{position:absolute;top:250px;inset-inline:70px;text-align:center;font-size:84px;font-weight:900;line-height:1.08;text-wrap:balance}
     .ct{position:absolute;top:1430px;inset-inline:70px;text-align:center;font-size:58px;font-weight:800;color:#5b2fd6}.lg{position:absolute;top:1590px;width:100%;text-align:center;font-size:44px;font-weight:700}`);
  return { html, dur, sfx, cover: o.cover ?? turn + 0.7 };
};
