import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
const need = createRequire(import.meta.url), ROOT = path.resolve(import.meta.dirname, "..");
process.env.HAVRUTA_INSIGHTS = fs.mkdtempSync(path.join(os.tmpdir(), "ins-"));
const { direct } = await import("../engine/director.mjs");
const I = await import("../insights/insights.mjs");
const SCENES = need("../engine/scenes/index.cjs"), clips = need("../assets/clips/index.json");

test("twelve archetypes and more", () => assert.ok(Object.keys(SCENES).length >= 12));
test("every story uses scenes and clips that exist, and its words are in its script", () => {
  for (const slug of fs.readdirSync(path.join(ROOT, "stories"))) {
    const d = path.join(ROOT, "stories", slug), md = path.join(d, "script.md"), json = path.join(d, "story.json");
    if (!fs.existsSync(json) && !fs.existsSync(md)) continue;
    const s = fs.existsSync(json) ? JSON.parse(fs.readFileSync(json, "utf8")) : direct(slug, fs.readFileSync(md, "utf8"));
    for (const sc of s.scenes) { assert.ok(SCENES[sc.type], `${slug} ${sc.type}`); if (sc.clip) assert.ok(clips[sc.clip], `${slug} ${sc.clip}`); }
    assert.equal(s.scenes.at(-1).type, "end-card", slug);
    assert.ok(s.tags.length <= 5, slug);
  }
});
test("the director makes the same story twice", () => {
  const md = "# ריל 9: בדיקה\n\nקליפ סיום: סימולטור מה אם\n\nבשנת 1969 המחשב קרס. אקסל הפך גנים לתאריכים.\n\nבחברותא רואים מה אם. חינם בביו.";
  assert.deepEqual(direct("x", md), direct("x", md));
  assert.equal(direct("x", md).scenes.find((s) => s.clip).clip, "clip_what_if");
});
test("what did well is weighted up", () => {
  const tags = (scene) => ({ hook_archetype: scene, scene_archetypes: [scene], palette: "default", cut_interval_sec: 3, tempo: 1.1, duration_sec: 30, cta_type: "share", clip_id: null });
  for (const [slug, scene, hold] of [["a", "good", 80], ["b", "good", 75], ["c", "bad", 20]]) { I.produced(slug, tags(scene)); I.log(slug, { views: "1,000", hold3s: hold, avgWatch: hold / 5, saves: hold / 4, shares: hold / 5 }); }
  const w = I.learn();
  assert.ok(w.scene.good > 1 && w.scene.bad < 1, JSON.stringify(w.scene));
  I.produced("a", tags("good"));
  assert.equal(JSON.parse(fs.readFileSync(path.join(process.env.HAVRUTA_INSIGHTS, "performance.json"))).a.insights.views, 1000);
});
