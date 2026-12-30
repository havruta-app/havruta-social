// The demo recordings every story may use, by id. npm run clips:record films them again; --list prints them.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const ROOT = path.resolve(import.meta.dirname, "..");
if (!process.argv.includes("--list")) { const r = spawnSync(process.execPath, [path.join(ROOT, "tools/record_clips.cjs"), ...process.argv.slice(2)], { stdio: "inherit" }); if (r.status) process.exit(r.status); }
const clips = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/clips/index.json"), "utf8"));
const rows = Object.entries(clips).map(([id, c]) => ({ id, seconds: c.dur, shows: c.about || "" }));
fs.writeFileSync(path.join(ROOT, "clips-library/manifest.json"), JSON.stringify(rows, null, 1) + "\n");
console.table(rows);
