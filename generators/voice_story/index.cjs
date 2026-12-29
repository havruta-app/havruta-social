// Voice Story: Dor tells it, three illustrations (or a chart, or the live app) move under the words.
// Everything is timed by voice/audio.py's timeline.json; nothing here is written per video.
const path = require("path"), { execFileSync } = require("child_process"), fs = require("fs");
const K = require("../shared/kit.cjs"), { ROOT, studio, read } = require("../shared/config.cjs");
const { g, an, scene, head, phone, esc, r2 } = K, V = () => read("config/voice.json");
const sc = (from, to, html, extra = "") => `<div class=sc ${from ? "" : "data-open"} style="--s:${r2(from)} ${to ? r2(to) : 0};${extra}">${html}</div>`;
const KB = ["1.04,1.16,0,-1.5", "1.18,1.05,1.5,0", "1.05,1.17,-1.5,1", "1.16,1.06,0,1.5"];

function chart(c, at) {
  const top = Math.max(...c.items.map((i) => +i[1]), 1), color = { good: "#34d399", bad: "#fb7185", plain: "#94a3b8" };
  return `<div class=vct style="top:520px"><span data-t>${esc(c.title)}</span></div>` + c.items.map((it, k) => `<div class=vrow style="top:${640 + k * 170}px"><div class=vrl data-t>${esc(it[0])}</div><div class=vbar><i style="width:${r2((it[1] / top) * 100)}%;background:${color[it[2] || "plain"]};${g(an("wide", at + 0.25 + k * 0.45, 0.6))}"></i></div><b class=num data-t>${esc(it[1])}${esc(c.unit || "")}</b></div>`).join("");
}

module.exports = (meta, tl, { skin, bed }, files) => {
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
    const img = `<div class=sc style="${i === last && last ? g(an("shake", a + 0.25, 0.5)) : ""}"><img class=vimg src="a/img/${c.visual}.jpg" data-kb="${KB[i % KB.length]}" style="${g(an("kb", a, len))}"></div>`;
    return img;
  };
  const scenes = ch.map((c, i) => {
    const a = tl.chapters[i].start, b = i === last ? 0 : tl.chapters[i].end;
    if (i) sfx.push([Math.max(0, a - 0.12), "whoosh"]);
    const title = i ? "" : head(meta.title, { top: 330, h: 300, max: 108, min: 56, inset: 76, css: "color:#fff;text-shadow:0 6px 30px #000c;" });
    const pill = `<div class=vpill><span data-t>${esc(c.label)}</span></div>`;
    const bar = `<div class=vprog>${ch.map((_, k) => `<i>${k < i ? "<b></b>" : k === i ? `<b style="${g(an("wide", a, Math.max(0.5, tl.chapters[i].end - a)))}"></b>` : ""}</i>`).join("")}</div>`;
    const body = picture(c, i) + (c.visual === "clip" ? "" : `<div class=vshade></div>`) + title + bar + pill;
    return sc(a, b, i ? `<div class=sc style="${g(an("zoomin", a, 0.35))}">${body}</div>` : body);
  }).join("");
  let end = "";
  if (pay) {
    const clip = meta.payoff?.clip || cfg.payoff_clip_by_track[meta.dna.track];
    end = sc(payAt, 0, `<div class=sc style="${g(an("whip", payAt, 0.45))}"><div class=sc style="background:linear-gradient(170deg,#0b1324,#1b365d)"></div>${head(meta.payoff?.title || "נסו את זה [[בחברותא]]", { top: 240, h: 180, max: 92, min: 52, at: payAt + 0.12, fx: "rise", css: "color:#fff;" })}${phone({ clip }, payAt + 0.05, dur + 0.3, skin, { top: 450 })}</div>`);
    sfx.push([payAt - 0.05, "whoosh"], [payAt + 1.2, "chime"]);
  }
  const brandAt = r2(Math.max(0.5, pay ? payAt + 0.6 : own === last ? tl.chapters[last].start + 0.6 : tl.seconds - 3));
  const brand = `<div class=vh style="${g(an("pop", brandAt, 0.35))}"><b data-t>@havrutaapp</b></div>`;
  const subs = tl.subtitles.map((s, i) => {
    const next = tl.subtitles[i + 1]?.start ?? dur, to = r2(Math.min(next, s.end + 0.35, dur - loop));
    return to <= s.start ? "" : `<div class=vsub style="--s:${r2(s.start)} ${to}"><p data-fit="70,44,210">${s.words.map(([w, a, b], k) => `<span data-t data-behind class=vw1 style="${g(an("lit", Math.max(0, a), Math.max(0.12, (s.words[k + 1]?.[1] ?? b) - a)))}">${esc(w)}</span>`).join(" ")}</p></div>`;
  }).join("");
  const mix = { dur, voice: files.voice, sfx, bed, mix: { ...studio.audio, bed_db: cfg.bed_db, sfx_db: cfg.sfx_db } };
  return {
    dur, sfx, cover: 0.6, coverHide: ".vsub,.vprog", files: files.images, body: scenes + end + brand + subs,
    audio: async (out) => { fs.writeFileSync(out + ".json", JSON.stringify(mix)); execFileSync("python3", [path.join(ROOT, "voice/mix.py"), out + ".json", out]); },
    css: `.h mark,.h mark .w{text-shadow:none}.vimg{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover}.vshade{position:absolute;inset:0;background:linear-gradient(#000b 0,#0007 22%,#0000 40%,#0000 55%,#000a 70%,#0006 100%)}
    .vprog{position:absolute;top:224px;inset-inline:60px;display:flex;gap:12px;z-index:25}.vprog i{flex:1;height:10px;border-radius:6px;background:#ffffff4d;overflow:hidden;display:block}.vprog b{display:block;width:100%;height:100%;background:#F6C84C}
    .vpill{position:absolute;top:254px;inset-inline:0;text-align:center;z-index:25}.vpill span{display:inline-block;background:#000a;color:#fff;border-radius:40px;padding:8px 30px 10px;font-size:36px;font-weight:700}
    .vsub{position:absolute;top:1262px;height:270px;inset-inline:150px;display:flex;align-items:center;justify-content:center;z-index:40}.vsub p{width:100%;text-align:center;font-family:Rubik;font-weight:800;line-height:1.32;text-wrap:balance;color:#fff;background:#05070de0;border-radius:32px;padding:14px 18px 18px}.vw1{display:inline-block;border-radius:14px;padding:0 8px;color:#fff}
    .vh{position:absolute;top:1196px;inset-inline:0;text-align:center;z-index:35}.vh b{display:inline-block;direction:ltr;font-size:34px;color:#fff;background:#0b1324e0;border-radius:30px;padding:4px 24px 8px}
    .vct{position:absolute;inset-inline:80px;text-align:center;font-family:Rubik;font-size:64px;font-weight:900;color:#fff}.vrow{position:absolute;inset-inline:80px 80px;display:grid;grid-template-columns:260px 1fr 170px;align-items:center;gap:24px;color:#fff;font-size:42px;font-weight:700}.vbar{height:74px;border-radius:20px;background:#ffffff1f;overflow:hidden}.vbar i{display:block;height:100%;border-radius:20px}.vrow b{font-family:Rubik;font-size:56px;text-align:end}`,
  };
};
