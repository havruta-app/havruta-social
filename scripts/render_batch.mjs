// node scripts/render_batch.mjs [batch_spec.json] [--check | --no-publish | --no-push] [--sheets DIR] [--only id,id]
// One command for a whole batch: schema > copy > live screens > layout > film > media checks > queue > Pages > queue rules > push.
// Nothing is queued unless every piece passes. Fix the JSON and run again: finished pieces are not filmed twice.
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
import { lint, strings, features } from "../algo/lint_copy.mjs"; import { build } from "./build_schema.mjs";
const need = createRequire(import.meta.url), ROOT = path.join(import.meta.dirname, ".."), args = process.argv.slice(2), flag = (n) => args.includes(n), val = (n) => (flag(n) ? args[args.indexOf(n) + 1] : null);
const file = args[0] && !args[0].startsWith("--") ? args[0] : path.join(ROOT, "batch_spec.json"), OUT = path.join(ROOT, ".out"), t0 = Date.now(), say = (...a) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a);
const stop = (what, list) => { console.error(`\nSTOPPED at ${what}. Nothing was queued.\n` + list.map((x) => "- " + x).join("\n")); process.exit(1); };
const run = (cmd, a, quiet) => { const r = spawnSync(cmd, a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1e8 }), o = (r.stdout + r.stderr).trim(); if (r.status) stop(`${cmd} ${a.join(" ")}`.slice(0, 80), o.split("\n").slice(-12)); if (!quiet && o) say(o.split("\n").at(-1)); return o; };
const { chromium, reel, film, stills, build: make, style } = need("../generators/shared/film.cjs"), { read, studio, themes, clips } = need("../generators/shared/config.cjs"), TZ = studio.timezone;

const spec = JSON.parse(fs.readFileSync(file)), Ajv = need("ajv"), ok = new Ajv({ allErrors: true, strict: false }).compile(build());
if (!ok(spec)) stop("the schema", ok.errors.filter((e) => e.keyword !== "if").slice(0, 20).map((e) => `${spec.items?.[+e.instancePath.split("/")[2]]?.id || ""} ${e.instancePath} ${e.message} ${JSON.stringify(e.params)}`));
const items = val("--only") ? spec.items.filter((x) => val("--only").split(",").includes(x.id)) : spec.items, copy = items.flatMap((x) => lint(x).map((m) => `${x.id}: ${m}`)), names = (x) => { const o = [], tone = themes.skins[style(x).skin].clip_tone; JSON.stringify(x.p, (k, v) => (k === "screen" && o.push(`${v}@${tone}`), v)); return o; }; // a screen in the tone of the skin
for (const x of items) {
  if ((x.source === "mutation") !== !!x.parent_id) copy.push(`${x.id}: a mutation, and only a mutation, has a parent_id`);
  for (const s of names(x)) if (s.split(/[:@]/).slice(1, -1).some((n) => +n > 100)) copy.push(`${x.id}: a grade above 100 in ${s}`);
  x.p.slides?.forEach((s, i) => i < 4 && (s.screen || s.clip || /חברותא/.test(strings(s).join())) && copy.push(`${x.id}: slide ${i + 1} shows the app; only slides 5 and 6 may`));
}
if (copy.length) stop("the copy", copy);

// The slot, topic, distance and killed-gene rules are checked now, before any filming.
const offset = (d) => new Intl.DateTimeFormat("en", { timeZone: TZ, timeZoneName: "longOffset" }).formatToParts(new Date(d + "Z")).find((x) => x.type === "timeZoneName").value.slice(3), clean = (s) => s.replace(/\[\[|\]\]/g, "");
const live = (x) => /"clip":/.test(JSON.stringify(x.p)), entry = (x, dur) => { const h = +x.at.slice(11, 13), n = x.p.slides?.length, re = x.type === "reel";
  return { id: x.id, type: x.type, publish_at: `${x.at}:00${offset(x.at)}`, media: n ? x.p.slides.map((_, i) => `media/${x.id}-${i + 1}.jpg`) : [`media/${x.id}.${re ? "mp4" : "jpg"}`], ...(re ? { cover: `media/${x.id}.jpg` } : {}), ...(n ? { alt: x.p.slides.map((s) => clean([s.title, s.sub, ...(s.body || []), ...(s.items || []).map((i) => i.join(": ")), ...(s.rows || []).map((r) => r.join(", ")), s.foot].filter(Boolean).join(". ")).slice(0, 900)) } : {}), caption: x.caption || "", status: "ready", origin: x.id, features: features(x),
    dna: { generation: +/^g(\d+)/.exec(x.id)[1], parent_id: x.parent_id, source: x.source, track: x.track, template: x.template, theme_skin: style(x).skin, audio_bed: style(x).bed, has_live_clip: live(x), topic: x.topic, concept: x.concept, ...(x.moment ? { moment: x.moment } : {}), hook_type: x.hook_type, hook_formula: x.hook_formula, cta_trigger: x.cta_trigger, duration_sec: dur, duration_bucket: dur ? (dur <= 10.5 ? "ultra_short_7_10s" : dur <= 15.5 ? "short_11_15s" : "mid_16_22s") : null, post_hour: h < 14 ? "morning_11_12" : h < 18 ? "afternoon_16" : "evening_19_20", is_trial_reel: re && studio.trial_reels_enabled && x.source === "wildcard" } }; };
