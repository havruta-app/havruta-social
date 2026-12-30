// npm run clips:verify: every story has its screen in stories/clip-map.json, and every screen is a real video.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { clipMap, withClips } from "../engine/clips.mjs";
import { storyOf } from "../engine/registry.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), bad = [];
const index = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/clips/index.json"), "utf8")), map = clipMap();
const stories = fs.readdirSync(path.join(ROOT, "stories"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
for (const slug of stories) {
  if (!map[slug]) { bad.push(`${slug}: not in stories/clip-map.json`); continue; }
  try { const s = storyOf(slug); if (s) withClips(slug, s); } catch (e) { bad.push(`${slug}: ${e.message}`); }
}
for (const [slug, e] of Object.entries(map)) if (!e.feature) bad.push(`${slug}: no feature name`);
const used = new Set(Object.values(map).flatMap((e) => [e.clip_id, ...(e.also || [])]));
for (const id of new Set([...used, ...Object.keys(index)])) {
  const c = index[id];
  if (!c) { bad.push(`${id}: not in assets/clips/index.json`); continue; }
  const file = path.join(ROOT, `assets/clips/${id}-${c.tone || "dark"}.mp4`);
  try {
    const v = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", file], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    const s = v.streams.find((x) => x.codec_type === "video"), dur = +v.format.duration;
    if (!s?.width || !(dur >= 1) || Math.abs(dur - c.dur) > 0.3) bad.push(`${id}: ${s ? `${s.width}x${s.height}` : "no video"}, ${dur}s (index says ${c.dur}s)`);
  } catch { bad.push(`${id}: ${path.basename(file)} is missing or broken`); }
}
console.log(bad.length ? bad.join("\n") : `ok: ${stories.length} stories mapped, ${Object.keys(index).length} clips, ${used.size} in use`);
if (bad.length) process.exitCode = 1;
