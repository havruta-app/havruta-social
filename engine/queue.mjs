// Filmed stories → the publishing queue. node engine/queue.mjs <slug> ... [--dry]
// Puts them in voice_ready.json, uploads the files to gh-pages, gives each a reel slot (voice/schedule.py).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { claims, features } from "../algo/lint_copy.mjs";
import { bucket } from "../scripts/ingest_voice_reels.mjs";
const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const py = process.platform === "win32" ? "python" : "python3";
const run = (c, a) => execFileSync(c, a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1e8 });
const args = process.argv.slice(2), dry = args.includes("--dry"), slugs = args.filter((a) => !a.startsWith("--"));
const OUT = path.join(ROOT, ".out-queue"); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
const truth = read("config/product_truth.json");
const taken = [...read("queue.json").items, ...read("published.json").items, ...read("voice_ready.json").items];
const fresh = [];
for (const slug of slugs) {
  const dir = path.join(ROOT, "stories", slug), story = read(`stories/${slug}/story.json`), id = story.id || `vs-${slug}`;
  if (taken.some((i) => i.id === id)) { console.log(`${slug}: already in the queue`); continue; }
  const tl = read(`.out/story-${slug}/timeline.json`), caption = fs.readFileSync(path.join(dir, "caption.txt"), "utf8").trim();
  const bad = claims(`${caption} ${tl.transcript}`).filter((x) => !(story.claims_ok || []).includes(x));
  if (bad.length) { console.log(`${slug}: NOT QUEUED, ${bad.join("; ")}`); process.exitCode = 1; continue; }
  const shown = features({ p: { a: story.scenes.filter((s) => s.clip).map((s) => ({ clip: s.clip })) } });
  const off = shown.filter((f) => f.startsWith("?") || truth.allowed_features[f]?.status !== "live");
  if (off.length) { console.log(`${slug}: NOT QUEUED, a clip shows what is not live: ${off.join(", ")}`); process.exitCode = 1; continue; }
  fs.copyFileSync(path.join(dir, "reel.mp4"), `${OUT}/${id}.mp4`);
  fs.copyFileSync(path.join(ROOT, `.out/story-${slug}/reel.jpg`), `${OUT}/${id}.jpg`);
  const dur = +(+run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${OUT}/${id}.mp4`])).toFixed(1);
  const d = story.dna || {};
  fresh.push({ id, type: "reel", media: [`media/${id}.mp4`], cover: `media/${id}.jpg`, caption, status: "ready", origin: id, features: shown,
    dna: { generation: 1, parent_id: null, source: "voice_story", track: d.track || "moodle_chaos", template: "voice_story", theme_skin: "havruta_midnight", style_id: read("insights/performance.json")[slug]?.tags?.style_id || "havruta-3d-navy", audio_bed: "none", has_live_clip: shown.length > 0,
      topic: d.topic || slug, concept: id, title: story.title, hook_type: "voice_story", hook_formula: d.hook_formula || "absurd_problem", reel_archetype: d.reel_archetype || "student_survival", visual_style: "diagram_story", product_tie_in: d.product_tie_in || "mid_reveal", cta_trigger: d.cta_trigger || "share_friend",
      duration_sec: dur, duration_bucket: bucket(dur), post_hour: null, is_trial_reel: false } });
}
if (!fresh.length || dry) console.log(dry ? `would queue ${fresh.map((f) => f.id).join(", ")}` : "nothing to queue");
else {
  const pool = read("voice_ready.json"); pool.items.push(...fresh); fs.writeFileSync(path.join(ROOT, "voice_ready.json"), JSON.stringify(pool, null, 2) + "\n");
  run(py, ["tools/publish_media.py", OUT]);
  const studio = read("config/studio.json");
  let left = fresh.flatMap((e) => [...e.media, e.cover]);
  for (let i = 0; i < 40 && left.length; i++) {
    left = (await Promise.all(left.map(async (f) => [f, await fetch(`${studio.media_base}${f}?v=${Date.now()}`, { method: "HEAD" }).then((r) => r.ok, () => false)]))).filter(([, ok]) => !ok).map(([f]) => f);
    if (left.length) await new Promise((r) => setTimeout(r, 15000));
  }
  if (left.length) throw new Error(`GitHub Pages does not serve ${left.join(", ")}`);
  process.stdout.write(run(py, ["voice/schedule.py"]));
}
