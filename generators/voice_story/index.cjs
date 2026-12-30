// Voice Story: Dor tells it, three illustrations (or a chart, or the live app) move under the words.
// Everything is timed by voice/audio.py's timeline.json; nothing here is written per video.
const path = require("path"), { execFileSync } = require("child_process"), fs = require("fs");
const K = require("../shared/kit.cjs"), { ROOT, studio, read, clips } = require("../shared/config.cjs");
const { g, an, scene, head, phone, esc, r2 } = K, V = () => read("config/voice.json");
/** Where the words sit, in the 1080x1920 picture: above Instagram's own buttons (which begin at 1540), under the art. */
const LAYOUT = { subTop: 1338, subHeight: 182, subSide: 150, subFont: [58, 40] };
// Full screen. Words sit as low as Instagram allows (safe zone ends at 1545), the headline at the top.
const LOW = { top: 1360, h: 184 }, HEAD = { top: 232, h: 180 }, LIFT = 170, FOCUS = 860, APP = 900;
const sc = (from, to, html, extra = "") => `<div class=sc ${from ? "" : "data-open"} style="--s:${r2(from)} ${to ? r2(to) : 0};${extra}">${html}</div>`;
const KB = ["1.04,1.16,0,-1.5", "1.18,1.05,1.5,0", "1.05,1.17,-1.5,1", "1.16,1.06,0,1.5"];

