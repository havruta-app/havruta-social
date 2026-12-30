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
  const c = node("checkpoint"); c["unet_name" in c ? "unet_name" : "ckpt_name"] = v.checkpoint; node("positive").text = v.positive; node("negative").text = v.negative;
  Object.assign(node("size"), { width: v.width, height: v.height }); Object.assign(node("sampler"), { seed: v.seed, steps: v.steps, cfg: v.cfg, sampler_name: v.sampler, scheduler: v.scheduler }); node("save").filename_prefix = v.prefix;
  return w;
}
/** Which scenes of a folder must be drawn: [{name, scene_prompt}]. */
export function wanted(meta, files, { regen = [], force = false } = {}) {
  const seen = new Set();
  if (meta.art && !force && !regen.length) return [];  // drawn and moving: nothing to draw
  return meta.chapters.filter((c) => /^scene_\d$/.test(c.visual) && c.scene_prompt && !seen.has(c.visual) && seen.add(c.visual))
    .filter((c) => force || regen.includes(c.visual) || !files.some((f) => IMAGE(c.visual).test(f))).map((c) => ({ name: c.visual, scene_prompt: c.scene_prompt }));
}
/** Every model file ComfyUI sees, whichever loader it belongs to. null when ComfyUI is off. */
export async function installed(url) {
  const one = (n, k) => call(`${url}/object_info/${n}`).then(async (r) => (await r.json())[n].input.required[k][0], () => null);
  const [a, b] = await Promise.all([one("CheckpointLoaderSimple", "ckpt_name"), one("UNETLoader", "unet_name")]);
  return a || b ? [...(a || []), ...(b || [])] : null;
}
/** Sends a workflow and waits; returns the pictures it saved. */
export async function queue(url, workflow, seconds) {
  const { prompt_id } = await (await call(`${url}/prompt`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: workflow }) })).json();
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise((r) => setTimeout(r, 1500))) {
    const h = (await (await call(`${url}/history/${prompt_id}`)).json())[prompt_id];
    if (!h) continue;
    const imgs = Object.values(h.outputs || {}).flatMap((o) => o.images || []);
    if (imgs.length) return imgs;
    if (h.status?.status_str === "error") throw new Error(`ComfyUI failed: ${(h.status.messages || []).find(([k]) => k === "execution_error")?.[1]?.exception_message?.trim().slice(0, 400) || "see its window"}`);
  }
  throw new Error(`ComfyUI did not finish within ${seconds} seconds`);
}
export const picture = async (url, i) => Buffer.from(await (await call(`${url}/view?${new URLSearchParams({ filename: i.filename, subfolder: i.subfolder, type: i.type })}`)).arrayBuffer());
export const OFFLINE = (url) => [`ComfyUI לא עונה בכתובת ${url}.`, "מפעילים אותו עם run_nvidia_gpu.bat ומחכים לשורה \"To see the GUI go to\".", "או פשוט לוחצים פעמיים על TEST-ONE.bat, שמפעיל אותו לבד."].join("\n");

export async function call(url, opt) { const r = await fetch(url, { signal: AbortSignal.timeout(30000), ...opt }); if (!r.ok) throw new Error(`ComfyUI: ${r.status} ${(await r.text()).slice(0, 400)}`); return r; }
export async function draw(scene, out, s = style) {
  const p = s.presets[s.preset], seed = Math.floor(Math.random() * 2 ** 31);
  const workflow = patch(read(p.workflow), { ...p, positive: prompt(s, scene.scene_prompt), negative: s.negative, width: s.width, height: s.height, seed, prefix: "havruta/" + scene.name });
  const [img] = await queue(s.comfy_url, workflow, s.timeout_seconds), raw = `${out}.raw.png`;
  fs.writeFileSync(raw, await picture(s.comfy_url, img));
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-vf", `scale=${s.out_width}:${s.out_height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${s.out_width}:${s.out_height}`, "-frames:v", "1", out]); fs.rmSync(raw);
  if (r.status) throw new Error("ffmpeg could not resize the picture");
  return seed;
}

export async function generate(inbox, o = {}, s = style) {
  const jobs = [];
  for (const n of fs.existsSync(inbox) ? fs.readdirSync(inbox).sort() : []) {
    const dir = path.join(inbox, n); if (n === "_processed" || !fs.existsSync(path.join(dir, "meta.json"))) continue;
    const files = fs.readdirSync(dir), meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8").replace(/^\uFEFF/, ""));
    jobs.push(...wanted(meta, files, o).map((x) => ({ ...x, dir, reel: n })));
  }
  if (!jobs.length) return console.log("כל הסצנות כבר קיימות.");
  const have = await installed(s.comfy_url);
  if (!have) throw new Error(OFFLINE(s.comfy_url));
  const preset = pick(s, have);
  if (!preset) throw new Error(`חסר מודל ציור (${s.presets[s.preset].checkpoint}).\nלוחצים פעמיים על TEST-ONE.bat, שמוריד אותו, או מריצים npm run models.`);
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
