// node scripts/animate_scenes.mjs [--inbox DIR] [--only scene_1] [--force]
// Turns each scene picture into a moving clip, scene_N.mp4, with Wan 2.2 in ComfyUI on this computer.
// A clip that is there and newer than its picture stays.
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
import { patch, queue, picture, installed, call, OFFLINE } from "./generate_scenes.mjs";
const need = createRequire(import.meta.url), ROOT = path.join(import.meta.dirname, ".."), { read } = need("../generators/shared/config.cjs");
const style = read("config/visual_style.json");

export function todo(dir, meta, { only = [], force = false } = {}) {
  const files = fs.readdirSync(dir), age = (f) => fs.statSync(path.join(dir, f)).mtimeMs, seen = new Set(), out = [];
  for (const c of meta.chapters) {
    if (!/^scene_\d$/.test(c.visual) || seen.has(c.visual) || (only.length && !only.includes(c.visual))) continue;
    seen.add(c.visual);
    const img = files.find((f) => new RegExp(`^${c.visual}\\.(png|jpe?g|webp)$`, "i").test(f)), clip = files.find((f) => new RegExp(`^${c.visual}\\.(mp4|mov|webm)$`, "i").test(f));
    if (img && (force || !clip || age(clip) < age(img))) out.push({ name: c.visual, img, motion: c.motion });
  }
  return out;
}

export async function animate(dir, job, s = style) {
  const m = s.motion, form = new FormData(), name = `havruta-${path.basename(dir)}-${job.img}`.replace(/[^\w.-]/g, "_");
  form.set("image", new Blob([fs.readFileSync(path.join(dir, job.img))]), name); form.set("overwrite", "true");
  const up = await (await call(`${s.comfy_url}/upload/image`, { method: "POST", body: form })).json();
  const workflow = patch(read(m.workflow), { ...m, positive: `${m.prefix} ${job.motion || m.default}`, seed: Math.floor(Math.random() * 2 ** 31), prefix: "havruta/" + job.name });
  const by = Object.values(workflow);
  by.find((n) => n._meta.title === "picture").inputs.image = up.subfolder ? `${up.subfolder}/${up.name}` : up.name;
  by.find((n) => n._meta.title === "size").inputs.length = m.frames;
  const frames = await queue(s.comfy_url, workflow, m.timeout_seconds), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "anim-"));
  try {
    for (const [i, f] of frames.entries()) fs.writeFileSync(path.join(tmp, `${String(i).padStart(4, "0")}.png`), await picture(s.comfy_url, f));
    const out = path.join(dir, `${job.name}.mp4`), part = path.join(tmp, "out.mp4");
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(m.fps), "-i", path.join(tmp, "%04d.png"), "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", part]);
    if (r.status) throw new Error("ffmpeg could not join the frames");
    for (const f of fs.readdirSync(dir).filter((f) => new RegExp(`^${job.name}\\.(mp4|mov|webm)$`, "i").test(f))) fs.renameSync(path.join(dir, f), path.join(dir, `old_${Date.now()}_${f}`));  // never thrown away
    fs.copyFileSync(part, out); return out;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

export async function animateAll(inbox, o = {}, s = style) {
  const jobs = [];
  for (const n of fs.existsSync(inbox) ? fs.readdirSync(inbox).sort() : []) {
    const dir = path.join(inbox, n); if (n === "_processed" || !fs.existsSync(path.join(dir, "meta.json"))) continue;
    jobs.push(...todo(dir, JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8").replace(/^\uFEFF/, "")), o).map((x) => ({ ...x, dir, reel: n })));
  }
  if (!jobs.length) return [];
  const have = await installed(s.comfy_url);
  if (!have) throw new Error(OFFLINE(s.comfy_url));
  if (!have.includes(s.motion.checkpoint)) throw new Error(`חסר מודל התנועה (${s.motion.checkpoint}).\nמריצים npm run models.`);
  await fetch(`${s.comfy_url}/free`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ unload_models: true, free_memory: true }) }).catch(() => {});  // the drawing model leaves the card first
  const made = [];
  for (const j of o.first ? jobs.slice(0, 1) : jobs) {
    const t = Date.now(); console.log(`${j.reel}: ${j.name} - יוצר תנועה, זה איטי...`);
    made.push(await animate(j.dir, j, s)); console.log(`${j.reel}: ${j.name} moves (${Math.round((Date.now() - t) / 60000)} דקות)`);
  }
  return made;
}
if (process.argv[1] === import.meta.filename) {
  const a = process.argv.slice(2), after = (n) => a.flatMap((x, i) => (x === n && a[i + 1] ? [a[i + 1]] : []));
  animateAll(path.resolve(after("--inbox")[0] || path.join(ROOT, "inbox")), { only: after("--only"), force: a.includes("--force") }).catch((e) => { console.error(e.message); process.exit(1); });
}
