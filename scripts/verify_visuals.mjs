// npm run visuals:verify: all 100 drawings resolve, and real scripts get varied ones with no repeat.
import fs from "node:fs";
import path from "node:path";
import { dictionary, PRESETS } from "../engine/visuals/matcher.mjs";
import { resolve, lineArt } from "../engine/visuals/AnimatedLineArt.mjs";
import { storyOf } from "../engine/registry.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), bad = [];
for (const e of dictionary) {
  try { resolve(e); lineArt({ visual: e.id }, 0, 3); } catch (err) { bad.push(`${e.id}: ${err.message}`); }
  if (!PRESETS.includes(e.motionPreset) || !e.keywords_he?.length || !e.keywords_en?.length) bad.push(`${e.id}: preset or keywords missing`);
}
if (dictionary.length !== 100 || new Set(dictionary.map((e) => e.id)).size !== 100) bad.push(`${dictionary.length} entries, ids must be 100 distinct`);
console.log(`${dictionary.length - bad.length}/${dictionary.length} drawings resolve`);

const asked = process.argv.slice(2), all = fs.readdirSync(path.join(ROOT, "stories")).filter((s) => fs.existsSync(path.join(ROOT, "stories", s, "script.md")));
const seen = new Set();
let beats = 0, fallbacks = 0;
for (const slug of all) {
  const v = storyOf(slug).scenes.filter((s) => s.visual);
  v.forEach((s, i) => {
    seen.add(s.visual); beats++; fallbacks += s.fallback ? 1 : 0;
    if (v.findIndex((x) => x.visual === s.visual) !== i) bad.push(`${slug}: ${s.visual} twice`);
    if (i && v[i - 1].motion === s.motion) bad.push(`${slug}: ${s.motion} twice in a row`);
  });
  if (asked.includes(slug)) console.log(`${slug}: ${v.map((s) => `${s.visual}${s.fallback ? "*" : ""} (${s.motion})`).join(" → ")}`);
}
console.log(`${all.length} scripts: ${beats} beats, ${seen.size} different drawings, ${fallbacks} by theme (*) because no word named one`);
if (bad.length) { console.log(bad.join("\n")); process.exitCode = 1; }
