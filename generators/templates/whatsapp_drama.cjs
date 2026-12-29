// A made-up course group argues; then a 3D swipe into the live screen. {group,members,day?,msgs:[{who,me,text,wait}],payoff:{img,moves,title,line}}
const { an, scene, screen, closeup, page, LOGO } = require("../engine.cjs"), ic = require("../icons.cjs");
const COL = ["#53bdeb", "#f0a35e", "#c89bf5", "#7fd66b", "#ff8fa3"];
module.exports = (o) => {
  const people = [...new Set(o.msgs.filter((m) => !m.me).map((m) => m.who))], sfx = []; let t = 0.05, body = "", ty = "";
  const at = o.msgs.map((m) => { t += m.wait; return +t.toFixed(2); }), end = t + 0.95;
  o.msgs.forEach((m, i) => {
    sfx.push([at[i], m.me ? "send" : "pop"]);
    const typing = !m.me && m.wait >= 0.7;
    body += `<div class=row style="justify-content:${m.me ? "flex-end" : "flex-start"};${an("pop", at[i] + (i ? 0 : -0.3), 0.26)}"><div class="b ${m.me ? "me" : ""}">${m.me ? "" : `<b style="color:${COL[people.indexOf(m.who) % 5]}">${m.who}</b>`}<div data-t>${m.text}</div><i class=num>${m.time || o.time}${m.me ? `<svg width=34 height=20 viewBox="0 0 34 20" fill=none stroke=#53bdeb stroke-width=3><path d="M2 11l5 5L18 4M13 14l3 2L28 4"/></svg>` : ""}</i></div></div>`;
    if (typing) ty += `<div class=ty style="animation:on .001s linear ${(at[i] - m.wait * 0.8).toFixed(2)}s both,off .001s linear ${at[i]}s forwards">${m.who} מקליד/ה...</div>`;
  });
  const p = o.payoff, e = +end.toFixed(2), dur = +(e + (p.hold || 4.6)).toFixed(2); sfx.push([e - 0.1, "whoosh"], [e + 0.5, "hit"], [e + 2.0, "chime"], [dur - 1.9, "pop"]);
  // the chat scrolls so that the newest message is always seen
  const html = page(
    scene(0, e + 0.4, "background:#0b141a;color:#e9edef", `<svg class=abs width=1080 height=1920 style="opacity:.05"><defs><pattern id=d width=150 height=150 patternUnits=userSpaceOnUse><path d="M20 30h30v24H34l-14 10zM95 90l16 16 22-28M30 110a14 14 0 1 0 .1 0M100 25h28v28h-28z" fill=none stroke=#fff stroke-width=4 /></pattern></defs><rect width=1080 height=1920 fill=url(#d) /></svg>
      <div class=hd><div class=av>${ic("cap", 64, "#fff")}</div><div><div data-t style="font-size:46px;font-weight:600">${o.group}</div><div class=mem>${o.members}${ty}</div></div></div><div class=day>היום</div><div class=chat>${body}</div>`) +
    scene(e, 0, "background:linear-gradient(160deg,#dcf7e9,#f3fbf7);color:#0c2b22", `<div class=pt data-t style="${an("slam", e + 0.4, 0.3)}">${p.title}</div>
      <div class=abs style="top:560px;left:110px;${an("up", e + 0.15, 0.45)}">${screen(p.img, { h: 830, moves: p.moves.map(([t, ...r]) => [e + t, ...r]), css: "box-shadow:0 50px 100px #0c2b2240;border:8px solid #fff" })}</div>
      ${p.call ? closeup(p.call, e + 1.9, p.callTop || 1130, 940, "#0b7a5a") : ""}<div class=pc style="${an("pop", dur - 2, 0.35)}"><span data-t>${p.line || "תשלחו לקבוצה של הקורס"}</span></div><div class=lg data-t>${LOGO}חברותא</div>`, "swipe3d"),
    `.hd{position:absolute;top:0;width:100%;height:330px;padding:190px 60px 26px;background:#1f2c34;display:flex;align-items:center;gap:28px;z-index:3}.av{width:104px;height:104px;border-radius:50%;background:#7b61c9;display:grid;place-items:center}.mem{position:relative;white-space:nowrap;color:#8fa1ab;font-size:32px}
     .chat{position:absolute;inset:450px 40px auto;display:flex;flex-direction:column;gap:20px}.row{display:flex}.b{background:#202c33;border-radius:26px;padding:20px 30px 16px;font-size:${o.size || 50}px;line-height:1.25;max-width:860px;min-width:230px;box-shadow:0 2px 3px #0006}.b.me{background:#005c4b}.b b{font-size:34px;font-weight:600;display:block}.b i{font-style:normal;color:#ffffff90;font-size:26px;display:flex;gap:8px;justify-content:flex-end;margin-top:4px;direction:ltr}
     .ty{position:absolute;inset:0 0 auto;width:700px;background:#1f2c34;color:#25d366}.day{position:absolute;top:362px;left:50%;transform:translateX(-50%);background:#1f2c34;border-radius:16px;padding:8px 26px;font-size:30px;color:#a9b8c0}.pt{position:absolute;top:250px;inset-inline:80px;text-align:center;font-size:86px;font-weight:900;line-height:1.08;text-wrap:balance}
     .pc{position:absolute;top:1432px;inset-inline:90px;text-align:center}.pc span{display:inline-block;background:#0b7a5a;color:#fff;border-radius:60px;padding:24px 48px;font-size:54px;font-weight:800}.lg{position:absolute;top:1590px;width:100%;text-align:center;font-size:44px;font-weight:700}`);
  return { html, dur, sfx, cover: o.cover ?? at[Math.min(3, at.length - 1)] + 0.35 };
};
