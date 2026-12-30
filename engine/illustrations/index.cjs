// Every file here that draws (name → (start, length) → SVG in a 1024x800 board) is in the library.
const fs = require("node:fs");
const all = Object.assign({}, ...fs.readdirSync(__dirname).filter((f) => f.endsWith(".cjs") && !["index.cjs", "draw.cjs"].includes(f)).sort().map((f) => require(`./${f}`)));
const OLD = { car: "car-supercar", tablet: "clay-tablet", clock: "alarm-clock", balloon: "balloon-chair", ring: "trophy-medal" };
/** The drawing on its board, floating and turning a little in depth. */
function art(name, t, len, { x = 90, y = 320, w = 900 } = {}) {
  const f = all[OLD[name] || name];
  if (!f) throw new Error(`no illustration "${name}"`);
  const { tw } = require("../ui.cjs");
  return `<div data-stage="drawing" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${Math.round((w * 800) / 1024)}px"${tw([t, 0.6, { rotationY: -55, z: -500, transformPerspective: 1200, scale: 0.7 }, { rotationY: -12, z: 0, scale: 1 }, "expo.out"], [t + 0.6, Math.max(0.5, len - 0.6), { rotationY: -12, y: 0 }, { rotationY: 13, y: -18 }, "sine.inOut"])}><svg width="100%" height="100%" viewBox="0 0 1024 800" style="overflow:visible">${f(t, len)}</svg></div>`;
}
module.exports = { art, names: Object.keys(all) };
