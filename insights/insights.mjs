// What was made and how it did on Instagram → which scenes, pace and colours to prefer. No AI calls.
// npm run insights:log -- <slug> --views=1200 --hold3s=62 --avgWatch=11.4 --saves=14 --shares=9 --comments=3 [--nonFollower=80 --profileVisits=12]
// npm run insights:log -- --import=file.csv|file.json        npm run reels:learn
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const STYLES = createRequire(import.meta.url)("../engine/styles/index.cjs");
const DIR = import.meta.dirname;
const file = (f) => path.join(process.env.HAVRUTA_INSIGHTS || DIR, f);
const load = () => { try { return JSON.parse(fs.readFileSync(file("performance.json"), "utf8")); } catch { return {}; } };
const save = (f, d) => fs.writeFileSync(file(f), typeof d === "string" ? d : JSON.stringify(d, null, 1) + "\n");
const KEYS = { views: "views", nonfollower: "non_follower_pct", nonfollowerpct: "non_follower_pct", hold3s: "hold_3s_pct", hold3spct: "hold_3s_pct", avgwatch: "avg_watch_sec", avgwatchsec: "avg_watch_sec", saves: "saves", saved: "saves", shares: "shares", comments: "comments", profilevisits: "profile_visits" };
const key = (k) => KEYS[k.toLowerCase().replace(/[^a-z0-9]/g, "")];

