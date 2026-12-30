const { vars, dots } = require("./_base.cjs");
const warm = (a, b) => [a, b, "#ffd66b", "#f2a07b", "#9ec9b0"];
module.exports = {
  label: "נייר ומרקר", floor: "#e9dfc8", lights: "55",
  moods: { royal: warm("#fbf5e6", "#f2e8d2"), night: warm("#f7f1e1", "#eee3cb"), alarm: warm("#fbe9e2", "#f3d6c8"), gold: warm("#fdf1d0", "#f4e2b0"), win: warm("#eef5e4", "#dcebd2"), terminal: warm("#f0ede0", "#e2ddc8") },
  css: vars({ lw: "1px", echo: ".28", ex: ".55px", on: "#211c14", shade: "none", sign: "linear-gradient(90deg,#1f6f5c,#1f4e9c,#7a3d99)", ink: "#211c14", art: "#1f4e9c", art2: "#1f6f5c", red: "#c0392b", green: "#1f6f5c", gold: "#b97d00", faint: "#211c1455", plate: "#fffdf6", glow: "0px", vig: "transparent" }) +
    `.kplate-d{background:linear-gradient(transparent 56%,#ffd83d 56%,#ffd83d 92%,transparent 92%)!important;color:#211c14!important;box-shadow:none!important;border-radius:6px!important}.ksub div{font-family:Plex,Rubik;font-weight:700}`,
  deco: (tw, dur) => `<div style="position:absolute;inset:0;opacity:.5;background:repeating-linear-gradient(0deg,transparent 0 63px,#1f4e9c22 63px 66px)"></div><div style="position:absolute;top:0;bottom:0;right:96px;width:4px;background:#c0392b44"></div>` + dots("#211c1414", tw, dur, 38),
  sub: { color: "#211c14", active: "#c0392b", stroke: "#fffaec" }, sfx: { db: -21, swap: { whoosh: "send", hit: "key", chime: "chime", glitch: "key" } },
};
