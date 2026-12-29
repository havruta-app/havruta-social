import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
import { checkMeta, caption, bucket } from "../scripts/ingest_voice_reels.mjs";
const good = () => JSON.parse(fs.readFileSync(new URL("./voice_meta.json", import.meta.url))), files = { scene_1: "a", scene_2: "b", scene_3: "c" };
test("a right meta.json passes", () => assert.deepEqual(checkMeta(good(), files), []));
test("what is missing or unknown is named", () => {
  const no = (f, re) => { const m = good(); f(m); assert.match(checkMeta(m, files).join(" | "), re); };
  no((m) => delete m.title, /title/); no((m) => (m.dna.track = "cooking"), /track/); no((m) => (m.dna.hook_formula = "statistic"), /hook_formula/); no((m) => delete m.chapters[1].cue_phrase, /cue_phrase/);
  no((m) => (m.chapters[0].visual = "clip", m.chapters[0].clip_id = "clip_none"), /no clip/); no((m) => (m.chapters[2].visual = "chart", delete m.chapters[2].chart_data), /chart_data/); no((m) => (m.hashtags = ["a1", "b1", "c1", "d1", "e1", "f1"]), /hashtags/);
  assert.match(checkMeta(good(), { scene_1: "a" }).join(), /scene_2/);
});
test("the caption gets what the rules need, and never more than 5 hashtags", () => {
  const m = good(); m.caption = "מה קורה במודל? #א1 #ב1"; m.hashtags = ["ג1", "ד1", "ה1", "ו1", "ז1"]; const c = caption(m, []);
  assert.match(c, /בביו/); assert.match(c, /בטכניון ובאוניברסיטת חיפה/); assert.equal((c.match(/#\S+/g) || []).length, 5);
});
test("length buckets", () => assert.deepEqual([25, 35, 44].map(bucket), ["voice_under_30", "voice_30_38", "voice_over_38"]));
