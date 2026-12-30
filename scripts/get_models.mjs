// npm run models : downloads the drawing and moving models into ComfyUI. Picks up where it stopped.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const need = createRequire(import.meta.url), { read } = need("../generators/shared/config.cjs");
export const comfyDir = (c = read("config/models.json")) => path.resolve(process.env.COMFY_DIR || c.comfy_dir);
const size = (f) => (fs.existsSync(f) ? fs.statSync(f).size : 0), GB = (b) => (b / 1e9).toFixed(1);
export const missing = (c, dir) => c.files.filter((f) => size(path.join(dir, "models", f.folder, f.name)) !== f.bytes);

/** One file, resumed from what is already there; a connection that goes quiet for a minute is dropped and reopened. */
export async function download(file, to, { quiet = 60000, tries = 100, log = () => {} } = {}) {
  const part = to + ".part"; fs.mkdirSync(path.dirname(to), { recursive: true });
  if (size(to) && size(to) < file.bytes && !size(part)) fs.renameSync(to, part);  // half a file under the real name
  for (let n = 0; n < tries && size(part) < file.bytes; n++) {
    const stop = new AbortController(); let timer;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), quiet); };
    try {
      alive();
      const have = size(part), r = await fetch(file.url, { signal: stop.signal, headers: have ? { range: `bytes=${have}-` } : {} });
      if (!r.ok) throw new Error(`${r.status}`);
      const fd = fs.openSync(part, have && r.status === 206 ? "a" : "w"); let got = r.status === 206 ? have : 0, shown = 0;
      try { for await (const chunk of r.body) { alive(); fs.writeSync(fd, chunk); got += chunk.length; if (Date.now() - shown > 2000) { shown = Date.now(); log(got); } } } finally { fs.closeSync(fd); }
    } catch (e) { await new Promise((r) => setTimeout(r, Math.min(5000, quiet))); } finally { clearTimeout(timer); }
  }
  if (size(part) !== file.bytes) { if (size(part) > file.bytes) fs.rmSync(part); throw new Error(`ההורדה של ${file.name} לא הושלמה. מריצים שוב, והיא ממשיכה מאותה נקודה.`); }
  fs.rmSync(to, { force: true }); fs.renameSync(part, to);
}

export async function getModels(c = read("config/models.json"), dir = comfyDir(c)) {
  if (!fs.existsSync(dir)) throw new Error(`לא מצאתי את ComfyUI בתיקייה ${dir}.\nמתקנים את comfy_dir ב-config\\models.json.`);
  const need_ = missing(c, dir); if (!need_.length) return console.log("כל המודלים כבר הורדו.");
  const total = need_.reduce((s, f) => s + f.bytes, 0), free = fs.statfsSync(dir).bavail * fs.statfsSync(dir).bsize;
  if (free < total + 5e9) throw new Error(`אין מספיק מקום בדיסק: צריך ${GB(total + 5e9)}GB ופנויים ${GB(free)}GB.`);
  console.table(need_.map((f) => ({ file: f.name, GB: +GB(f.bytes), folder: "models/" + f.folder, for: f.why })));
  console.log(`מוריד ${need_.length} קבצים, ${GB(total)}GB. אפשר לסגור ולהמשיך אחר כך.`);
  for (const [i, f] of need_.entries()) {
    await download(f, path.join(dir, "models", f.folder, f.name), { log: (got) => process.stdout.write(`\r${i + 1}/${need_.length} ${f.name}: ${Math.floor((got / f.bytes) * 100)}% (${GB(got)}/${GB(f.bytes)}GB)   `) });
    process.stdout.write(`\r${i + 1}/${need_.length} ${f.name}: 100%${" ".repeat(30)}\n`);
  }
}
if (process.argv[1] === import.meta.filename) getModels().catch((e) => { console.error(e.message); process.exit(1); });
