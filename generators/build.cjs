// node generators/build.cjs BATCH OUT [id,id] [--queue GENERATION]   Renders, checks and (with --queue) adds to queue.json.
const E = require("./engine.cjs"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), os = require("os");
const [, , batch, OUT, only] = process.argv, q = process.argv.indexOf("--queue"), all = require(path.resolve(batch)), pick = only && !only.startsWith("--") ? all.filter((x) => only.split(",").includes(x.id)) : all;
const offset = (d) => { const z = new Intl.DateTimeFormat("en", { timeZone: "Asia/Jerusalem", timeZoneName: "longOffset" }).formatToParts(new Date(d + "Z")).find((x) => x.type === "timeZoneName").value; return z.slice(3); };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (q < 0) {
    const b = await E.chromium.launch(), work = [...pick]; let fail = 0;
    await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => { for (let x; (x = work.shift()); ) { const t0 = Date.now(); try {
      const T = require(`./templates/${x.template}.cjs`)(x.p); const bad = x.type === "reel" ? await E.reel(b, x.id, T, OUT) : await E.stills(b, x.id, T, 1080, x.type === "story" ? 1920 : 1350, OUT);
      console.log(bad.length ? "CLIPPED" : "ok", x.id, T.dur ? T.dur + "s" : "", `${((Date.now() - t0) / 1000) | 0}s`, bad.join(" | ")); fail |= bad.length > 0;
    } catch (e) { fail = 1; console.log("FAILED", x.id, e.message.slice(0, 300)); } } }));
    await b.close(); process.exitCode = fail; return;
  }
  const F = path.join(__dirname, "../queue.json"), queue = JSON.parse(fs.readFileSync(F)), gen = +process.argv[q + 1];
  for (const x of pick) {
    const n = x.p.slides?.length, dur = x.type === "reel" ? +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${OUT}/${x.id}.mp4`]) : null, h = +x.at.slice(11, 13);
    const strip = (s) => s.replace(/\[\[|\]\]|<[^>]+>/g, ""), alt = x.p.slides?.map((s) => strip([s.title, s.sub, ...(s.body || []), ...(s.items || []).map((i) => i.join(": ")), ...(s.rows || []).map((r) => r.join(", ")), s.foot].filter(Boolean).join(". ")).slice(0, 900));
    const item = { id: x.id, type: x.type, publish_at: `${x.at}:00${offset(x.at)}`, media: n ? x.p.slides.map((_, i) => `media/${x.id}-${i + 1}.jpg`) : [`media/${x.id}.${x.type === "reel" ? "mp4" : "jpg"}`], ...(x.type === "reel" ? { cover: `media/${x.id}.jpg` } : {}), ...(alt ? { alt } : {}), caption: x.caption || "", status: "ready", origin: x.id,
      dna: { generation: gen, parent_id: x.parent_id, source: x.source, template: x.template, topic: x.topic, concept: x.concept, hook_type: x.hook_type, cta_trigger: x.cta_trigger, duration_sec: dur && +dur.toFixed(1), duration_bucket: dur ? (dur <= 10.5 ? "ultra_short_7_10s" : dur <= 15.5 ? "short_11_15s" : "mid_16_22s") : null, post_hour: h < 14 ? "morning_11_12" : h < 18 ? "afternoon_16" : "evening_19_20", is_trial_reel: false } };
    const k = queue.items.findIndex((i) => i.id === x.id); if (k >= 0 && queue.items[k].status !== "ready") continue; k >= 0 ? (queue.items[k] = item) : queue.items.push(item);
  }
  queue.items.sort((a, b) => Date.parse(a.publish_at) - Date.parse(b.publish_at)); fs.writeFileSync(F, JSON.stringify(queue, null, 2) + "\n"); console.log("queue:", queue.items.length);
})();
