// npm run reels:next -- [N] [--dry-run]: learn, pick N waiting stories, film them, pack them in outbox/. No AI calls.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { sync, save, storyOf, clipOf, ready, order, counts, STATUSES } from "./registry.mjs";
import { slots, dayIn } from "./schedule.mjs";
import { learn } from "../insights/insights.mjs";

const need = createRequire(import.meta.url), ROOT = path.resolve(import.meta.dirname, "..");
const STYLES = need("./styles/index.cjs"), { hooks, MASCOTS, GENERAL } = need("./variant.cjs");
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return d; } };
const TEMPOS = [1, 1.06, 1.12];
/** 3 of every 10 reels try something: the 3rd, 6th and 9th. */
export const explores = (k) => [2, 5, 8].includes(k % 10);

/** exploit: the best weighted, the least used among equals. explore: the least used. */
export function choose(options, weights, used, explore) {
  const n = (x) => used.filter((u) => u === x).length, w = (x) => weights[x] ?? 1;
  const best = Math.max(...options.map(w));
  const pool = explore ? options : options.filter((x) => w(x) >= best - 0.05);
  return [...pool].sort((a, b) => n(a) - n(b) || w(b) - w(a) || options.indexOf(a) - options.indexOf(b))[0];
}

/** The next N stories and what each will look like. No two in a row with the same clip or style, batch to batch too. */
export function plan(reg, n, { root = ROOT, weights = read("insights/weights.json", {}), except = [], after = null } = {}) {
  const made = Object.values(reg.stories).filter((e) => e.style_id).sort((a, b) => String(a.scheduled || "").localeCompare(String(b.scheduled || "")));
  const used = { style: made.map((e) => e.style_id), hook: made.map((e) => e.hook_archetype), mascot: made.map((e) => e.mascot), clip: made.map((e) => e.clip_id), tempo: made.map((e) => e.tempo) };
  let prev = after || made.at(-1) || {};
  const pool = Object.keys(reg.stories).filter((s) => reg.stories[s].status === "waiting" && !except.includes(s) && ready(s, root)).sort(order)
    .map((slug) => { try { const story = storyOf(slug, root); return { slug, story, clip: clipOf(story) }; } catch (e) { return { slug, error: e.message }; } });
  const picks = [], problems = pool.filter((p) => p.error).map((p) => `${p.slug}: ${p.error}`);
  const open = pool.filter((p) => p.story);
  while (picks.length < n && open.length) {
    // by number, but a clip that half of what is left shows goes now, or it would have to follow itself at the end
    const fits = (p) => !p.clip || p.clip !== prev.clip_id, many = (p) => p.clip && open.filter((x) => x.clip === p.clip).length >= open.length / 2;
    let i = open.findIndex((p) => fits(p) && many(p));
    if (i < 0) i = open.findIndex(fits);
    if (i < 0) { problems.push(`only stories with ${prev.clip_id} are left, one of them would follow itself: ${open.map((p) => p.slug).join(" ")}`); break; }
    const [p] = open.splice(i, 1), explore = explores(used.style.length);
    const any = p.story.scenes.some((s) => s.any_clip);
    const clip = any ? choose(GENERAL.filter((c) => c !== prev.clip_id), weights.clip || {}, used.clip, explore) : p.clip;
    const style = choose(Object.keys(STYLES.styles).filter((s) => s !== prev.style_id), weights.style || {}, used.style, explore);
    const hook = choose(hooks(p.story), weights.hook || {}, used.hook, explore);
    const mascot = p.story.director ? choose(MASCOTS, weights.mascot || {}, used.mascot, explore) : undefined;
    const best = weights.tempo || 1, tempo = !p.story.director ? p.story.tempo || 1 : explore ? choose(TEMPOS.filter((t) => t !== best), {}, used.tempo, true) : best;
    const pick = { slug: p.slug, title: p.story.title, style_id: style, hook_archetype: hook, mascot, tempo, clip_id: clip, any_clip: any, explore };
    picks.push(pick); prev = pick;
    for (const k of ["style", "hook", "mascot", "tempo"]) used[k].push(pick[k === "style" ? "style_id" : k === "hook" ? "hook_archetype" : k]);
    used.clip.push(clip);
  }
  return { picks, problems };
}

/** Days with a reel already, and the last day of a story reel. */
function calendar(reg) {
  const reels = [...read("queue.json", { items: [] }).items, ...read("published.json", { items: [] }).items].filter((i) => i.type === "reel" && i.publish_at && !["reserve", "killed", "skipped", "failed"].includes(i.status));
  const ours = Object.values(reg.stories).map((e) => e.scheduled).filter(Boolean).map((t) => dayIn(new Date(t.length === 16 ? `${t}:00+02:00` : t))).sort();
  return { taken: [...new Set([...reels.map((i) => dayIn(new Date(i.publish_at))), ...ours])], after: ours.at(-1) || null, windows: read("config/calendar_moments.json", {}).hard_blackout_windows || [] };
}

const line = (p, s) => `${s ? `${s.weekday} ${s.day} ${s.time}` : ""}  ${p.slug}  ${p.style_id}  x${p.tempo}  hook ${p.hook_archetype}${p.mascot && p.mascot !== "none" ? `  mascot ${p.mascot}` : ""}  ${p.clip_id || "no clip"}  ${p.explore ? "explore" : "exploit"}`;