/** Extra movement over a picture: "shake", "sparks", "glow", "pulse", each with "@word" to start when that word is said. */
function effects(list, a, b, tl, len) {
  const at = (w) => (w ? tl.subtitles.flatMap((s) => s.words).find(([x, t]) => t >= a - 0.05 && x.includes(w))?.[1] ?? a : a), out = { shake: "", over: "" };
  let n = 0; const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  for (const f of list || []) {
    const [name, word] = f.split("@"), t = r2(Math.max(0.02, at(word))), rest = r2(Math.max(0.5, a + len - t));
    if (name === "shake") out.shake = an("shake", t, 0.55);
    if (name === "sparks") out.over += Array.from({ length: 28 }, () => `<i class=vspark data-fly="${Math.round(-260 + rnd() * 300)},${Math.round(60 + rnd() * 340)},${r2(0.55 + rnd() * 0.6)}" data-wait="${r2(rnd() * 0.8)}" style="left:${Math.round(800 + rnd() * 150)}px;top:${Math.round(690 + rnd() * 140)}px;opacity:0;${g(an("fly", t, rest))}"></i>`).join("");
    if (name === "glow") out.over += `<i class=vglow style="${g(an("throb", t, rest))}"></i>`;
    if (name === "pulse") out.over += `<i class=vpulse style="opacity:0;${g(an("throb", t, rest))}"></i>`;
  }
  return out;
}
/** A drawn scene, inline, so that its parts can move: every data-m gets this chapter's start and length. */
function puppet(file, name, a, len) {
  return fs.readFileSync(file, "utf8").replace(/id="/g, `id="${name}-`).replace(/url\(#/g, `url(#${name}-`).replace("<svg ", '<svg class=vimg ')
    .replace(/data-m="([a-z]+)"/g, (m, move) => `${m} style="${g(an(move, Math.max(0.02, a), len))}"`);
}
function chart(c, at) {
  const top = Math.max(...c.items.map((i) => +i[1]), 1), color = { good: "#34d399", bad: "#fb7185", plain: "#94a3b8" };
  return `<div class=vct style="top:520px"><span data-t>${esc(c.title)}</span></div>` + c.items.map((it, k) => `<div class=vrow style="top:${640 + k * 170}px"><div class=vrl data-t>${esc(it[0])}</div><div class=vbar><i style="width:${r2((it[1] / top) * 100)}%;background:${color[it[2] || "plain"]};${g(an("wide", at + 0.25 + k * 0.45, 0.6))}"></i></div><b class=num data-t>${esc(it[1])}${esc(c.unit || "")}</b></div>`).join("");
}

/** Meta with shots (drawings of the channel's own): cuts on words, many angles, a framed stage. */
function staged(meta, tl, { bed }, files) {
  const cfg = V(), dur = r2(tl.seconds + cfg.tail_seconds), loop = studio.video.loop_seconds, ch = meta.chapters, words = tl.subtitles.flatMap((s) => s.words);
  const shots = [];
  ch.forEach((c, i) => {
    const from = tl.chapters[i].start, to = i === ch.length - 1 ? dur : tl.chapters[i].end, list = c.shots || [];
    let last = from;
    const at = list.map((s, k) => {
      if (!k) return from;
      const hit = words.find(([w, t]) => t > last + 0.45 && t < to - 0.4 && w.includes(s.word));
      last = hit ? hit[1] - 0.08 : Math.min(to - 0.4, Math.max(last + 0.9, from + ((to - from) * k) / list.length));
      return r2(last);
    });
    list.forEach((s, k) => shots.push({ ...s, a: at[k], b: r2(k === list.length - 1 ? to : at[k + 1]), chapter: i }));
  });
  const MOVE = { in: "1,1.06,0,0", punch: "1.07,1,0,0", left: "1.05,1.05,1.5,0", right: "1.05,1.05,-1.5,0", up: "1.05,1.05,0,-1.5" }, IN = ["zoomin", "", "whip", "", "", "shake"];
  const sfx = [[0.02, "click"]];
  // A gentle step closer, never a tight crop: the whole drawing stays on the screen.
  const view = (s) => { const z = Math.min(1.22, 1 + (1080 / s.w - 1) * 0.28), w = 1080 / z, h = 1920 / z, x = Math.min(Math.max(0, s.x - w / 2), 1080 - w), y = Math.min(Math.max(0, s.y - LIFT - FOCUS / z), 1920 - h); return `${r2(x)} ${r2(y)} ${r2(w)} ${r2(h)}`; };
  const pictures = shots.map((s, n) => {
    const len = Math.max(0.5, s.b - s.a), enter = n ? IN[n % IN.length] : "";
    if (n) sfx.push([Math.max(0, s.a - 0.08), enter === "whip" ? "whoosh" : enter === "shake" ? "hit" : n % 2 ? "click" : "wa_pop"]);
    let inner;
    if (s.art.startsWith("clip_")) {
      // The live site, the whole screen of the phone: nothing of it is cut at the sides or enlarged.
      const c = clips[s.art], h = (APP * 844) / 390, place = `position:absolute;width:${APP}px;height:${r2(h)}px;left:${(1080 - APP) / 2}px;top:${r2((1920 - h) / 2)}px;border-radius:40px`;
      inner = `<div class=vart><img src="a/clips/${s.art}-dark-end.jpg" style="${place}"><video id="vc${n}" src="a/clips/${s.art}-dark.mp4" muted playsinline data-start="${r2(s.a)}" data-duration="${r2(Math.min(c.dur, len))}" data-media-start="${r2(Math.max(0, c.dur - len))}" data-track-index="${60 + n}" style="${place}"></video></div>`;
    } else {
      const svg = puppet(files.puppets[s.art], `s${n}`, s.a, len).replace(/viewBox="0 0 1080 1920"/, `viewBox="${view(s)}" preserveAspectRatio="xMidYMid slice"`);
      inner = `<div class=vart data-kb="${MOVE[s.move] || MOVE.in}" style="${g(an("kb", s.a, len))}">${svg}</div>`;
    }
    const shake = enter === "shake" ? an("shake", s.a + 0.02, 0.4) : "";
    return sc(s.a, n === shots.length - 1 ? 0 : s.b, `<div class=sc style="${enter && !shake ? g(an(enter, s.a, 0.24)) : shake ? g(shake) : ""}">${inner}</div>`);
  }).join("");
  // Never over the app's screen: the button waits for the last shot of it to end.
  const badgeAt = r2(Math.max(0.5, Math.min(tl.seconds - 2.6, shots[shots.length - 1].a), ...shots.filter((s) => s.art.startsWith("clip_")).map((s) => s.b)));
  const badge = meta.payoff?.badge || "חינם בביו";
  const still = (h) => h.replace(/ data-open/g, "");
  // The headline and the button leave the top free while the app's own screen is shown.
  const free = [[0, badgeAt]];
  for (const s of shots.filter((s) => s.art.startsWith("clip_"))) { const [from, to] = free.pop(); free.push(...[[from, Math.min(to, s.a)], [Math.max(from, s.b), to]].filter(([a, b]) => b - a > 0.3)); }
  const title = free.map(([a, b]) => sc(a, b, `<div class=vtop></div>` + head(meta.title, { top: HEAD.top, h: HEAD.h, max: 92, min: 50, inset: 90, css: "color:#fff;" }))).join("");
  const brand = `<div class=vend style="top:${HEAD.top + 24}px;${g(an("pop", badgeAt, 0.35))}"><b data-t>${esc(badge)} · <bdi dir=ltr>@havrutaapp</bdi></b></div>`;
  return {
    dur, sfx, cover: 0.6, coverHide: ".vsub", files: files.images, body: `<div class=vbg></div>${still(pictures)}${still(title)}${brand}${subtitles(tl, dur, loop)}`,
    audio: mixer({ dur, voice: files.voice, sfx, bed, mix: { ...studio.audio, bed_db: cfg.bed_db, sfx_db: cfg.sfx_db } }),
    css: `${CSS()}.vbg{position:absolute;inset:0;background:linear-gradient(180deg,#0b1324,#131c38 60%,#070b16)}
    .vtop{position:absolute;inset:0 0 auto;height:520px;background:linear-gradient(#000c 30%,#0000)}.vart svg{width:100%;height:100%}.vsub{top:${LOW.top}px;height:${LOW.h}px;align-items:flex-end}
    .vend{position:absolute;inset-inline:0;text-align:center;z-index:35}.vend b{display:inline-block;font-family:Rubik;font-weight:800;font-size:52px;color:#0b0d12;background:#F6C84C;border-radius:40px;padding:22px 44px 26px}`,
  };
}
const mixer = (mix) => async (out) => { fs.writeFileSync(out + ".json", JSON.stringify(mix)); execFileSync(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "voice/mix.py"), out + ".json", out]); };
const subtitles = (tl, dur, loop) => tl.subtitles.map((s, i) => {
  const next = tl.subtitles[i + 1]?.start ?? dur, to = r2(Math.min(next, s.end + 0.35, dur - loop));
  return to <= s.start ? "" : `<div class=vsub style="--s:${r2(s.start)} ${to}"><p data-fit="${LAYOUT.subFont},${LAYOUT.subHeight}">${s.words.map(([w, a, b], k) => `<span data-t data-behind class=vw1 style="${g(an("lit", Math.max(0, a), Math.max(0.12, (s.words[k + 1]?.[1] ?? b) - a)))}"><bdi>${esc(w)}</bdi></span>`).join(" ")}</p></div>`;
}).join("");
const CSS = () => `.vart{position:absolute;inset:0}.h mark,.h mark .w{text-shadow:none}.vimg{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover}
    .vsub{position:absolute;top:${LAYOUT.subTop}px;height:${LAYOUT.subHeight}px;inset-inline:${LAYOUT.subSide}px;display:flex;align-items:center;justify-content:center;z-index:40}.vsub p{width:fit-content;max-width:100%;text-align:center;font-family:Rubik;font-weight:800;line-height:1.3;text-wrap:balance;color:#fff;background:#05070d59;border-radius:24px;padding:4px 14px 8px}.vw1{display:inline-block;border-radius:12px;padding:0 7px;color:#fff;text-shadow:0 0 6px #000,0 0 6px #000,0 3px 12px #000,2px 2px 0 #05070d,-2px 2px 0 #05070d,2px -2px 0 #05070d,-2px -2px 0 #05070d}`;

