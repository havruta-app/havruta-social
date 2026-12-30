// stories/<slug>/ (voice.* + story.json, or script.md) → reel.mp4, cover.png, caption.txt, alt.txt. No AI calls.
// npm run reel:render -- <slug>     npm run reel:batch     --check = layout only, no filming
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync, spawnSync } from "node:child_process";
import { claims } from "../algo/lint_copy.mjs";
import { direct } from "./director.mjs";
import { produced, history, styleWeights } from "../insights/insights.mjs";

const need = createRequire(import.meta.url), ROOT = path.resolve(import.meta.dirname, "..");
const { variant } = need("./variant.cjs");
const film_ = need("../generators/shared/film.cjs"), compose = need("./compose.cjs"), STYLES = need("./styles/index.cjs");
const py = process.platform === "win32" ? "python" : "python3";
const run = (c, a) => execFileSync(c, a, { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "pipe"] });
const VOICE = /^voice\.(m4a|mp3|wav|ogg|aac|opus|mp4)$/i;

export function probe(mp4) {
  const s = JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4]));
  const v = s.streams.find((x) => x.codec_type === "video"), a = s.streams.find((x) => x.codec_type === "audio");
  const log = spawnSync("ffmpeg", ["-hide_banner", "-i", mp4, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr.split("Summary:").pop();
  const lufs = +(/I:\s+(-?[\d.]+) LUFS/.exec(log)?.[1] ?? NaN);
  const bad = [];
  if (v.width !== 1080 || v.height !== 1920) bad.push(`size ${v.width}x${v.height}`);
  if (v.codec_name !== "h264" || v.pix_fmt !== "yuv420p") bad.push(`video ${v.codec_name}/${v.pix_fmt}`);
  if (v.r_frame_rate !== "60/1") bad.push(`fps ${v.r_frame_rate}`);
  if (a?.codec_name !== "aac") bad.push("no aac sound");
  if (!(Math.abs(lufs + 14) <= 1)) bad.push(`loudness ${lufs} LUFS`);
  return { seconds: +(+s.format.duration).toFixed(1), lufs, bad };
}

/** One story → reel.mp4 and its files. fresh: film over an earlier reel. settings: see variant.cjs. */
export async function renderStory(b, slug, { check = false, style: forced, fresh = false, settings = {}, tags = {} } = {}) {
  const dir = path.join(ROOT, "stories", slug), work = path.join(ROOT, ".out", "story-" + slug);
  const voice = fs.readdirSync(dir).find((f) => VOICE.test(f));
  if (!voice) throw new Error("no voice.m4a in the folder");
  // the fetched stories (numbers) are always built by rules, so a newer director builds them again
  const json = path.join(dir, "story.json"), write = () => fs.writeFileSync(json, JSON.stringify(direct(slug, fs.readFileSync(path.join(dir, "script.md"), "utf8")), null, 1));
  if (!fs.existsSync(json) || (/^\d\d$/.test(slug) && JSON.parse(fs.readFileSync(json, "utf8")).director !== 3)) {
    write();
    console.log(`${slug}: story.json built from script.md`);
  }
  const story = variant(JSON.parse(fs.readFileSync(path.join(dir, "story.json"), "utf8")), settings);
  fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
  fs.copyFileSync(path.join(dir, voice), path.join(work, voice));
  fs.writeFileSync(`${work}/meta.json`, JSON.stringify({ tempo: story.tempo || 1, chapters: story.chapters }));
  run(py, [path.join(ROOT, "voice/audio.py"), work, work]);
  const tl = JSON.parse(fs.readFileSync(`${work}/timeline.json`, "utf8"));
  const media = fs.existsSync(path.join(dir, "media")) ? path.join(dir, "media") : null;
  const asked = forced || story.style || "auto", style = asked === "auto" ? STYLES.pick(slug, history(slug), styleWeights()) : asked;
  // another style of a reel that exists is a preview beside it: the filmed (and maybe queued) one stays
  const preview = forced && !fresh && fs.existsSync(path.join(dir, "reel.mp4")) ? `preview-${forced.split("-")[0]}.mp4` : null;
  const T = compose(story, tl, { voice: `${work}/voice.wav`, media }, style);
  if (check) T.noCover = true;
  for (const l of T.log) console.log(`${slug}: ${l}`);
  const made = await film_.reel(b, "reel", T, { skin: "havruta_midnight", bed: null }, work);
  if (made.bad.length) throw new Error(`layout: ${made.bad.join(" ; ")}`);
  if (check) { fs.rmSync(made.dir, { recursive: true, force: true }); console.log(`${slug}: layout ok, ${style}, ${T.dur}s, scenes at ${T.at.join(" ")}`); return { style_id: style }; }
  await film_.film("reel", made.dir, work, { fps: 60, crf: 19, max_mbps: 10, timeout: 3600000 });
  const mp4 = path.join(dir, preview || "reel.mp4");
  fs.copyFileSync(`${work}/reel.mp4`, mp4);
  if (preview) { const q = probe(mp4); console.log(`${slug}: ${q.bad.length ? "CHECK " + q.bad.join(", ") : "OK"} ${style} ${q.seconds}s ${q.lufs} LUFS → ${mp4}`); return { style_id: style }; }
  run("ffmpeg", ["-v", "error", "-y", "-i", `${work}/reel.jpg`, path.join(dir, "cover.png")]);
  const caption = `${story.caption}\n\n${(story.tags || []).slice(0, 5).join(" ")}\n`;
  const warnings = claims(`${caption} ${tl.subtitles.flatMap((s) => s.words.map((w) => w[0])).join(" ")}`).map((c) => `check before publishing: ${c}`);
  for (const s of story.scenes.filter((s) => s.any_clip)) warnings.push(`the app clip (${s.clip}) does not show what the script names ("${s.clip_note || "-"}"): there is no recording of it`);
  for (const w of warnings) console.log(`${slug}: ${w}`);
  fs.writeFileSync(path.join(dir, "caption.txt"), caption); fs.writeFileSync(path.join(dir, "alt.txt"), story.alt + "\n");
  const p = probe(mp4);
  const gaps = T.at.map((a, i) => (T.at[i + 1] ?? T.dur) - a);
  produced(slug, { ...tags, style_id: style, hook_archetype: story.hook_archetype || story.scenes[0].type, scene_archetypes: story.scenes.map((s) => s.type), palette: story.palette || "default",
    cut_interval_sec: +(gaps.reduce((x, y) => x + y, 0) / gaps.length).toFixed(2), tempo: story.tempo || 1, duration_sec: p.seconds, cta_type: story.cta_type || "share_to_course", clip_id: story.scenes.find((s) => s.clip)?.clip || null });
  console.log(`${slug}: ${p.bad.length ? "CHECK " + p.bad.join(", ") : "OK"} ${style} ${p.seconds}s ${p.lufs} LUFS → ${mp4}`);
  if (p.bad.length) { process.exitCode = 1; warnings.push(`file check: ${p.bad.join(", ")}`); }
  return { style_id: style, hook_archetype: story.hook_archetype || story.scenes[0].type, clip_id: story.scenes.find((s) => s.clip)?.clip || null, warnings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(import.meta.dirname, "render.mjs")) {
  const args = process.argv.slice(2), check = args.includes("--check"), forced = args.find((a) => a.startsWith("--style="))?.slice(8);
  const all = fs.readdirSync(path.join(ROOT, "stories"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const slugs = args.includes("--batch") ? all.filter((s) => check || !fs.existsSync(path.join(ROOT, "stories", s, "reel.mp4"))) : args.filter((a) => !a.startsWith("--"));
  if (!slugs.length) console.log(args.includes("--batch") ? "nothing left to render" : `name a story: ${all.join(", ")}`);
  else {
    const b = await film_.chromium.launch();
    for (const s of slugs) { try { await renderStory(b, s, { check, style: forced }); } catch (e) { console.log(`${s}: FAILED ${e.message}`); process.exitCode = 1; } }
    await b.close();
  }
}