async function main(args) {
  const dry = args.includes("--dry-run"), bad = args.filter((a) => a !== "--dry-run" && !/^\d+$/.test(a));
  if (bad.length) throw new Error(`not understood: ${bad.join(" ")} (npm run reels:next -- [N] [--dry-run])`);
  const n = Number(args.find((a) => /^\d+$/.test(a)) ?? 5);
  if (n < 1) throw new Error("N is 1 or more");
  // 1. new recordings and new folders, then what Instagram taught
  try { execFileSync(process.execPath, [path.join(ROOT, "engine/fetch.mjs")], { stdio: "pipe", timeout: 60000 }); } catch { console.log("could not fetch new recordings, going on with what is here"); }
  const { reg, fresh } = sync();
  if (fresh.length) console.log(`new: ${fresh.join(" ")}`);
  const weights = learn({ write: !dry });
  console.log(`learned from ${weights.samples} reels`);
  // 2. pick
  const first = plan(reg, n, { weights });
  first.problems.forEach((p) => console.log(p));
  if (!first.picks.length) return console.log("nothing is waiting");
  if (dry) {
    const when = slots(first.picks.length, calendar(reg));
    first.picks.forEach((p, i) => console.log(line(p, when[i])));
    const c = counts(reg);
    return console.log(`dry run, nothing written. ${STATUSES.map((s) => `${c[s]} ${s}`).join(" · ")}`);
  }
  // 3. film. A story that fails is left waiting, with the reason, and the next one takes its place.
  const { renderStory } = await import("./render.mjs"), film = need("../generators/shared/film.cjs");
  const made = [], failed = [], b = await film.chromium.launch();
  try {
    while (made.length < n) {
      // planned one at a time, so the variety rules hold against what was really filmed
      const pick = plan(reg, 1, { weights, except: [...made, ...failed].map((x) => x.slug), after: made.at(-1) }).picks[0];
      if (!pick) break;
      const other = Object.keys(STYLES.styles).find((s) => s !== pick.style_id && s !== made.at(-1)?.style_id);
      // a layout that does not fit gets the plain opening, then another style
      const plain = { ...pick, hook_archetype: hooks(storyOf(pick.slug))[0], mascot: pick.mascot && "none" };
      let done = null, why = "";
      for (const t of [pick, plain, { ...plain, style_id: other }]) {
        try { done = { ...t, ...await renderStory(b, t.slug, { style: t.style_id, fresh: true, settings: { tempo: t.tempo, hook: t.hook_archetype, mascot: t.mascot, clip: t.clip_id }, tags: { mascot: t.mascot, explore: t.explore } }) }; break; }
        catch (e) { why = e.message; console.log(`${t.slug}: ${why}`); }
      }
      if (!done) { failed.push({ slug: pick.slug, why }); continue; }
      made.push(done);
      const { style_id, hook_archetype, mascot, tempo, clip_id } = done;
      Object.assign(reg.stories[done.slug], { status: "rendered", style_id, hook_archetype, mascot, tempo, clip_id });
    }
  } finally { await b.close(); }
  if (!made.length) { process.exitCode = 1; return console.log("nothing was filmed"); }
  // 4. pack
  const stamp = `batch-${dayIn(new Date())}`;
  let out = path.join(ROOT, "outbox", stamp);
  for (let i = 2; fs.existsSync(out); i++) out = path.join(ROOT, "outbox", `${stamp}-${i}`);
  const when = slots(made.length, calendar(reg)), rows = [], notes = [];
  made.forEach((m, i) => {
    const s = when[i], name = `${s.day}_${m.slug}`, to = path.join(out, name);
    fs.mkdirSync(to, { recursive: true });
    for (const f of ["reel.mp4", "cover.png", "caption.txt", "alt.txt"]) fs.copyFileSync(path.join(ROOT, "stories", m.slug, f), path.join(to, f));
    rows.push(`| ${s.weekday} ${s.day} | ${s.time} | \`${name}/\` | ${m.title || m.slug} | ${m.style_id} |`);
    notes.push(...m.warnings.map((w) => `- ${m.slug}: ${w}`));
    Object.assign(reg.stories[m.slug], { scheduled: `${s.day}T${s.time}`, batch: path.basename(out) });
  });
  save(reg); // only once everything is in the outbox: a stop before this films them again
  fs.writeFileSync(path.join(out, "SCHEDULE.md"), `# ${path.basename(out)}\n\nIsrael time. One reel every two days.\n\n| day | time | folder | title | style |\n|---|---|---|---|---|\n${rows.join("\n")}\n\n## Before scheduling\n- Watch each reel once, and check the facts in the story.\n${notes.join("\n")}${failed.length ? `\n\n## Not filmed (still waiting)\n${failed.map((f) => `- ${f.slug}: ${f.why}`).join("\n")}` : ""}\n\nWhen scheduled: \`npm run reels:mark -- ${made.map((m) => m.slug).join(" ")} queued\`\n\nAfter a few days: \`npm run insights:log -- <slug> --views=.. --hold3s=.. --avgWatch=.. --saves=.. --shares=..\`\n`);
  console.log(`${made.length} reels in ${path.relative(ROOT, out)}${failed.length ? `, ${failed.length} failed` : ""}`);
  made.forEach((m, i) => console.log(line(m, when[i])));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(import.meta.dirname, "autopilot.mjs")) await main(process.argv.slice(2));
