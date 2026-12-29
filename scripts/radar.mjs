// node scripts/radar.mjs            The last posts of the public campus pages in config/radar.json, into radar_feed.json.
// PROBE=name,name node scripts/radar.mjs    Only says which pages can be read.
// Read only, through Meta's official business_discovery. Any failure here is a line in the log: it never touches the queue.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.join(import.meta.dirname, ".."), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), FEED = path.join(ROOT, "radar_feed.json"), H = 36e5;
const studio = read("config/studio.json"), cal = read("config/calendar_moments.json"); export const cfg = read("config/radar.json"), bank = read("config/radar_replies.json");

/** One spelling: no vowel signs, one kind of quote, no final letters. */
export const plain = (s) => String(s || "").normalize("NFKC").replace(/[\u0591-\u05C7\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "").replace(/[״“”„]|''|׳׳/g, '"').replace(/[ךםןףץ]/g, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" })[c]).replace(/\s+/g, " ").toLowerCase();
/** At the start of a word, also after ו ה ב ל מ ש כ. whole: the word ends there too. */
const has = (text, word, whole) => new RegExp(`(?<![א-ת])[והבלמשכ]{0,3}${plain(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${whole ? "(?![א-ת])" : ""}`).test(text);
export const sensitive = (caption, c = cfg) => { const t = plain(caption); return !t.trim() || c.sensitive_blocklist.some((w) => has(t, w)) || c.sensitive_words.some((w) => has(t, w, true)); }; // no words at all: nobody can tell, so no
export const topics = (caption, c = cfg) => { const t = plain(caption); return Object.entries(c.topic_keywords).filter(([, ws]) => ws.some((w) => has(t, w))).map(([k]) => k); };
const hash = (s) => [...s].reduce((a, ch) => (a * 31 + ch.codePointAt(0)) >>> 0, 7);

/** The posts to show: fresh, never sensitive, one of each page, and two replies that no other post got. */
export function digest(posts, now, c = cfg) {
  const age = (p) => (now - Date.parse(p.at)) / H, val = (p) => 3 * Math.min(p.topics.length, 2) + 2 * (1 - age(p) / c.lookback_hours) + 0.3 * Math.log1p((p.likes || 0) + 4 * (p.comments || 0)), seen = new Set(), used = new Set();
  return posts.filter((p) => !p.sensitive && age(p) >= 0 && age(p) <= c.lookback_hours).sort((a, b) => val(b) - val(a)).filter((p) => !seen.has(p.account) && seen.add(p.account)).slice(0, c.max_digest_items).map((p) => {
    const kind = Object.keys(bank).find((k) => bank[k].topics.some((t) => p.topics.includes(t))) || "general", list = [...bank[kind].replies, ...bank.general.replies], replies = [];
    for (let i = 0, n = hash(p.id) % bank[kind].replies.length; i < list.length && replies.length < 2; i++) { const r = i < bank[kind].replies.length ? bank[kind].replies[(n + i) % bank[kind].replies.length] : list[i]; if (!used.has(r)) { used.add(r); replies.push(r); } }
    return { id: p.id, replies };
  });
}
/** What is kept of a post. A sensitive one keeps no words. */
export function keep(account, name, m, c = cfg) { const s = sensitive(m.caption, c); return { id: m.id, account, name, at: new Date(m.timestamp).toISOString(), permalink: m.permalink, sensitive: s, topics: s ? [] : topics(m.caption, c), snippet: s ? "" : m.caption.replace(/\s+/g, " ").trim().slice(0, 140), likes: m.like_count ?? null, comments: m.comments_count ?? null }; }
/** Seven days back, newest first; a post seen again replaces its old line. */
export const merge = (old, fresh, now) => [...new Map([...old, ...fresh].map((p) => [p.id, p])).values()].filter((p) => now - Date.parse(p.at) < 7 * 24 * H).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
const local = (t) => new Date(t).toLocaleString("sv-SE", { timeZone: studio.timezone }).replace(" ", "T").slice(0, 16);
/** On a memorial day or a holiday there is nothing to be witty about. */
export const quiet = (now) => cal.hard_blackout_windows.find((w) => /^\d/.test(w.from) && w.from <= local(now) && local(now) < w.to)?.why;
/** Actions keeps time in UTC, so it wakes at both the summer and the winter hour; only the first after each hour in the settings works. */
export const due = (updated, now, c = cfg) => { const t = local(now), last = c.hours.map((h) => `${t.slice(0, 10)}T${h}`).filter((h) => h <= t).at(-1); return !!last && (!updated || local(updated) < last); };

const hide = (s) => String(s).replaceAll(process.env.IG_TOKEN?.trim() || "\0", "***").replace(/EAA\w+/g, "***");
async function ask(what, params) {
  const r = await fetch(`${studio.graph_api}/${what}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${process.env.IG_TOKEN.trim()}` }, signal: AbortSignal.timeout(20000) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(hide(j.error?.message || `HTTP ${r.status}`).slice(0, 200)), { code: j.error?.code }); return j;
}
const me = async () => (await ask("me/assigned_instagram_accounts", { fields: "id,username" })).data.find((a) => a.username === studio.username).id;
const look = async (id, name) => (await ask(id, { fields: `business_discovery.username(${name}){username,name,media.limit(3){id,caption,permalink,timestamp,like_count,comments_count}}` })).business_discovery;

async function main() {
  const probe = (process.env.PROBE || "").split(",").map((s) => s.trim()).filter(Boolean), names = (probe.length ? probe : cfg.accounts).filter((s) => /^[\w.]{1,30}$/.test(s)), now = Date.now(), old = fs.existsSync(FEED) ? JSON.parse(fs.readFileSync(FEED, "utf8")) : { posts: [] };
  if (!probe.length && !cfg.enabled) return console.log("The radar is off in config/radar.json.");
  if (!probe.length && process.env.TIMED === "1" && !due(old.updated, now)) return console.log("Not the hour.");
  const id = await me(), fresh = [], failed = [];
  for (const n of names) {
    try { const a = await look(id, n), m = a.media?.data || []; fresh.push(...m.map((x) => keep(n, a.name || n, x))); console.log("ok  ", n, "|", a.name, "| last post", m.map((x) => x.timestamp).sort().at(-1)?.slice(0, 10) || "never"); }
    catch (e) { failed.push(n); console.log("skip", n, "|", e.code ?? "", e.message); if ([4, 17, 32, 190, 613].includes(e.code)) { console.log("::warning::Meta asked to stop for now, or the token does not work. The rest waits for the next run."); break; } }
  }
  if (probe.length) return; if (!fresh.length) return console.log("Nothing was read, the last feed stays.");
  const posts = merge(old.posts, fresh, now), why = quiet(now), top = why ? [] : digest(posts, now), count = {}; for (const p of posts) for (const t of p.topics) count[t] = (count[t] || 0) + 1;
  fs.writeFileSync(FEED, JSON.stringify({ updated: new Date(now).toISOString(), ...(why ? { quiet: why } : {}), read: names.length - failed.length, skipped: failed, pulse: Object.fromEntries(Object.entries(count).sort((a, b) => b[1] - a[1])), digest: top, posts }, null, 1) + "\n");
  console.log(`${posts.length} posts of the last 7 days, ${posts.filter((p) => p.sensitive).length} sensitive ones left out, ${top.length} to look at.`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main().catch((e) => console.log(`::warning::The radar did not run: ${hide(e.message)}`)); // always a green run: publishing does not depend on it
