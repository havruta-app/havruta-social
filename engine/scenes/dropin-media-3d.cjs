// A picture or a clip that was put in the story's media/ folder, on planes in depth. p: media "file", title, label
const { U, plate, tw, esc } = require("./common.cjs");
module.exports = { mood: "royal", sfx: [["whoosh", 0]], draw: (p, a, len) => {
  const src = `a/media/${esc(p.media)}`, video = /\.(mp4|webm|mov)$/i.test(p.media);
  const el = video ? `<video id="m${Math.round(a * 1000)}" class=clip muted playsinline src="${src}" data-start="${a}" data-duration="${len}" style="width:100%;height:100%;object-fit:cover"></video>` : `<img src="${src}" style="width:100%;height:100%;object-fit:cover"${tw([a, len, { scale: 1.02 }, { scale: 1.2 }, "none"])}>`;
  const plane = (inset, op, dz) => `<div style="position:absolute;left:${150 - inset}px;top:${390 - inset}px;width:${780 + inset * 2}px;height:${600 + inset * 2}px;border-radius:44px;border:4px solid #7CC4FA;opacity:${op}"${tw([a, len, { rotationY: 18, z: dz, transformPerspective: 1200 }, { rotationY: -18, z: dz }, "sine.inOut"])}></div>`;
  return plane(30, 0.25, -300) + plane(15, 0.5, -150) + `<div data-stage="media" style="position:absolute;left:150px;top:390px;width:780px;height:600px;border-radius:44px;overflow:hidden;box-shadow:0 60px 120px #000c,0 0 60px #7CC4FA66"${tw([a, len, { rotationY: 18, transformPerspective: 1200 }, { rotationY: -18 }, "sine.inOut"])}>${el}</div>` + (p.title ? plate(p.title, { y: 236, when: a }) : "") + (p.label ? plate(p.label, { y: 940, size: 52, when: a + 0.6 }) : "");
} };
