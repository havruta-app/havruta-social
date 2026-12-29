import test from "node:test"; import assert from "node:assert"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
import { prompt, patch, wanted, generate, pick, OFFLINE } from "../scripts/generate_scenes.mjs";
const need = createRequire(import.meta.url), json = (f) => JSON.parse(fs.readFileSync(new URL("../" + f, import.meta.url))), style = json("config/visual_style.json");

test("the channel's look wraps every scene", () => {
  const p = prompt(style, "A mechanic in a garage.");
  assert.ok(p.startsWith(style.prefix) && p.endsWith(style.suffix)); assert.match(p, /garage\. Vertical 9:16/); assert.match(p, /no text/);
});
test("both workflows take the scene, the seed and the model", () => {
  for (const [name, p] of Object.entries(style.presets)) {
    const w = patch(json(p.workflow), { ...p, positive: "POS", negative: "NEG", width: 768, height: 1344, seed: 42, prefix: "x" }), by = Object.fromEntries(Object.values(w).map((n) => [n._meta.title, n.inputs]));
    assert.equal(by.checkpoint.ckpt_name, p.checkpoint, name); assert.deepEqual([by.positive.text, by.negative.text, by.sampler.seed, by.sampler.steps, by.size.height], ["POS", "NEG", 42, 4, 1344]);
  }
  assert.throws(() => patch({}, {}), /no node titled/);
});
test("a picture that is there stays, unless it is asked for again", () => {
  const meta = { chapters: [1, 2, 3].map((n) => ({ visual: `scene_${n}`, scene_prompt: "a scene to draw" })).concat({ visual: "clip" }) }, files = ["scene_1.jpg", "old_scene_2.png"];
  const names = (o) => wanted(meta, files, o).map((x) => x.name);
  assert.deepEqual(names(), ["scene_2", "scene_3"]); assert.deepEqual(names({ regen: ["scene_1"] }), ["scene_1", "scene_2", "scene_3"]); assert.equal(names({ force: true }).length, 3);
});
test("whichever model was downloaded is used", () => {
  const f = style.presets.flux.checkpoint, x = style.presets.sdxl.checkpoint;
  assert.equal(pick(style, [x, f]), "flux"); assert.equal(pick(style, [x]), "sdxl"); assert.equal(pick(style, []), undefined);
});
test("with ComfyUI off, three lines in Hebrew say what to do, and nothing is touched", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "in-")); fs.mkdirSync(`${d}/r`); fs.writeFileSync(`${d}/r/meta.json`, JSON.stringify({ chapters: [{ visual: "scene_1", scene_prompt: "a scene to draw" }] }));
  await assert.rejects(generate(d, {}, { ...style, comfy_url: "http://127.0.0.1:9" }), (e) => e.message === OFFLINE("http://127.0.0.1:9") && e.message.split("\n").length === 3 && /run_nvidia_gpu\.bat/.test(e.message));
  assert.deepEqual(fs.readdirSync(`${d}/r`), ["meta.json"]);
});
test("no stage labels, and the words stay low and inside Instagram's safe zones", () => {
  const { LAYOUT } = need("../generators/voice_story/index.cjs"), src = fs.readFileSync(new URL("../generators/voice_story/index.cjs", import.meta.url), "utf8"), zone = json("config/studio.json").safe_zone;
  assert.ok(!/vpill/.test(src) && !/c\.label/.test(src));
  const bottom = LAYOUT.subTop + LAYOUT.subHeight;
  assert.ok(1920 - bottom >= 400 && 1920 - bottom <= 430, `bottom ${1920 - bottom}`); assert.ok(bottom <= zone.bottom && 1080 - LAYOUT.subSide <= zone.right && LAYOUT.subTop >= 1920 * 0.65);
});
