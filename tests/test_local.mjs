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
    assert.equal(by.checkpoint.ckpt_name || by.checkpoint.unet_name, p.checkpoint, name); assert.deepEqual([by.positive.text, by.negative.text, by.sampler.seed, by.sampler.steps, by.size.height], ["POS", "NEG", 42, p.steps, 1344]);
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

// A stand-in for ComfyUI: it keeps what it was sent and answers with real little frames.
import http from "node:http"; import { spawnSync } from "node:child_process";
import { animateAll, todo } from "../scripts/animate_scenes.mjs";
import { download, missing } from "../scripts/get_models.mjs";
async function server(handle) { const s = http.createServer((q, r) => { const body = []; q.on("data", (c) => body.push(c)); q.on("end", () => handle(q, r, Buffer.concat(body))); }); await new Promise((ok) => s.listen(0, "127.0.0.1", ok)); return { url: `http://127.0.0.1:${s.address().port}`, close: () => { s.closeAllConnections(); s.close(); } }; }

test("a picture is sent to ComfyUI and comes back as a moving clip", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "an-")), dir = `${d}/r`; fs.mkdirSync(dir);
  spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=s=108x192", "-frames:v", "1", `${dir}/scene_1.png`]);
  const meta = { chapters: [{ visual: "scene_1", motion: "MOVE" }, { visual: "clip" }] }; fs.writeFileSync(`${dir}/meta.json`, JSON.stringify(meta));
  let sent; const c = await server((q, r, body) => {
    const json = (v) => r.end(JSON.stringify(v)), p = q.url.split("?")[0];
    if (p === "/object_info/UNETLoader") return json({ UNETLoader: { input: { required: { unet_name: [[style.motion.checkpoint]] } } } });
    if (p === "/upload/image") return json({ name: "up.png", subfolder: "" });
    if (p === "/prompt") { sent = JSON.parse(body).prompt; return json({ prompt_id: "1" }); }
    if (p === "/history/1") return json({ 1: { outputs: { 10: { images: [0, 1, 2, 3].map((n) => ({ filename: `${n}.png`, subfolder: "", type: "output" })) } } } });
    if (p === "/view") return r.end(fs.readFileSync(`${dir}/scene_1.png`));
    r.statusCode = p === "/free" ? 200 : 404; r.end("{}");
  });
  try {
    await animateAll(d, {}, { ...style, comfy_url: c.url });
    const by = Object.fromEntries(Object.values(sent).map((n) => [n._meta.title, n.inputs]));
    assert.equal(by.picture.image, "up.png"); assert.equal(by.size.length, style.motion.frames); assert.match(by.positive.text, /MOVE/); assert.equal(by.checkpoint.unet_name, style.motion.checkpoint);
    assert.ok(fs.statSync(`${dir}/scene_1.mp4`).size > 0); assert.equal(todo(dir, meta).length, 0, "a clip that is there stays"); assert.equal(todo(dir, meta, { force: true }).length, 1);
  } finally { c.close(); }
});
test("a model download goes on from where it broke", async () => {
  const all = Buffer.from("0123456789".repeat(100)); let calls = 0;
  const s = await server((q, r) => { const from = +(q.headers.range?.match(/\d+/)?.[0] || 0); if (from) r.statusCode = 206; if (!calls++) { r.writeHead(200, { "content-length": all.length }); r.write(all.subarray(0, 300), () => r.destroy()); return; } r.end(all.subarray(from)); });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dl-")), cfg = { files: [{ folder: "vae", name: "x", bytes: all.length, url: s.url }] };
  try {
    assert.equal(missing(cfg, d).length, 1); await download(cfg.files[0], `${d}/models/vae/x`, { quiet: 500 });
    assert.deepEqual(fs.readFileSync(`${d}/models/vae/x`), all); assert.equal(missing(cfg, d).length, 0); assert.ok(calls >= 2);
  } finally { s.close(); }
});