/** Called by the renderer: what this reel is made of. Insights already logged are kept. */
export function produced(slug, tags) {
  const d = load(); d[slug] = { ...d[slug], tags: { ...tags, made: d[slug]?.tags?.made || Date.now() } }; save("performance.json", d);
}
/** Styles of the reels made before this one, oldest first. */
export const history = (slug) => Object.entries(load()).filter(([s, e]) => s !== slug && e.tags?.style_id).sort((a, b) => (a[1].tags.made || 0) - (b[1].tags.made || 0)).map(([, e]) => e.tags.style_id);
export const styleWeights = () => { try { return JSON.parse(fs.readFileSync(file("weights.json"), "utf8")).style || {}; } catch { return {}; } };
export function log(slug, values) {
  const d = load(), got = {};
  for (const [k, v] of Object.entries(values)) { const to = key(k), n = Number(String(v).replace(/[%,\s]/g, "")); if (to && Number.isFinite(n) && String(v).trim()) got[to] = n; }
  if (!Object.keys(got).length) throw new Error(`no numbers for ${slug}`);
  d[slug] = { ...d[slug], insights: { ...d[slug]?.insights, ...got } }; save("performance.json", d); return got;
}
function rows(text) {
  if (/^\s*[[{]/.test(text)) { const j = JSON.parse(text); return Array.isArray(j) ? j : Object.entries(j).map(([slug, v]) => ({ slug, ...v })); }
  const [head, ...lines] = text.trim().split(/\r?\n/).map((l) => (l.match(/("[^"]*"|[^,\t]*)(?=[,\t]|$)/g) || []).filter((_, i, a) => i < a.length).map((c) => c.replace(/^"|"$/g, "")));
  return lines.map((l) => Object.fromEntries(head.map((h, i) => [h.trim(), l[i]])));
}

/** 3s hold, how much was watched, shares and saves per view. 1.0 ≈ a good reel. */
export function score(e) {
  const i = e.insights, views = Math.max(1, i.views || 1), dur = e.tags?.duration_sec || 30;
  return +(0.35 * ((i.hold_3s_pct || 0) / 60) + 0.25 * Math.min(1.5, (i.avg_watch_sec || 0) / dur / 0.5) + 0.2 * Math.min(3, (i.shares || 0) / views / 0.01) + 0.2 * Math.min(3, (i.saves || 0) / views / 0.01)).toFixed(3);
}
export function learn({ write = true } = {}) {
  const all = Object.entries(load()).filter(([, e]) => e.tags && e.insights).map(([slug, e]) => ({ slug, ...e, score: score(e) }));
  const mean = all.reduce((s, e) => s + e.score, 0) / (all.length || 1);
  const by = (field, get) => {
    const m = {};
    for (const e of all) for (const v of new Set([get(e.tags)].flat().filter(Boolean))) (m[v] ||= []).push(e.score);
    // pulled towards 1 while there is little data, and never to zero, so everything keeps being tried
    return Object.fromEntries(Object.entries(m).map(([v, s]) => [v, +Math.max(0.4, Math.min(1.8, (s.reduce((a, b) => a + b, 0) / mean + 2) / (s.length + 2))).toFixed(2)]));
  };
  const pace = all.filter((e) => e.score >= mean).map((e) => e.tags.tempo);
  const w = { samples: all.length, style: by("style", (t) => t.style_id), scene: by("scene", (t) => t.scene_archetypes), hook: by("hook", (t) => t.hook_archetype), palette: by("palette", (t) => t.palette), cta: by("cta", (t) => t.cta_type), clip: by("clip", (t) => t.clip_id), mascot: by("mascot", (t) => t.mascot),
    tempo: all.length >= 3 && pace.length ? +(pace.reduce((a, b) => a + b, 0) / pace.length).toFixed(2) : 1, exploration: 0.3 };
  if (!write) return w;
  save("weights.json", w);
  const flat = ["style", "scene", "hook", "palette", "cta", "clip", "mascot"].flatMap((f) => Object.entries(w[f]).map(([v, x]) => ({ t: `${f}: ${v}`, x }))).sort((a, b) => b.x - a.x);
  const cut = all.filter((e) => e.score >= mean).map((e) => e.tags.cut_interval_sec);
  const board = Object.keys(STYLES.styles).map((id) => { const s = all.filter((e) => e.tags.style_id === id); return { id, n: s.length, x: w.style[id] ?? 1, avg: s.length ? +(s.reduce((a, e) => a + e.score, 0) / s.length).toFixed(2) : "-" }; }).sort((a, b) => b.x - a.x);
  const next = [...board].sort((a, b) => a.n - b.n)[0];
  const styleText = `\n## Style Leaderboard\n\n| style | weight | mean score | reels |\n|---|---|---|---|\n${board.map((r) => `| ${r.id} | ${r.x} | ${r.avg} | ${r.n} |`).join("\n")}\n\n## Next Style Experiment\n- try more of ${next.id} (${next.n} measured). "auto" keeps 3 in 10 reels for the least tried styles.\n`;
  save("LEARNINGS.md", styleText + `\n# Learnings (${all.length} reels measured)\n\n` + (all.length < 3 ? "Too few reels to learn from yet (3 needed). Keep the settings as they are and vary the scenes.\n" :
    `## Winning\n${flat.slice(0, 3).map((r) => `- ${r.t} (${r.x})`).join("\n")}\n\n## Avoid\n${flat.slice(-2).map((r) => `- ${r.t} (${r.x})`).join("\n")}\n\n## Next batch\n- tempo ${w.tempo}\n- a cut about every ${(cut.reduce((a, b) => a + b, 0) / cut.length || 3).toFixed(1)}s\n- one scene in five stays an experiment\n`) +
    (all.length ? `\n## Reels\n${all.sort((a, b) => b.score - a.score).map((e) => `- ${e.slug}: ${e.score}`).join("\n")}\n` : ""));
  return w;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(DIR, "insights.mjs")) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === "learn") { const w = learn(); console.log(`learned from ${w.samples} reels → insights/weights.json, insights/LEARNINGS.md`); }
  else if (cmd === "log") {
    const opts = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => { const [k, ...v] = a.slice(2).split("="); return [k, v.join("=")]; }));
    if (opts.import) { let n = 0; for (const r of rows(fs.readFileSync(opts.import, "utf8"))) { const { slug, ...v } = r; if (slug) { log(slug, v); n++; } } console.log(`${n} reels logged`); }
    else { const slug = args.find((a) => !a.startsWith("--")); if (!slug) throw new Error("name the story: insights:log -- <slug> --views=..."); console.log(slug, JSON.stringify(log(slug, opts))); }
  } else console.log("log <slug> --views=.. | log --import=file.csv | learn");
}
