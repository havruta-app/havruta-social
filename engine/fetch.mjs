// Copies the recorded voice notes and scripts from their branch into stories/<nn>/. Voices stay out of git.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const ROOT = path.resolve(import.meta.dirname, ".."), REF = "claude/gallant-brown-wowzxy";
const git = (...a) => execFileSync("git", a, { cwd: ROOT, maxBuffer: 1e8 });
git("fetch", "-q", "origin", REF);
let n = 0;
for (const f of git("ls-tree", "-r", "--name-only", "FETCH_HEAD", "voice-recordings").toString().split("\n").filter(Boolean)) {
  const [, id, name] = f.split("/");
  if (!name) continue;
  const to = path.join(ROOT, "stories", id, name);
  if (fs.existsSync(to)) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, git("show", `FETCH_HEAD:${f}`)); n++;
}
console.log(`${n} files copied into stories/`);
