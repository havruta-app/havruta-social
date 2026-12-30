// node scripts/self_test.mjs [--fast]
// Everything that can break without anyone noticing, in one command. --fast leaves out the filmed sample (GitHub, and before every push).
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
const need = createRequire(import.meta.url), ROOT = path.join(import.meta.dirname, ".."), fast = process.argv.includes("--fast"), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); let bad = 0;
const test = async (name, f) => { const t = Date.now(); let r; try { r = await f(); } catch (e) { r = [e.message.slice(0, 600)]; } r = (r || []).filter(Boolean); if (r.length) bad++; console.log(`${r.length ? "FAIL" : "ok  "} ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)${r.slice(0, 12).map((x) => "\n       " + x).join("")}`); };
const run = (cmd, ...a) => { const r = spawnSync(cmd, a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1e8 }); return r.status ? (r.stdout + r.stderr).trim().split("\n").slice(-14) : []; };

await test("config files are valid", () => {
  const Ajv = need("ajv"), S = read("config/schema.json"), out = [];
  for (const n of ["studio", "tracks", "product_truth", "themes", "algo", "calendar_moments", "radar", "radar_replies", "voice", "visual_style"]) for (const d of n.startsWith("radar") || n === "visual_style" ? [""] : ["", "tests/"]) { const ok = new Ajv({ allErrors: true, strict: false }).compile({ $defs: S.$defs, ...S[n] }); if (!ok(read(`${d}config/${n}.json`))) out.push(...ok.errors.map((e) => `${d}config/${n}.json ${e.instancePath} ${e.message}`)); }
  return out;
});
const C = need("../generators/shared/config.cjs"), { build } = await import("./build_schema.mjs"), { lint, hookOf } = await import("../algo/lint_copy.mjs");
await test("config files agree with each other", () => {
  const out = [], { registry, themes, truth, clips, algo, tracks } = C, shows = Object.values(truth.allowed_features).flatMap((f) => f.shows), screens = Object.keys(read("generators/shared/screens.json")).filter((k) => k !== "_");
  for (const [k, t] of Object.entries(registry.templates)) {
    for (const f of ["index.cjs", "spec.json"]) if (!fs.existsSync(path.join(ROOT, "generators", k, f))) out.push(`generators/${k}/${f} is missing`);
    for (const s of t.skins) if (!themes.skins[s]) out.push(`${k}: no skin ${s} in themes.json`);
    for (const b of t.beds) if (b !== "none" && !fs.existsSync(path.join(ROOT, `assets/audio/${b}.wav`))) out.push(`${k}: no file for ${b}`);
  }
  for (const s of shows) if (!clips[s] && !screens.includes(s)) out.push(`product_truth.json: nothing is called ${s}`);
  for (const s of [...Object.keys(clips), ...screens]) if (!shows.includes(s)) out.push(`product_truth.json: no feature shows ${s}`);
  for (const [k, c] of Object.entries(clips)) for (const t of c.tone ? [c.tone] : ["light", "dark"]) if (!fs.existsSync(path.join(ROOT, `assets/clips/${k}-${t}.mp4`))) out.push(`no file for ${k} ${t}`);
  for (const [k, m] of Object.entries(algo.mix)) if (Math.abs(Object.values(m).reduce((a, b) => a + b) - 1) > 0.001) out.push(`algo.json: mix.${k} does not add up to 1`);
  if (!Object.values(tracks.tracks).some((t) => t.enabled)) out.push("tracks.json: every track is off");
  return out;
});
await test("the batch schema can be built, and the backlog fits it", () => {
  const Ajv = need("ajv"), S = build(), I = S.properties.items.items, ok = new Ajv({ allErrors: true, strict: false }).compile({ $defs: S.$defs, ...I, required: I.required.filter((k) => k !== "at") });
  // A piece of a track, template or claim that was switched off just waits (settings.usable); it is not a fault.
  const on = read("algo/backlog.json").items.filter((x) => C.tracks.tracks[x.track]?.enabled && C.registry.templates[x.template]?.enabled);
  return on.flatMap((x) => [...(ok(x) ? [] : ok.errors.filter((e) => e.keyword !== "if").map((e) => `${x.id} ${e.instancePath} ${e.message}`)), ...lint(x).filter((m) => !/switched off|^banned|^cliché/.test(m)).map((m) => `${x.id}: ${m}`)]);
});
await test("the copy gate", () => run("node", "--test", "tests/test_lint.mjs"));
await test("publisher, metrics, score, plan", () => run("python3", "tests/test_publish.py"));
await test("the brief of a refill is short", () => { const n = fs.readFileSync(path.join(ROOT, "algo/next_batch_brief.txt"), "utf8").trim().split("\n").length; return n > 35 ? [`${n} lines`] : []; });
await test("the Hebrew dates of the calendar are the real ones", () => {
  const cal = read("config/calendar_moments.json"), heb = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const say = (d) => { const p = Object.fromEntries(heb.formatToParts(new Date(d.slice(0, 10) + "T12:00Z")).map((x) => [x.type, x.value])); return `${p.day} ${p.month} ${p.year}`; };
  return [...cal.hard_blackout_windows, ...cal.cultural_and_academic_moments].filter((x) => x.hebrew && say(x.to || x.from) !== x.hebrew).map((x) => `${x.why || x.id}: ${x.to || x.from} is ${say(x.to || x.from)}, not ${x.hebrew}`).concat(cal.hard_blackout_windows.filter((x) => /^\d/.test(x.from) && !(x.from < x.to)).map((x) => `${x.why}: ends before it starts`));
});
await test("nothing goes out on Shabbat, holidays and memorial days", () => run("python3", "tests/test_calendar.py"));
await test("the radar never suggests a comment on a sensitive post", async () => {
  const out = run("node", "--test", "tests/test_radar.mjs"); if (out.length || !fs.existsSync(path.join(ROOT, "radar_feed.json"))) return out;
  const feed = read("radar_feed.json"), by = new Map(feed.posts.map((p) => [p.id, p])); // a word added today reaches the list at the next collection, so it does not stop a refill
  return feed.digest.filter((d) => by.get(d.id)?.sensitive !== false).map((d) => `radar_feed.json suggests ${d.id}`);
});
await test("voice reels: meta.json, cue alignment, priority, report", () => [...run("python3", "tests/test_voice.py"), ...run("node", "--test", "tests/test_voice.mjs")]);
await test("home computer: style, ComfyUI, safe zones, voice samples", () => [...run("python3", "tests/test_dataset.py"), ...run("node", "--test", "tests/test_local.mjs")]);
await test("story engine: scenes, director, insights", () => run("node", "--test", "tests/test_engine.mjs"));
await test("the queue", () => run("python3", "bot/check_queue.py"));
await test("no secrets, no media in main", () => {
  const files = spawnSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).stdout.trim().split("\n").filter((f) => fs.existsSync(path.join(ROOT, f))), out = [];
  for (const f of files) { const s = fs.statSync(path.join(ROOT, f)).size; if (/^media\//.test(f) || s > 6e6) out.push(`${f} does not belong in main`); if (s < 2e6 && /\.(?:json|md|py|m?js|cjs|yml|sh|html|txt)$/.test(f) && /EAA[A-Za-z0-9]{40}|IGAA[A-Za-z0-9]{40}|gh[pousr]_[A-Za-z0-9]{30}|github_pat_[A-Za-z0-9_]{40}/.test(fs.readFileSync(path.join(ROOT, f), "utf8"))) out.push(`${f} looks like it holds a token`); }
  return out;
});
if (!fast) await test("a sample batch: layout, film, sound, media checks", async () => {
  const { chromium, reel, film, stills, build: make, style } = need("../generators/shared/film.cjs"), out = fs.mkdtempSync(path.join(os.tmpdir(), "selftest-")), list = [], x = read("tests/fixture_batch.json").items;
  list.push(...x.flatMap((i) => lint(i).map((m) => `${i.id}: ${m}`))); const b = await chromium.launch(), dirs = [];
  try {
    for (const i of x) { const T = make(structuredClone(i)); if (i.type === "reel") { const r = await reel(b, i.id, T, style(i), out); list.push(...r.bad.map((m) => `${i.id}: ${m}`)); if (r.dir) dirs.push([i.id, r.dir]); } else list.push(...(await stills(b, i.id, T, style(i), 1080, i.type === "story" ? 1920 : 1350, out)).map((m) => `${i.id}: ${m}`)); }
  } finally { await b.close(); }
  if (!list.length) { for (const [id, d] of dirs) await film(id, d, out); list.push(...run("python3", "generators/shared/qa.py", out)); }
  fs.rmSync(out, { recursive: true, force: true }); return list;
});
console.log(bad ? `\n${bad} checks failed` : "\nAll green"); process.exit(bad ? 1 : 0);
