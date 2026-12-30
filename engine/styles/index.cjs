// Every file here is a style pack (auto-registered). pick() chooses one for a story whose style is "auto".
const fs = require("node:fs");
const styles = Object.fromEntries(fs.readdirSync(__dirname).filter((f) => f.endsWith(".cjs") && f !== "index.cjs" && !f.startsWith("_")).sort().map((f) => [f.slice(0, -4), { id: f.slice(0, -4), ...require(`./${f}`) }]));
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** history: style ids of earlier reels, oldest first. 70% the best weighted, 30% the least tried; never a third in a row. */
function pick(slug, history = [], weights = {}) {
  const ids = Object.keys(styles), h = hash(slug), used = (id) => history.filter((x) => x === id).length;
  const third = history.length >= 2 && history.at(-1) === history.at(-2) ? history.at(-1) : null;
  const open = ids.filter((id) => id !== third);
  let pool;
  if (h % 10 < 3) pool = open.filter((id) => used(id) === Math.min(...open.map(used)));
  else { const best = Math.max(...open.map((id) => weights[id] ?? 1)); pool = open.filter((id) => (weights[id] ?? 1) >= best - 0.05); const few = Math.min(...pool.map(used)); pool = pool.filter((id) => used(id) <= few + 1); }
  return pool[h % pool.length];
}
module.exports = { styles, pick, hash };
