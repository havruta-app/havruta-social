// npm run reels:local -- [--preview] [--regen scene_2] [--force]
// On the home computer: draws what is missing (ComfyUI), hears and films every folder in inbox/, and, without
// --preview, uploads the films, gives them slots and pushes. --preview stops at the films in .out-voice/.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
const ROOT = path.join(import.meta.dirname, ".."), args = process.argv.slice(2), preview = args.includes("--preview"), PY = process.platform === "win32" ? "python" : "python3";
const run = (cmd, a) => { const r = spawnSync(cmd, a, { cwd: ROOT, stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1" } }); if (r.status) process.exit(r.status || 1); };
const git = (...a) => run("git", a), pass = args.filter((x) => x !== "--preview");

if (!preview) git("pull", "-q", "--rebase", "--autostash", "origin", "main");
run(process.execPath, ["scripts/generate_scenes.mjs", ...pass]);
run(process.execPath, ["scripts/animate_scenes.mjs"]);
run(process.execPath, ["scripts/ingest_voice_reels.mjs", ...(preview ? ["--no-publish"] : [])]);
if (preview) { console.log(`\nתצוגה מקדימה: הסרטונים בתיקייה ${path.join(ROOT, ".out-voice")}. לא נכנס לתור ולא פורסם.`); process.exit(0); }
run(PY, ["voice/schedule.py"]); run(PY, ["algo/voice_report.py"]);
git("add", "queue.json", "voice_ready.json", "algo/weekly_reels_report.md");
if (fs.existsSync(path.join(ROOT, "algo/whisper_bench.json"))) git("add", "algo/whisper_bench.json");
if (spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: ROOT }).status) { git("commit", "-qm", "Voice reels from the home computer"); git("pull", "-q", "--rebase", "--autostash", "origin", "main"); git("push", "-q", "origin", "HEAD:main"); }
// Only now, when the work is saved, the handled folders move aside.
const report = JSON.parse(fs.readFileSync(path.join(ROOT, ".voice-report.json"), "utf8")), done = path.join(ROOT, "inbox/_processed");
fs.mkdirSync(done, { recursive: true });
for (const n of report.done) fs.renameSync(path.join(ROOT, "inbox", n), path.join(done, `${n}-${Date.now()}`));
for (const [n, why] of Object.entries(report.failed)) console.log(`${n} לא התקבל: ${why}`);
