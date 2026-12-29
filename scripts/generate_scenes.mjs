// node scripts/generate_scenes.mjs [--inbox DIR] [--regen scene_2] [--force]
// Draws the pictures a Voice Story lacks, with ComfyUI on this computer. A picture that is already there stays.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
const need = createRequire(import.meta.url), ROOT = path.join(import.meta.dirname, ".."), { read } = need("../generators/shared/config.cjs");
const style = read("config/visual_style.json"), IMAGE = (n) => new RegExp(`^${n}\\.(png|jpe?g|webp)$`, "i");

/** The chosen preset, or the other one when only its model was downloaded. */
export const pick = (s, have) => (have.includes(s.presets[s.preset].checkpoint) ? s.preset : Object.keys(s.presets).find((k) => have.includes(s.presets[k].checkpoint)));
export const prompt = (s, scene) => `${s.prefix} ${String(scene).trim().replace(/[.\s]+$/, "")}. ${s.suffix}`;
/** The workflow with this scene in it. Nodes are found by their titles, so a workflow saved from ComfyUI works too. */
export function patch(workflow, v) {
  const w = JSON.parse(JSON.stringify(workflow)), node = (t) => { const n = Object.values(w).find((x) => x._meta?.title === t); if (!n) throw new Error(`the workflow has no node titled "${t}"`); return n.inputs; };
  node("checkpoint").ckpt_name = v.checkpoint; node("positive").text = v.positive; node("negative").text = v.negative;
  Object.assign(node("size"), { width: v.width, height: v.height }); Object.assign(node("sampler"), { seed: v.seed, steps: v.steps, cfg: v.cfg, sampler_name: v.sampler, scheduler: v.scheduler }); node("save").filename_prefix = v.prefix;
  return w;
}
/** Which scenes of a folder must be drawn: [{name, scene_prompt}]. */
export function wanted(meta, files, { regen = [], force = false } = {}) {
  const seen = new Set();
  return meta.chapters.filter((c) => /^scene_\d$/.test(c.visual) && c.scene_prompt && !seen.has(c.visual) && seen.add(c.visual))
    .filter((c) => force || regen.includes(c.visual) || !files.some((f) => IMAGE(c.visual).test(f))).map((c) => ({ name: c.visual, scene_prompt: c.scene_prompt }));
}
export const OFFLINE = (url) => [`ComfyUI לא עונה בכתובת ${url}.`, "מפעילים אותו עם run_nvidia_gpu.bat ומחכים לשורה \"To see the GUI go to\".", "את קובץ המודל שמים בתיקייה ComfyUI\\models\\checkpoints."].join("\n");

async function call(url, opt) { const r = await fetch(url, { signal: AbortSignal.timeout(30000), ...opt }); if (!r.ok) throw new Error(`ComfyUI: ${r.status} ${(await r.text()).slice(0, 400)}`); return r; }
export async function draw(scene, out, s = style) {
  const p = s.presets[s.preset], seed = Math.floor(Math.random() * 2 ** 31);
  const workflow = patch(read(p.workflow), { ...p, positive: prompt(s, scene.scene_prompt), negative: s.negative, width: s.width, height: s.height, seed, prefix: "havruta/" + scene.name });
  const { prompt_id } = await (await call(`${s.comfy_url}/prompt`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: workflow }) })).json();
  for (const end = Date.now() + s.timeout_seconds * 1000; Date.now() < end; await new Promise((r) => setTimeout(r, 1500))) {
    const h = (await (await call(`${s.comfy_url}/history/${prompt_id}`)).json())[prompt_id];
    if (!h) continue;
    const img = Object.values(h.outputs || {}).flatMap((o) => o.images || [])[0];
    if (!img) { if (h.status?.status_str === "error") throw new Error(`ComfyUI: the drawing failed: ${(h.status.messages || []).find(([k]) => k === "execution_error")?.[1]?.exception_message?.trim().slice(0, 400) || "see its window"}\nאם זה קובץ המודל, בודקים שההורדה הסתיימה (6,938,040,682 בתים) ומפעילים מחדש את ComfyUI.`); continue; }
    const raw = `${out}.raw.png`; fs.writeFileSync(raw, Buffer.from(await (await call(`${s.comfy_url}/view?${new URLSearchParams({ filename: img.filename, subfolder: img.subfolder, type: img.type })}`)).arrayBuffer()));
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-vf", `scale=${s.out_width}:${s.out_height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${s.out_width}:${s.out_height}`, "-frames:v", "1", out]); fs.rmSync(raw);
    if (r.status) throw new Error("ffmpeg could not resize the picture");
    return seed;
  }
  throw new Error(`ComfyUI did not finish within ${s.timeout_seconds} seconds`);
}

export async function generate(inbox, o = {}, s = style) {
  const jobs = [];
  for (const n of fs.existsSync(inbox) ? fs.readdirSync(inbox).sort() : []) {
    const dir = path.join(inbox, n); if (n === "_processed" || !fs.existsSync(path.join(dir, "meta.json"))) continue;
    const files = fs.readdirSync(dir), meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8").replace(/^\uFEFF/, ""));
    jobs.push(...wanted(meta, files, o).map((x) => ({ ...x, dir, reel: n })));
  }
  if (!jobs.length) return console.log("כל הסצנות כבר קיימות.");
  const info = await call(`${s.comfy_url}/object_info/CheckpointLoaderSimple`).then((r) => r.json(), () => null);
  if (!info) throw new Error(OFFLINE(s.comfy_url));
  const have = info.CheckpointLoaderSimple.input.required.ckpt_name[0], want = s.presets[s.preset].checkpoint, preset = pick(s, have);
  if (!preset) throw new Error(`חסר המודל ${want}.\nמורידים אותו לתיקייה ComfyUI\\models\\checkpoints ומפעילים את ComfyUI מחדש.\nאו את המודל הקטן יותר, sdxl_lightning_4step.safetensors.`);
  for (const j of jobs) {
    const tmp = path.join(j.dir, `new_${j.name}.png`), seed = await draw(j, tmp, { ...s, preset });
    for (const f of fs.readdirSync(j.dir).filter((f) => IMAGE(j.name).test(f))) fs.renameSync(path.join(j.dir, f), path.join(j.dir, `old_${f}`));  // never thrown away
    fs.renameSync(tmp, path.join(j.dir, `${j.name}.png`)); console.log(`${j.reel}: ${j.name} drawn (seed ${seed})`);
  }
}
if (process.argv[1] === import.meta.filename) {
  const a = process.argv.slice(2), after = (n) => a.flatMap((x, i) => (x === n && a[i + 1] ? [a[i + 1]] : []));
  generate(path.resolve(after("--inbox")[0] || path.join(ROOT, "inbox")), { regen: after("--regen"), force: a.includes("--force") }).catch((e) => { console.error(e.message); process.exit(1); });
}