const old = new Date(Date.now() - studio.storage.archive_items_after_days * 864e5), done = (i) => !["ready", "publishing"].includes(i.status) && new Date(i.publish_at) < old; // published.json keeps them
const merge = (durs) => { const q = read("queue.json"); q.items = q.items.filter((i) => !done(i) && !(i.status === "ready" && spec.drop?.includes(i.id))); for (const x of items) { const e = entry(x, durs[x.id] ?? null), k = q.items.findIndex((i) => i.id === x.id); if (k >= 0 && q.items[k].status !== "ready") continue; k >= 0 ? (q.items[k] = e) : q.items.push(e); } q.items.sort((a, b) => Date.parse(a.publish_at) - Date.parse(b.publish_at)); return q; };
const Q = path.join(os.tmpdir(), `queue-${process.pid}.json`); fs.writeFileSync(Q, JSON.stringify(merge({}))); run("python3", ["bot/check_queue.py", "--plan", Q, items.map((x) => x.id).join()], true); fs.rmSync(Q);
say(`${items.length} items: schema, copy and slots ok`); if (flag("--check")) process.exit(0);

const wanted = [...new Set(items.flatMap(names))], shots = await need("../generators/shared/capture.cjs")(wanted), lost = wanted.filter((n) => !shots[n].ok).map((n) => `${n}: ${shots[n].why}`);
for (const x of items.filter((x) => x.type === "reel")) for (const n of names(x)) { const v = shots[n]?.value; if (v && !(JSON.stringify(x.p) + x.caption).includes(v)) lost.push(`${x.id}: the live calculator says ${v} for ${n}, and the text does not`); }
if (lost.length) stop("the live screens", lost); say(`${wanted.length} live screens`);

fs.mkdirSync(OUT, { recursive: true });
const under = (d) => fs.readdirSync(d, { withFileTypes: true }).filter((f) => f.name !== "shots").flatMap((f) => (f.isDirectory() ? under(path.join(d, f.name)) : [path.join(d, f.name)])), sha = (list) => { const h = crypto.createHash("sha1"); for (const f of list) h.update(fs.readFileSync(f)); return h.digest("hex"); };
const S = path.join(ROOT, "generators/shared"), code = sha([...under(S).filter((f) => !/(?:qa\.py|capture\.cjs)$/.test(f)), ...under(path.join(ROOT, "assets")), path.join(ROOT, "config/themes.json")]) + JSON.stringify([studio.audio, studio.video, studio.safe_zone]), mark = (x) => crypto.createHash("sha1").update(code + sha([path.join(ROOT, `generators/${x.template}/index.cjs`)]) + JSON.stringify([x.p, style(x)])).digest("hex");
const keep = new Set(items.map((x) => x.id)); for (const f of fs.readdirSync(OUT)) if (![...keep].some((id) => f.startsWith(id + ".") || f.startsWith(id + "-"))) fs.rmSync(path.join(OUT, f));
const fresh = items.filter((x) => { const m = path.join(OUT, `${x.id}.done`); return !fs.existsSync(m) || fs.readFileSync(m, "utf8") !== mark(x); }), failed = [], films = [];
const pool = async (list, n, f) => { const l = [...list]; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = l.shift()); ) await f(x); })); };
const again = async (f) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i === 2) return { bad: [(e.stderr || e.message).trim().slice(0, 400)] }; } }; // a crash gets two more tries, a layout fault does not
const b = await chromium.launch();
await pool(fresh, 4, async (x) => {
  const r = await again(async () => { const T = make(structuredClone(x)); return x.type === "reel" ? await reel(b, x.id, T, style(x), OUT) : { bad: await stills(b, x.id, T, style(x), 1080, x.type === "story" ? 1920 : 1350, OUT) }; });
  if (r.bad.length) failed.push(...r.bad.map((e) => `${x.id}: ${e}`)); else if (r.dir) films.push([x, r.dir]); else fs.writeFileSync(path.join(OUT, `${x.id}.done`), mark(x));
}); await b.close(); say(`${fresh.length} pieces laid out${fresh.length < items.length ? `, ${items.length - fresh.length} kept from before` : ""}`); if (failed.length) stop("the layout", failed);
await pool(films, 1, async ([x, dir]) => { const t = Date.now(), r = await again(() => film(x.id, dir, OUT)); if (r?.bad) failed.push(`${x.id}: ${r.bad[0]}`); else { fs.writeFileSync(path.join(OUT, `${x.id}.done`), mark(x)); say("filmed", x.id, `${Math.round((Date.now() - t) / 1000)}s`); } });
if (failed.length) stop("filming", failed);
const sheets = val("--sheets"), qa = run("python3", ["generators/shared/qa.py", OUT, ...(sheets ? [sheets] : [])], true); say("media ok"); if (sheets) console.log(qa);
if (flag("--no-publish")) process.exit(0);

