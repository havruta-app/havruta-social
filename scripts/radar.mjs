// Reads the last posts of public campus pages through Meta's official business_discovery. Never writes to Instagram.
import fs from "node:fs";
const studio = JSON.parse(fs.readFileSync(new URL("../config/studio.json", import.meta.url)));
const hide = (s) => String(s).replaceAll(process.env.IG_TOKEN?.trim() || "\0", "***").replace(/EAA\w+/g, "***");
export async function ask(path, params) {
  const r = await fetch(`${studio.graph_api}/${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${process.env.IG_TOKEN.trim()}` }, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(hide(j.error?.message || `HTTP ${r.status}`)), { code: j.error?.code, sub: j.error?.error_subcode, status: r.status }); return j;
}
export async function me() { const j = await ask("me/assigned_instagram_accounts", { fields: "id,username" }); return j.data.find((a) => a.username === studio.username).id; }
export const look = (id, name, n = 3) => ask(id, { fields: `business_discovery.username(${name}){username,name,media.limit(${n}){id,caption,permalink,timestamp,like_count,comments_count}}` }).then((j) => j.business_discovery);
if (process.env.PROBE) {
  const id = await me();
  for (const name of process.env.PROBE.split(",").map((s) => s.trim()).filter((s) => /^[\w.]{1,30}$/.test(s))) {
    try { const a = await look(id, name), m = a.media?.data || []; console.log("OK  ", name, "|", a.name, "|", m.length, "posts, last", m.map((x) => x.timestamp).sort().at(-1)?.slice(0, 10) || "never"); }
    catch (e) { console.log("FAIL", name, "| code", e.code, "sub", e.sub, "|", e.message.slice(0, 220)); }
  }
}