module.exports = (meta, tl, { skin, bed }, files) => {
  if (files.puppets && meta.chapters.every((c) => c.shots?.length)) return staged(meta, tl, { bed }, files);
  const cfg = V(), dur = r2(tl.seconds + cfg.tail_seconds), loop = studio.video.loop_seconds, ch = meta.chapters, tie = meta.dna.product_tie_in;
  const own = ch.findIndex((c) => c.visual === "clip"), last = ch.length - 1;
  const pay = tie !== "subtle_brand_only" && own !== last && !(tie === "mid_reveal" && own >= 0), payAt = r2(Math.max(tl.chapters[last].start + 0.8, tl.seconds - cfg.payoff_seconds));
  const clipOf = (c) => c.clip_id || meta.payoff?.clip || cfg.payoff_clip_by_track[meta.dna.track];
  const sfx = [[0.02, "click"]];
  const picture = (c, i) => {
    const a = tl.chapters[i].start, b = tl.chapters[i].end, len = Math.max(1, (i === last ? dur : b) - a);
    if (c.visual === "clip") {
      const list = c.clips || [clipOf(c)], to = i === last ? dur : b, each = (to - a) / list.length, closing = i === last && tie !== "subtle_brand_only";
      const phones = list.map((clip, k) => sc(r2(a + k * each), k === list.length - 1 ? 0 : r2(a + (k + 1) * each), phone({ clip }, a + k * each + 0.05, a + (k + 1) * each + 0.3, skin, { top: closing ? 540 : 440 }))).join("");
      return `<div class=sc style="background:linear-gradient(170deg,#0b1324,#1b365d)">${phones}${closing ? head(meta.payoff?.title || "נסו את זה [[בחברותא]]", { top: 344, h: 170, max: 88, min: 50, at: a + 0.15, fx: "rise", css: "color:#fff;" }) : ""}</div>`;
    }
    if (c.visual === "chart") return `<div class=sc style="background:linear-gradient(160deg,#111a33,#090b10)">${chart(c.chart_data, a)}</div>`;
    const moving = !!files.images[`a/img/${c.visual}.mp4`], x = effects(c.fx, a, b, tl, len), shake = x.shake || (!c.fx && i === last && last ? an("shake", a + 0.25, 0.5) : "");
    const art = files.puppets?.[c.visual]
      ? `<div class=vart data-kb="${c.kb || KB[i % KB.length]}" style="${g(an("kb", a, len))}">${puppet(files.puppets[c.visual], c.visual, a, len)}</div>`
      : `<div class=vart data-kb="${c.kb || (moving ? "1,1.05,0,0" : KB[i % KB.length])}" style="${g(an("kb", a, len))}"><img class=vimg src="a/img/${c.visual}.jpg">${moving ? `<video class=vimg id="vs${i}" src="a/img/${c.visual}.mp4" muted playsinline data-start="${r2(a)}" data-duration="${r2(i === last ? dur - a : tl.chapters[i].end - a)}" data-media-start="0" data-track-index="${60 + i}"></video>` : ""}</div>`;
    return `<div class=sc style="${shake ? g(shake) : ""}">${art}${x.over}</div>`;
  };
  const scenes = ch.map((c, i) => {
    const a = tl.chapters[i].start, b = i === last ? 0 : tl.chapters[i].end;
    if (i) sfx.push([Math.max(0, a - 0.12), "whoosh"]);
    const title = i ? "" : head(meta.title, { top: 330, h: 260, max: 108, min: 56, inset: 76, css: "color:#fff;text-shadow:0 6px 30px #000c;" });
    const body = picture(c, i) + (c.visual === "clip" ? "" : `<div class=vshade></div>`) + title;
    return sc(a, b, i ? `<div class=sc style="${g(an("zoomin", a, 0.35))}">${body}</div>` : body);
  }).join("");
  let end = "";
  if (pay) {
    const clip = meta.payoff?.clip || cfg.payoff_clip_by_track[meta.dna.track];
    end = sc(payAt, 0, `<div class=sc style="${g(an("whip", payAt, 0.45))}"><div class=sc style="background:linear-gradient(170deg,#0b1324,#1b365d)"></div>${head(meta.payoff?.title || "נסו את זה [[בחברותא]]", { top: 240, h: 180, max: 92, min: 52, at: payAt + 0.12, fx: "rise", css: "color:#fff;" })}${phone({ clip }, payAt + 0.05, dur + 0.3, skin, { top: 450 })}</div>`);
    sfx.push([payAt - 0.05, "whoosh"], [payAt + 1.2, "chime"]);
  }
  const brandAt = r2(Math.max(0.5, pay ? payAt + 0.6 : own === last ? tl.chapters[last].start + 0.6 : tl.seconds - 3));
  const badge = meta.payoff?.badge, brand = `<div class="vh${badge ? " big" : ""}" style="${g(an("pop", brandAt, 0.35))}"><b data-t>${badge ? `${esc(badge)} · <bdi dir=ltr>@havrutaapp</bdi>` : "@havrutaapp"}</b></div>`;
  const subs = subtitles(tl, dur, loop);
  const mix = { dur, voice: files.voice, sfx, bed, mix: { ...studio.audio, bed_db: cfg.bed_db, sfx_db: cfg.sfx_db } };
  return {
    dur, sfx, cover: 0.6, coverHide: ".vsub", files: files.images, body: scenes + end + brand + subs,
    audio: mixer(mix),
    css: `${CSS()}.vshade{position:absolute;inset:0;background:linear-gradient(#000b 0,#0007 22%,#0000 40%,#0000 55%,#000a 70%,#0006 100%)}
    .vh{position:absolute;top:1236px;inset-inline:0;text-align:center;z-index:35}.vh b{display:inline-block;direction:ltr;font-size:34px;color:#fff;background:#0b1324e0;border-radius:30px;padding:4px 24px 8px}
    .vh.big{top:1208px}.vh.big b{direction:rtl;font-family:Rubik;font-weight:800;font-size:44px;color:#0b0d12;background:#F6C84C;padding:10px 34px 14px}
    .vspark{position:absolute;width:12px;height:12px;border-radius:6px;background:#ffd45e;box-shadow:0 0 18px 6px #ff9d2ecc}.vglow{position:absolute;left:640px;top:850px;width:520px;height:420px;border-radius:50%;background:radial-gradient(closest-side,#fff3c2cc,#ffb32e55,#0000)}.vpulse{position:absolute;inset:0;box-shadow:inset 0 0 260px 90px #c62839}
    .vct{position:absolute;inset-inline:80px;text-align:center;font-family:Rubik;font-size:64px;font-weight:900;color:#fff}.vrow{position:absolute;inset-inline:80px 80px;display:grid;grid-template-columns:260px 1fr 170px;align-items:center;gap:24px;color:#fff;font-size:42px;font-weight:700}.vbar{height:74px;border-radius:20px;background:#ffffff1f;overflow:hidden}.vbar i{display:block;height:100%;border-radius:20px}.vrow b{font-family:Rubik;font-size:56px;text-align:end}`,
  };
};

module.exports.LAYOUT = LAYOUT;