const durs = Object.fromEntries(items.filter((x) => x.type === "reel").map((x) => [x.id, +(+run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${OUT}/${x.id}.mp4`], true)).toFixed(1)]));
run("git", ["pull", "-q", "--rebase", "--autostash", "origin", "main"], true); run("python3", ["tools/publish_media.py", OUT]); const e = items.map((x) => entry(x, durs[x.id] ?? null));
const all = e.flatMap((i) => [...i.media, ...(i.cover ? [i.cover] : [])]);
const served = async (f) => { try { const r = await fetch(`${studio.media_base}${f}?v=${Date.now()}`, { method: "HEAD" }); return r.ok && +r.headers.get("content-length") === fs.statSync(path.join(OUT, path.basename(f))).size; } catch { return false; } };
let left = all; for (let i = 0; i < 40 && left.length; i++) { left = (await Promise.all(left.map(async (f) => [f, await served(f)]))).filter(([, y]) => !y).map(([f]) => f); if (left.length) await new Promise((r) => setTimeout(r, 15000)); }
if (left.length) stop("GitHub Pages (files are not served yet)", left.slice(0, 8)); say(`${all.length} files are live`);
const write = () => { const q = merge(durs); fs.writeFileSync(path.join(ROOT, "queue.json"), JSON.stringify(q, null, 2) + "\n"); return q; }; let q = write();
if (spec.learned?.length && !flag("--only")) { const L = path.join(ROOT, "learnings.md"), h = `## Generation ${spec.generation}, ${new Date().toISOString().slice(0, 10)}`, t = fs.readFileSync(L, "utf8"); if (!t.includes(h)) fs.writeFileSync(L, `${t.trimEnd()}\n\n${h}\n\n${spec.learned.map((x) => "- " + x).join("\n")}\n`); }
run("node", ["scripts/self_test.mjs", "--fast"]);
if (flag("--no-push")) { say("queue.json is written, not pushed"); process.exit(0); }
const git = (...a) => spawnSync("git", a, { cwd: ROOT, encoding: "utf8" }), msg = ["-m", `Generation ${spec.generation}: ${items.length} new items`, "-m", process.env.COMMIT_TRAILER || "Co-Authored-By: Claude <noreply@anthropic.com>"];
run("git", ["add", "-A"], true); run("git", ["commit", "-q", ...msg], true);
// The publisher writes to queue.json too. If it was faster, take its files and add our items to them again.
for (let n = 0; git("push", "-q", "origin", "HEAD:main").status; n++) {
  if (n === 5) stop("git push", ["the queue is ready here but could not be pushed"]);
  git("fetch", "-q", "origin", "main"); const theirs = ["queue.json", "published.json", "metrics.json", ...(fs.existsSync(path.join(ROOT, "radar_feed.json")) ? ["radar_feed.json"] : [])]; git("reset", "-q", "--soft", "FETCH_HEAD"); git("checkout", "-q", "FETCH_HEAD", "--", ...theirs); q = write(); run("git", ["add", "-A"], true); run("git", ["commit", "-q", ...msg], true);
}
const ready = q.items.filter((i) => i.status === "ready" && Date.parse(i.publish_at) > Date.now()); say(`QUEUED. ${ready.length} items ready, until ${ready.at(-1).publish_at.slice(0, 16)}`);
