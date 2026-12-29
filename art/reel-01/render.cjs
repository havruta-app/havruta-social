// node art/reel-01/render.cjs DIR : scene_*.svg -> scene_*.png (1080x1920)
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
(async () => {
  const d = path.resolve(process.argv[2]), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const n of [1, 2, 3]) { await p.setContent(`<style>body{margin:0}</style>${fs.readFileSync(`${d}/scene_${n}.svg`, "utf8")}`); await p.screenshot({ path: `${d}/scene_${n}.png` }); }
  await b.close();
})();
