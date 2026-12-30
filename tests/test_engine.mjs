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
  assert.ok(direct("x", md).scenes.some((s) => s.type === "havruta-3d-device-reveal"));
});
test("what did well is weighted up", () => {
  const tags = (scene) => ({ hook_archetype: scene, scene_archetypes: [scene], palette: "default", cut_interval_sec: 3, tempo: 1.1, duration_sec: 30, cta_type: "share", clip_id: null });
  for (const [slug, scene, hold] of [["a", "good", 80], ["b", "good", 75], ["c", "bad", 20]]) { I.produced(slug, tags(scene)); I.log(slug, { views: "1,000", hold3s: hold, avgWatch: hold / 5, saves: hold / 4, shares: hold / 5 }); }
  const w = I.learn();
  assert.ok(w.scene.good > 1 && w.scene.bad < 1, JSON.stringify(w.scene));
  I.produced("a", tags("good"));
  assert.equal(JSON.parse(fs.readFileSync(path.join(process.env.HAVRUTA_INSIGHTS, "performance.json"))).a.insights.views, 1000);
});

const R = await import("../engine/registry.mjs"), A = await import("../engine/autopilot.mjs"), S = await import("../engine/schedule.mjs");
function fake(stories, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "reels-"));
  for (const [slug, clipNote] of Object.entries(stories)) {
    const d = path.join(root, "stories", slug); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "voice.m4a"), "x");
    fs.writeFileSync(path.join(d, "script.md"), `# ריל: סיפור ${slug}\n\nקליפ סיום: ${clipNote}\n\nמשהו קרה פעם. ואז קרה עוד משהו.\n\nבחברותא זה מסודר. חינם בביו.`);
  }
  const CLIP = { "מה אם": "clip_what_if", "קבצי ZIP": "clip_course_files", "כרטיסיות": "clip_flashcards" };
  files = { "stories/clip-map.json": Object.fromEntries(Object.entries(stories).map(([s, n]) => [s, { feature: n, clip_id: CLIP[n] || "clip_quota" }])), ...files };
  for (const [f, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), JSON.stringify(v)); }
  return root;
}
test("the registry finds folders, skips a twin and follows the publisher", () => {
  const root = fake({ "02": "x", "02-flashlight": "x", "05-hawthorne": "x", "06": "x" }, { "queue.json": { items: [{ id: "vs-05-hawthorne", publish_at: "2027-01-05T19:37:00+02:00", status: "ready" }] } });
  const { reg } = R.sync(root);
  assert.equal(reg.stories["02"].status, "skipped");
  assert.equal(reg.stories["05-hawthorne"].status, "queued");
  R.mark(reg, ["06", "02-flashlight"], "published");
  assert.throws(() => R.mark(reg, ["99"], "queued"));
  R.save(reg, root);
  assert.equal(R.sync(root).reg.stories["06"].status, "published");
  assert.deepEqual(R.sync(root).fresh, []);
});
test("the autopilot takes only waiting stories, and never the same clip or style twice in a row", () => {
  const notes = ["מה אם", "מה אם", "מה אם", "קבצי ZIP", "משהו", "עוד משהו", "כרטיסיות", "מה אם"];
  const root = fake(Object.fromEntries(notes.map((n, i) => [String(10 + i), n])));
  const { reg } = R.sync(root);
  reg.stories["13"].status = "queued";
  const { picks } = A.plan(reg, 7, { root, weights: { style: { "editorial-paper": 1.8 } } });
  assert.equal(picks.length, 7);
  assert.ok(!picks.some((p) => p.slug === "13"));
  for (let i = 1; i < picks.length; i++) for (const k of ["style_id", "clip_id"]) assert.notEqual(picks[i][k], picks[i - 1][k], `${k} at ${i}`);
  const best = picks.filter((p) => !p.explore && p.style_id === "editorial-paper").length;
  assert.ok(best >= 2 && picks.some((p) => p.explore), JSON.stringify(picks.map((p) => [p.style_id, p.explore])));
  assert.equal([...Array(10).keys()].filter(A.explores).length, 3);
});
test("one reel every two days, in the evening, not on Shabbat or a taken day", () => {
  const windows = need("../config/calendar_moments.json").hard_blackout_windows;
  const out = S.slots(8, { now: new Date("2027-01-06T10:00:00Z"), taken: ["2027-01-07"], windows });
  assert.ok(out[0].day > "2027-01-07");
  for (const [i, s] of out.entries()) {
    assert.ok(s.time >= "19:30" && s.time <= "20:30" && s.weekday !== "fri" && s.day !== "2027-01-07" && !S.blocked(s.day, s.time, windows), JSON.stringify(s));
    if (i) assert.ok(Date.parse(s.day) - Date.parse(out[i - 1].day) >= 2 * 86400000);
  }
});
test("a story without a screen in the map fails, and nothing else is shown instead", async () => {
  const C = await import("../engine/clips.mjs");
  const root = fake({ "50": "מה אם" }, { "stories/clip-map.json": {} });
  assert.throws(() => C.withClips("50", direct("50", "# x\n\nמשהו. ובחברותא זה. חינם בביו."), root), /no clip/);
  assert.ok(A.plan(R.sync(root).reg, 1, { root }).problems[0].includes("clip-map"));
});
test("all 100 drawings exist, and a reel never repeats one or moves the same way twice in a row", async () => {
  const M = await import("../engine/visuals/matcher.mjs"), A = await import("../engine/visuals/AnimatedLineArt.mjs");
  assert.equal(M.dictionary.length, 100);
  for (const e of M.dictionary) A.resolve(e);
  const next = M.picker("x", "מבחן מבחן מבחן"), got = Array.from({ length: 12 }, () => next("המבחן מחר"));
  assert.equal(got[0].visual, "exam-sheet");
  assert.equal(new Set(got.map((g) => g.visual)).size, got.length);
  got.forEach((g, i) => i && assert.notEqual(g.motion, got[i - 1].motion));
  assert.equal(M.score("למבורגיני")[0].e.id, "supercar");
});
