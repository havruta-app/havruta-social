const { vars, dots } = require("./_base.cjs");
const block = (a, b) => [a, b, "#fff27a", "#ff7ab6", "#5ef2ff"];
module.exports = {
  label: "פופ צבעוני", floor: "#1a0633", lights: "55",
  moods: { royal: block("#5b2bff", "#3a12b8"), night: block("#0057ff", "#2a11a6"), alarm: block("#ff2d55", "#a3003a"), gold: block("#ff7a00", "#c23b00"), win: block("#00a86b", "#006a55"), terminal: block("#7a00c2", "#3d0070") },
  css: vars({ lw: "1.75px", echo: ".9", ex: ".65px", on: "#ffffff", shade: "8px 9px 0 #14002b", sign: "linear-gradient(90deg,#fff27a,#ffffff,#8ff7ff)", ink: "#ffffff", art: "#fff27a", art2: "#8ff7ff", red: "#ffb3c6", green: "#b6ff6a", gold: "#fff27a", faint: "#ffffff88", plate: "#14002b", glow: "0px" }) +
    `.kplate-d{background:#fff27a!important;color:#14002b!important;border:7px solid #14002b;box-shadow:14px 16px 0 #14002b!important;border-radius:14px!important}`,
  deco: (tw, dur) => `<div style="position:absolute;left:-460px;top:-60px;width:2000px;height:2000px;border-radius:50%;opacity:.13;background:repeating-conic-gradient(#fff 0 9deg,transparent 9deg 24deg)"${tw([0, dur, { rotation: 0 }, { rotation: 60 }, "none"])}></div>` + dots("#14002b33", tw, dur, 34),
  sub: { color: "#ffffff", active: "#fff27a", stroke: "#14002b" }, sfx: { db: -16, swap: { whoosh: "send", click: "wa_pop" } },
};
