// stories/queue.json: where every story stands. npm run reels:status · npm run reels:mark -- <slug> [<slug>...] <status>
import fs from "node:fs";
import path from "node:path";
import { direct } from "./director.mjs";
import { entry } from "./clips.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
export const STATUSES = ["waiting", "rendered", "queued", "published", "skipped"];
const VOICE = /^voice\.(m4a|mp3|wav|ogg|aac|opus|mp4)$/i;
const read = (root, f, d) => { try { return JSON.parse(fs.readFileSync(path.join(root, f), "utf8")); } catch (e) { if (e.code === "ENOENT") return d; throw new Error(`${f}: ${e.message}`); } };
const number = (slug) => Number(/^\d+/.exec(slug)?.[0] ?? NaN);
/** 01-.. before 06 before a folder with no number. */
export const order = (a, b) => (number(a) || 1e9) - (number(b) || 1e9) || a.localeCompare(b);

/** The story as it is, or as the director would build it from script.md. null when there is neither. */
export function storyOf(slug, root = ROOT) {
  const dir = path.join(root, "stories", slug), md = path.join(dir, "script.md"), json = path.join(dir, "story.json");
  const s = fs.existsSync(json) ? JSON.parse(fs.readFileSync(json, "utf8")) : null;
  // the fetched stories (numbers) built by an older director are built again by the renderer
  if (s && !(/^\d\d$/.test(slug) && fs.existsSync(md) && s.director !== 5)) return s;
  return fs.existsSync(md) ? direct(slug, fs.readFileSync(md, "utf8")) : null;
}
/** The screen the story shows (stories/clip-map.json). Throws when it has none. */
export const clipOf = (slug, root = ROOT) => entry(slug, root).clip_id;
export const ready = (slug, root = ROOT) => {
  const dir = path.join(root, "stories", slug);
  return fs.existsSync(dir) && fs.readdirSync(dir).some((f) => VOICE.test(f)) && (fs.existsSync(path.join(dir, "story.json")) || fs.existsSync(path.join(dir, "script.md")));
};

/** The registry with every folder in stories/, moved on by what the publisher's own files say. Not saved. */
export function sync(root = ROOT) {
  const reg = read(root, "stories/queue.json", { stories: {} }), list = reg.stories;
  const folders = fs.readdirSync(path.join(root, "stories"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(order);
  const fresh = [];
  for (const slug of folders) {
    if (list[slug]) continue;
    // "02" beside "02-flashlight" is the same reel, recorded once
    const twin = /^\d+$/.test(slug) && folders.find((f) => f !== slug && f.startsWith(`${slug}-`));
    list[slug] = twin ? { status: "skipped", note: `the same reel as ${twin}` } : { status: "waiting" };
    fresh.push(slug);
  }
  const queue = read(root, "queue.json", { items: [] }).items, out = read(root, "published.json", { items: [] }).items, perf = read(root, "insights/performance.json", {});
  for (const [slug, e] of Object.entries(list)) {
    if (e.status === "skipped" || e.status === "published") continue;
    let id = `vs-${slug}`;
    try { id = JSON.parse(fs.readFileSync(path.join(root, "stories", slug, "story.json"), "utf8")).id || id; } catch {}
    const q = queue.find((i) => i.id === id), p = out.find((i) => i.id === id) || (q?.status === "published" ? q : null);
    if (!p && !q) continue;
    e.status = p ? "published" : "queued";
    const when = (p || q).publish_at;
    if (when) e.scheduled = when;
    for (const k of ["style_id", "clip_id"]) if (!e[k] && perf[slug]?.tags?.[k]) e[k] = perf[slug].tags[k];
  }
  return { reg, fresh };
}
export function save(reg, root = ROOT) {
  // sorted here: an object puts "10" before "06"
  const body = Object.entries(reg.stories).sort((a, b) => order(a[0], b[0])).map(([s, e]) => ` ${JSON.stringify(s)}: ${JSON.stringify(e)}`).join(",\n");
  fs.writeFileSync(path.join(root, "stories/queue.json"), `{"stories": {\n${body}\n}}\n`);
}
export function mark(reg, slugs, status) {
  if (!STATUSES.includes(status)) throw new Error(`status is one of: ${STATUSES.join(", ")}`);
  const unknown = slugs.filter((s) => !reg.stories[s]);
  if (!slugs.length || unknown.length) throw new Error(unknown.length ? `no such story: ${unknown.join(", ")}` : "name at least one story");
  for (const s of slugs) reg.stories[s].status = status;
}
export const counts = (reg) => Object.fromEntries(STATUSES.map((s) => [s, Object.values(reg.stories).filter((e) => e.status === s).length]));

// not awaited: autopilot.mjs imports this file, so it has to finish loading first
async function cli([cmd, ...args]) {
  const { reg, fresh } = sync();
  if (cmd === "mark") {
    // the status may stand first or last; everything else is a story
    const at = args.findLastIndex((a) => STATUSES.includes(a));
    mark(reg, args.filter((_, i) => i !== at), args[at]);
    console.log(`${args.length - 1} marked ${args[at]}`);
  }
  save(reg);
  const c = counts(reg), { plan } = await import("./autopilot.mjs");
  console.log(`${Object.keys(reg.stories).length} stories: ${STATUSES.map((s) => `${c[s]} ${s}`).join(" · ")}${fresh.length ? ` (${fresh.length} new)` : ""}`);
  const next = plan(reg, 5);
  console.log(next.picks.length ? `next batch: ${next.picks.map((p) => p.slug).join(" ")}` : "next batch: nothing is waiting");
  const broken = Object.entries(reg.stories).filter(([s, e]) => e.status === "waiting" && !ready(s)).map(([s]) => s);
  if (broken.length) console.log(`waiting, but no voice or script (npm run stories:fetch): ${broken.join(" ")}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.join(import.meta.dirname, "registry.mjs")) cli(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
