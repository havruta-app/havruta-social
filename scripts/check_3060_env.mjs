// npm run check:gpu : is this computer ready to draw and to hear?
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
import { installed } from "./generate_scenes.mjs";
const need = createRequire(import.meta.url), ROOT = path.join(import.meta.dirname, ".."), { read } = need("../generators/shared/config.cjs"), style = read("config/visual_style.json");
const PY = process.platform === "win32" ? "python" : "python3", run = (c, a) => { const r = spawnSync(c, a, { cwd: ROOT, encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" }, timeout: 120000 }); return r.status === 0 ? r.stdout.trim() : null; };
let red = 0;
const say = (ok, name, help = "") => { if (ok === false) red++; console.log(`${ok ? "🟢" : ok === false ? "🔴" : "🟡"} ${name}${ok || !help ? "" : `\n     ${help}`}`); };

const smi = run("nvidia-smi", ["--query-gpu=name,memory.total", "--format=csv,noheader"]);
say(!!smi, `כרטיס NVIDIA: ${smi || "לא נמצא"}`, "מתקינים את הדרייבר העדכני של NVIDIA.");
say(run("ffmpeg", ["-version"]) !== null, "FFmpeg", "winget install Gyan.FFmpeg, ופותחים חלון פקודה חדש.");
say(run(PY, ["-c", "import faster_whisper, numpy"]) !== null, "faster-whisper (תמלול)", "pip install -r requirements-local.txt");
say(run(PY, ["-c", "import sys; sys.path.insert(0,'voice'); import audio; sys.exit(0 if audio.gpu() else 1)"]) !== null, "CUDA לתמלול", "pip install -r requirements-local.txt. בלי זה התמלול רץ על המעבד, לאט יותר.");
const torch = run(PY, ["-c", "import torch; print(torch.cuda.is_available())"]);
say(torch === "True" ? true : null, `PyTorch CUDA: ${torch ?? "לא מותקן ב-Python הזה"}`, "לא חובה: ל-ComfyUI יש PyTorch משלו.");
say(fs.existsSync(path.join(ROOT, "node_modules/hyperframes")) && fs.existsSync(path.join(ROOT, "node_modules/playwright")), "חבילות Node", "npm ci");
let browser = false; try { browser = fs.existsSync(need("playwright").chromium.executablePath()); } catch {}
say(browser, "דפדפן לצילום הסרטון", "npx playwright install chromium");
const get = (u) => fetch(style.comfy_url + u, { signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : null), () => null);
const stats = await get("/system_stats"), list = stats && (await installed(style.comfy_url));
say(!!stats, `ComfyUI ב-${style.comfy_url}`, "מפעילים את run_nvidia_gpu.bat.");
if (stats) { say(stats.devices?.some((d) => d.type === "cuda"), `ComfyUI על כרטיס המסך: ${stats.devices?.[0]?.name || "?"}`, "מפעילים את run_nvidia_gpu.bat ולא את run_cpu.bat."); const have = Object.values(style.presets).map((p) => p.checkpoint).find((c) => list?.includes(c)), want = style.presets[style.preset].checkpoint; say(!!have, `מודל ציור: ${have || want}`, "npm run models"); say(!!list?.includes(style.motion.checkpoint), `מודל תנועה: ${style.motion.checkpoint}`, "npm run models"); }
console.log(red ? `\n${red} דברים חסרים.` : "\nהכול מוכן.");
process.exit(red ? 1 : 0);
