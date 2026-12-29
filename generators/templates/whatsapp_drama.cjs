// A made-up course group argues; a 3D swipe; the live screen answers.
// p: { group, members, time, msgs: [{who|me, text, wait?}] (4 to 7), payoff: {screen, title, line?}, size? }
const { an, scene, screen, closeup, live, LOGO } = require("../engine.cjs"), ic = require("../icons.cjs");
const COL = ["#53bdeb", "#f0a35e", "#c89bf5", "#7fd66b", "#ff8fa3"];
module.exports = (o) => {
  const people = [...new Set(o.msgs.filter((m) => !m.me).map((m) => m.who))], sfx = [], at = []; let t = 0, body = "", ty = "";
  o.msgs.forEach((m, i) => { m.w = i ? m.wait ?? Math.min(1.15, 0.5 + m.text.length * 0.022) : 0; t += m.w; at.push(+t.toFixed(2)); });
  const e = +(t + 1).toFixed(2), dur = +(e + 4.4).toFixed(1), L = live(o.payoff.screen, e, dur);
  o.msgs.forEach((m, i) => {
    sfx.push([at[i], m.me ? "send" : "pop"]);
    body += `<div class=row style="justify-content:${m.me ? "flex-end" : "flex-start"};${an("pop", i ? at[i] : -1, 0.3)}"><div class="b ${m.me ? "me" : ""}">${m.me ? "" : `<b style="color:${COL[people.indexOf(m.who) % 5]}">${m.who}</b>`}<div class=ln><span data-t class=tx>${m.text}</span><i class=num>${o.time}${m.me ? ` <svg width=34 height=20 viewBox="0 0 34 20" fill=none stroke=#53bdeb stroke-width=3><path d="M2 11l5 5L18 4M13 14l3 2L28 4"/></svg>` : ""}</i></div></div></div>`;
    if (i && !m.me && m.w >= 0.65) ty += `<div class=ty style="--s:${(at[i] - m.w * 0.75).toFixed(2)} ${at[i]}">${m.who} מקליד/ה...</div>`;
  });
  sfx.push([e - 0.1, "whoosh"], [e + 0.45, "hit"], [e + 1.7, "chime"], [dur - 1.7, "pop"]);
  return { dur, sfx, cover: o.cover ?? at[Math.min(3, at.length - 1)] + 0.5,
    body: scene(0, e + 0.5, "background:#0b141a;color:#e9edef", `<svg class=abs width=1080 height=1920 style="opacity:.05"><defs><pattern id=d width=150 height=150 patternUnits=userSpaceOnUse><path d="M20 30h30v24H34l-14 10zM95 90l16 16 22-28M30 110a14 14 0 1 0 .1 0M100 25h28v28h-28z" fill=none stroke=#fff stroke-width=4 /></pattern></defs><rect width=1080 height=1920 fill=url(#d) /></svg>
      <div class=hd><div class=av>${ic("cap", 64, "#fff")}</div><div><div class=gn data-t>${o.group}</div><div class=mem>${o.members}${ty}</div></div></div><div class=day>היום</div><div class=chat>${body}</div>`) +
      scene(e, 0, "background:linear-gradient(160deg,#dcf7e9,#f3fbf7);color:#0c2b22", `<div class=pt data-t style="${an("slam", e + 0.4, 0.3)}">${o.payoff.title}</div><div class=abs style="top:520px;left:150px;${an("up", e + 0.15, 0.5)}">${screen(L.img, { moves: L.moves, css: "box-shadow:0 50px 100px #0c2b2240;border:8px solid #fff" })}</div>
      ${L.call ? closeup(L.call, e + 1.7, L.callTop, dur, "#0b7a5a") : ""}<div class=pc style="${an("pop", dur - 1.8, 0.35)}"><span data-t>${o.payoff.line || "תשלחו לקבוצה של הקורס"}</span></div><div class=lg data-t>${LOGO}חברותא</div>`, "swipe3d"),
    css: `.hd{position:absolute;top:0;width:100%;height:362px;padding:222px 60px 24px;background:#1f2c34;display:flex;align-items:center;gap:28px;z-index:3}.av{width:104px;height:104px;border-radius:50%;background:#7b61c9;display:grid;place-items:center}.gn{font-size:46px;font-weight:600;line-height:1.2}.mem{position:relative;white-space:nowrap;color:#8fa1ab;font-size:32px}.ty{position:absolute;inset:0 0 auto;width:700px;background:#1f2c34;color:#25d366}
     .day{position:absolute;top:386px;left:50%;transform:translateX(-50%);background:#1f2c34;border-radius:16px;padding:8px 26px;font-size:30px;color:#a9b8c0}.chat{position:absolute;top:470px;right:150px;left:44px;display:flex;flex-direction:column;gap:16px}.row{display:flex}.b{background:#202c33;border-radius:26px;padding:14px 28px 16px;max-width:860px;box-shadow:0 2px 3px #0006}.b.me{background:#005c4b}.b b{font-size:34px;font-weight:600;display:block}
     .ln{display:flex;align-items:flex-end;gap:22px}.tx{display:block;font-size:${o.size || 52}px;line-height:1.22}.ln i{font-style:normal;color:#ffffff90;font-size:26px;white-space:nowrap}.pt{position:absolute;top:240px;inset-inline:80px;height:250px;display:flex;flex-wrap:wrap;gap:0 .25em;align-content:center;justify-content:center;font-size:86px;font-weight:900;line-height:1.1}
     .pc{position:absolute;top:1320px;inset-inline:150px;text-align:center}.pc span{display:inline-block;background:#0b7a5a;color:#fff;border-radius:60px;padding:22px 44px;font-size:50px;font-weight:800}.lg{position:absolute;top:1470px;width:100%;text-align:center;font-size:42px;font-weight:700}` };
};
