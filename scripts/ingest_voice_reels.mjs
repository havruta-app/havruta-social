// node scripts/ingest_voice_reels.mjs [--inbox DIR] [--no-publish] [--sheets DIR]
// Dor drops a folder (voice note, pictures, meta.json); this makes the reel, uploads it and gives it a slot. No model that costs money.
// A folder whose name starts with "_test" is filmed and checked, and never queued. A folder with a fault is left, with the reason.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
import { claims, features } from "../algo/lint_copy.mjs";
const need = createRequire(import.meta.url), ROOT = path.join(import.meta.dirname, ".."), args = process.argv.slice(2), val = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const { read, studio, themes, truth, tracks, clips } = need("../generators/shared/config.cjs"), cfg = read("config/voice.json"), EMOJI = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/gu;
const PY = process.platform === "win32" ? "python" : "python3";
const run = (cmd, a) => { const r = spawnSync(cmd === "python3" ? PY : cmd, a, { env: { ...process.env, PYTHONUTF8: "1" }, cwd: ROOT, encoding: "utf8", maxBuffer: 1e8 }); if (r.status) throw new Error((r.stderr + r.stdout).trim().split("\n").slice(-4).join(" | ").slice(0, 600)); return r.stdout.trim(); };

/** What people and other models write a little differently: "track_grades", and "auto_pick_zip_grades" instead of a clip name. */
export function normalize(m) {
  if (m?.dna?.track) m.dna.track = String(m.dna.track).replace(/^track_/, "");
  const words = [[/zip|files/, "clip_course_files"], [/grade|what_if/, "clip_what_if"], [/exam/, "clip_exam_grade"], [/flash|card/, "clip_flashcards"], [/miluim/, "clip_miluim"], [/diff|changed|deadline/, "clip_moodle_diff"], [/timetable/, "clip_timetable"], [/board|room/, "clip_board"]];
  for (const c of m?.chapters || []) if (/^auto_pick/.test(c.clip_id || "")) { const got = words.filter(([re]) => re.test(c.clip_id)).map(([, k]) => k); c.clips = got.length ? got : [cfg.payoff_clip_by_track[m.dna?.track] || "clip_moodle_diff"]; c.clip_id = c.clips[0]; }
  return m;
}
/** meta.json against its form and the lists in config/. Returns what is wrong. */
export function checkMeta(m, files) {
  const Ajv = need("ajv"), S = read("config/schema.json"), ok = new Ajv({ allErrors: true, strict: false }).compile({ $defs: S.$defs, ...S.voice_meta });
  if (!ok(m)) return ok.errors.filter((e) => e.keyword !== "if").map((e) => `meta.json ${e.instancePath || "/"} ${e.message} ${e.params.missingProperty || (e.params.allowedValues || []).join(", ")}`);
  const bad = [], d = m.dna, oneOf = (name, v, list) => v !== undefined && !list.includes(v) && bad.push(`dna.${name} "${v}" is not one of: ${list.join(", ")}`);
  oneOf("track", d.track, Object.keys(tracks.tracks).filter((k) => tracks.tracks[k].enabled)); oneOf("reel_archetype", d.reel_archetype, cfg.reel_archetypes); oneOf("hook_formula", d.hook_formula, cfg.hook_formulas); oneOf("visual_style", d.visual_style, cfg.visual_styles);
  oneOf("product_tie_in", d.product_tie_in, cfg.product_tie_ins); oneOf("cta_trigger", d.cta_trigger, cfg.cta_triggers); oneOf("theme_skin", d.theme_skin, Object.keys(themes.skins)); oneOf("audio_bed", d.audio_bed, ["bed_chill_pulse", "bed_urgent_tick", "bed_clean_groove", "none"]);
  for (const c of [...m.chapters.filter((c) => c.visual === "clip").map((c) => c.clip_id), m.payoff?.clip].filter(Boolean)) if (!clips[c]) bad.push(`no clip ${c}. There are: ${Object.keys(clips).join(", ")}`);
  m.chapters.forEach((c, i) => { if (i && !c.cue_phrase) bad.push(`chapter ${i + 1} needs a cue_phrase`); if (c.visual.startsWith("scene_") && files && !files[c.visual]) bad.push(`${c.visual}.png / jpg / webp is not in the folder`); });
  return bad;
}
/** The caption as it will be posted: what a rule needs and was left out is added. */
export function caption(m, shown) {
  let c = m.caption.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "").trim();
  const moodle = /(?:מהמודל|במודל|למודל)/.test(c + m.chapters.map((x) => x.text || "").join(" ")) || shown.some((f) => truth.allowed_features[f]?.moodle);
  if (moodle && !truth.moodle_line_needs.every((w) => c.includes(w))) c += `\n\n${truth.moodle_line}.`;
  if (!c.includes("בביו")) c += "\n\nההדגמה פתוחה, הקישור בביו.";
  const tags = (m.hashtags || []).map((t) => "#" + t.replace(/^#/, "")).filter((t) => !c.includes(t)), had = (c.match(/#\S+/g) || []).length;
  return tags.slice(0, Math.max(0, truth.max_hashtags - had)).length ? `${c}\n\n${tags.slice(0, truth.max_hashtags - had).join(" ")}` : c;
}
export const bucket = (s) => (s < 30 ? "voice_under_30" : s < 38 ? "voice_30_38" : "voice_over_38");

async function make(dir, name, b, OUT, film_) {
  const list = fs.readdirSync(dir), m = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8").replace(/^\uFEFF/, ""));
  const images = Object.fromEntries([1, 2, 3].map((n) => [`scene_${n}`, list.find((f) => new RegExp(`^scene_${n}\\.(png|jpe?g|webp)$`, "i").test(f))]).filter(([, f]) => f));
  // scene_N.mp4 beside (or instead of) the picture: the scene moves.
  const clips = Object.fromEntries([1, 2, 3].map((n) => [`scene_${n}`, list.find((f) => new RegExp(`^scene_${n}\\.(mp4|mov|webm)$`, "i").test(f))]).filter(([, f]) => f));
  normalize(m);
  // meta.art: drawings of the channel's own (art/<name>/scene_N.svg) that move, in place of pictures.
  const puppets = {};
  const artDir = m.art && path.join(ROOT, "art", path.basename(m.art));
  if (artDir && fs.existsSync(artDir)) for (const f of fs.readdirSync(artDir).filter((f) => f.endsWith(".svg"))) puppets[f.slice(0, -4)] = path.join(artDir, f);
  let bad = checkMeta(m, { ...clips, ...images, ...puppets }); if (bad.length) throw new Error(bad.join("; "));
  const id = `vs-${m.id.replace(/_/g, "-")}`, said = [m.title, m.caption, m.payoff?.title, ...(m.hashtags || []), ...m.chapters.flatMap((c) => [c.label, c.text, c.chart_data && JSON.stringify(c.chart_data)])].filter(Boolean).join("\n").replace(/\[\[|\]\]/g, "");
  const test = name.startsWith("_test"), taken = [...read("queue.json").items, ...read("published.json").items, ...read("voice_ready.json").items];
  if (!test && taken.some((i) => i.id === id)) throw new Error(`there is already a piece called ${id}: give meta.json a new id`);
  bad = claims(said).filter((x) => !(m.claims_ok || []).includes(x)); if (bad.length) throw new Error("not true or not allowed: " + bad.join("; "));
  const work = path.join(OUT, "work", id); fs.mkdirSync(work, { recursive: true });
  const files = { images: {}, puppets, voice: path.join(work, "voice.wav") };
  for (const [k, f] of Object.entries(images)) { run("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, f), "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", "-frames:v", "1", "-q:v", "3", `${work}/${k}.jpg`]); files.images[`a/img/${k}.jpg`] = `${work}/${k}.jpg`; }
  for (const [k, f] of Object.entries(clips)) {
    const still = `${work}/${k}.jpg`;
    if (!files.images[`a/img/${k}.jpg`]) { run("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, f), "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", "-frames:v", "1", "-q:v", "3", still]); files.images[`a/img/${k}.jpg`] = still; }
    // Forwards and back, again and again, for longer than any Voice Story: no jump where it starts over.
    run("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, f), "-filter_complex", "[0:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1", "-an", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", `${work}/${k}-once.mp4`]);
    run("ffmpeg", ["-v", "error", "-y", "-stream_loop", "-1", "-i", `${work}/${k}-once.mp4`, "-t", "75", "-c:v", "libx264", "-crf", "20", "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${work}/${k}.mp4`]);
    files.images[`a/img/${k}.mp4`] = `${work}/${k}.mp4`;
  }
  console.log(`${id}: ${run("python3", ["voice/audio.py", dir, work]).split("\n").join(" | ")}`);
  // meta.claims_ok: exact findings Dor read and accepted for this piece (a line of a story, not a promise about the site).
  const tl = JSON.parse(fs.readFileSync(`${work}/timeline.json`)); bad = claims(tl.transcript).filter((x) => !(m.claims_ok || []).includes(x));
  // A preview never leaves this computer, so it is filmed and the problem is only said; anything bound for the queue stops here.
  if (bad.length && args.includes("--no-publish")) console.log(`${id}: NOT FOR PUBLISHING as it is, said in the recording: ${bad.join("; ")}`);
  else if (bad.length) throw new Error("said in the recording: " + bad.join("; "));
  // What was heard against what was said, and clean voice samples for later training: on the home computer only.
  if (!test && !process.env.GITHUB_ACTIONS) console.log(`${id}: ${run("python3", ["voice/dataset.py", id, work, path.join(dir, "meta.json")])}`);
  const skin = m.dna.theme_skin || "kinetic_contrast", bed = m.dna.audio_bed === "none" ? null : m.dna.audio_bed || "bed_chill_pulse";
  const clean = { ...m, title: m.title.replace(EMOJI, "") };
  const T = need("../generators/voice_story/index.cjs")(clean, tl, { skin, bed }, files);
  const r = await film_.reel(b, id, T, { skin, bed }, OUT); if (r.bad.length) throw new Error("layout: " + r.bad.join("; "));
  await film_.film(id, r.dir, OUT, { crf: cfg.crf, max_mbps: cfg.max_mbps, timeout: 3600000 });
  const mp4 = `${OUT}/${id}.mp4`, s = JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4])), v = s.streams.find((x) => x.codec_type === "video"), a = s.streams.find((x) => x.codec_type === "audio"), raw = fs.readFileSync(mp4);
  if (v?.width !== 1080 || v.height !== 1920 || v.codec_name !== "h264" || v.pix_fmt !== "yuv420p" || a?.codec_name !== "aac" || raw.indexOf("moov") > raw.indexOf("mdat")) throw new Error("the film does not meet Instagram's form");
  const dur = +(+s.format.duration).toFixed(1), shown = features({ p: { a: m.chapters.filter((c) => c.visual === "clip").flatMap((c) => (c.clips || [c.clip_id || m.payoff?.clip || cfg.payoff_clip_by_track[m.dna.track]]).map((clip) => ({ clip }))), b: T.body.match(/a\/clips\/clip_\w+?-(?:dark|light)/g)?.map((x) => ({ clip: x.slice(8).replace(/-(dark|light)$/, "") })) || [] } });
  if (shown.some((f) => f.startsWith("?") || !["live", "dev"].includes(truth.allowed_features[f]?.status) || truth.allowed_features[f].status === "dev" && !said.includes(truth.next_version_line))) throw new Error(`a clip shows something that may not be shown now: ${shown.join(", ")}`);
  console.log(`${id}: filmed, ${dur}s, ${(raw.length / 1e6).toFixed(1)}MB, subtitles ${tl.script ? "from your text" : "as heard"}${tl.heard ? "" : ", times ESTIMATED"}`);
  if (test) return null;
  return { id, type: "reel", media: [`media/${id}.mp4`], cover: `media/${id}.jpg`, caption: caption(m, shown), status: "ready", origin: id, features: shown,
    dna: { generation: m.dna.generation, parent_id: null, source: "voice_story", track: m.dna.track, template: "voice_story", theme_skin: skin, audio_bed: bed || "none", has_live_clip: shown.length > 0, topic: m.topics?.[0] || m.dna.reel_archetype, concept: id, title: clean.title.replace(/\[\[|\]\]/g, ""),
      hook_type: "voice_story", hook_formula: m.dna.hook_formula, reel_archetype: m.dna.reel_archetype, visual_style: m.dna.visual_style, product_tie_in: m.dna.product_tie_in, cta_trigger: m.dna.cta_trigger, duration_sec: dur, duration_bucket: bucket(dur), post_hour: null, is_trial_reel: false, times_estimated: !tl.heard } };
}

async function main() {
  const inbox = path.resolve(val("--inbox", "inbox")), OUT = path.join(ROOT, ".out-voice"); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const names = fs.existsSync(inbox) ? fs.readdirSync(inbox).filter((n) => n !== "_processed" && !n.startsWith(".") && fs.existsSync(path.join(inbox, n, "meta.json"))).sort() : [];
  const report = { done: [], failed: {} }, fresh = [];
  if (names.length) {
    const film_ = need("../generators/shared/film.cjs"), b = await film_.chromium.launch();
    for (const n of names) try { const e = await make(path.join(inbox, n), n, b, OUT, film_); if (e) { fresh.push(e); report.done.push(n); } } catch (e) { report.failed[n] = (e.stderr || e.message).slice(0, 700); console.log(`${n}: REJECTED, ${report.failed[n]}`); }
    await b.close();
  }
  const sheets = val("--sheets", null);
  if (sheets) { fs.mkdirSync(sheets, { recursive: true }); for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith(".mp4"))) { const d = +run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${OUT}/${f}`]); run("ffmpeg", ["-v", "error", "-y", "-i", `${OUT}/${f}`, "-vf", `fps=8/${d},scale=270:-1,tile=8x1`, "-frames:v", "1", `${sheets}/${f.replace(".mp4", ".jpg")}`]); } }
  if (fresh.length && !args.includes("--no-publish")) {
    for (const f of fs.readdirSync(OUT)) if (!fresh.some((e) => f === `${e.id}.mp4` || f === `${e.id}.jpg`)) fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
    const pool = read("voice_ready.json"); pool.items.push(...fresh); fs.writeFileSync(path.join(ROOT, "voice_ready.json"), JSON.stringify(pool, null, 2) + "\n");
    run("python3", ["tools/publish_media.py", OUT]);
    let left = fresh.flatMap((e) => [...e.media, e.cover]); for (let i = 0; i < 40 && left.length; i++) { left = (await Promise.all(left.map(async (f) => [f, await fetch(`${studio.media_base}${f}?v=${Date.now()}`, { method: "HEAD" }).then((r) => r.ok, () => false)]))).filter(([, ok]) => !ok).map(([f]) => f); if (left.length) await new Promise((r) => setTimeout(r, 15000)); }
    if (left.length) throw new Error(`GitHub Pages does not serve ${left.join(", ")}`);
  }
  fs.writeFileSync(path.join(ROOT, ".voice-report.json"), JSON.stringify(report, null, 1));
  console.log(`${report.done.length} ready, ${Object.keys(report.failed).length} rejected, ${names.length - report.done.length - Object.keys(report.failed).length} tests`);
}
if (process.argv[1] === import.meta.filename) await main();
