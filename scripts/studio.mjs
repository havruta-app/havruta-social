// The double-click studio (TEST-ONE.bat, MAKE-REEL.bat): models, ComfyUI, pictures, movement, film. Never publishes.
//   --test : draws the first folder's pictures again and moves only the first one, so it can be judged in minutes.
import fs from "node:fs"; import path from "node:path"; import { spawn, spawnSync } from "node:child_process";
import { generate, installed } from "./generate_scenes.mjs";
import { animateAll } from "./animate_scenes.mjs";
import { getModels, comfyDir } from "./get_models.mjs";
const ROOT = path.join(import.meta.dirname, ".."), INBOX = path.join(ROOT, "inbox"), test = process.argv.includes("--test"), win = process.platform === "win32";
const style = JSON.parse(fs.readFileSync(path.join(ROOT, "config/visual_style.json"), "utf8"));
const open = (p) => { if (win) spawn("explorer", [p], { detached: true, stdio: "ignore" }).unref(); };

async function comfy() {
  if (await installed(style.comfy_url)) return;
  const bat = path.join(comfyDir(), "..", "run_nvidia_gpu.bat");
  if (!win || !fs.existsSync(bat)) throw new Error("ComfyUI כבוי: מפעילים את run_nvidia_gpu.bat.");
  console.log("מפעיל את ComfyUI...");
  spawn("cmd", ["/c", "start", "ComfyUI", "/min", "cmd", "/c", path.basename(bat)], { cwd: path.dirname(bat), detached: true, stdio: "ignore" }).unref();
  for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 3000)); if (await installed(style.comfy_url)) return; }
  throw new Error("ComfyUI לא עלה. בודקים את החלון שלו.");
}

async function main() {
  fs.mkdirSync(INBOX, { recursive: true });
  let names = fs.readdirSync(INBOX).filter((n) => n !== "_processed" && fs.existsSync(path.join(INBOX, n, "meta.json"))).sort();
  if (!names.length) { open(INBOX); return console.log(`אין מה להכין. שמים תיקייה עם meta.json והקלטה בתוך ${INBOX}`); }
  // The sample reel that came with the project follows its newest script.
  for (const n of names) { const art = path.join(ROOT, "art", n, "meta.json"); if (fs.existsSync(art)) fs.copyFileSync(art, path.join(INBOX, n, "meta.json")); }
  await getModels(); await comfy();
  await generate(INBOX, { force: test });
  if (test) {
    const [clip] = await animateAll(INBOX, { first: true, force: true });
    if (clip) { console.log(`\nקטע הניסיון: ${clip}`); open(clip); }
    return console.log("אם אתם אוהבים את זה, לוחצים פעמיים על MAKE-REEL.bat.");
  }
  await animateAll(INBOX);
  const r = spawnSync(process.execPath, ["scripts/ingest_voice_reels.mjs", "--no-publish"], { cwd: ROOT, stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1" } });
  if (r.status) process.exit(r.status);
  console.log("\nהסרטון מוכן בתיקייה .out-voice. לא פורסם."); open(path.join(ROOT, ".out-voice"));
}
main().catch((e) => { console.error("\n" + e.message); process.exit(1); });
