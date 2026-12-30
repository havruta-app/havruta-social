const { vars } = require("./_base.cjs");
const air = (a, b) => [a, b, "#9db8ff", "#ffe29a", "#b9e4d0"];
module.exports = {
  label: "בהיר ונקי", floor: "#e6ebf4", lights: "66",
  moods: { royal: air("#ffffff", "#eef2fb"), night: air("#f8f9fc", "#e9eef8"), alarm: air("#fff6f6", "#fde6e8"), gold: air("#fffaf0", "#fbefd2"), win: air("#f5fcf8", "#dff3e9"), terminal: air("#f6f8fa", "#e5eaf0") },
  css: vars({ lw: "1.5px", echo: "0", ex: "0px", on: "#0d1526", shade: "none", sign: "linear-gradient(90deg,#1d4ed8,#4338ca)", ink: "#0d1526", art: "#1d4ed8", art2: "#0d1526", red: "#dc2626", green: "#047857", gold: "#b7791f", faint: "#0d152633", plate: "#ffffff", glow: "0px", vig: "transparent" }) +
    `.kplate-d{background:#fff!important;color:#0d1526!important;box-shadow:0 24px 60px #1b2a5224!important;border-bottom:9px solid #1d4ed8}`,
  deco: (tw, dur) => `<div style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 268px,#0d152610 268px 270px)"></div><div style="position:absolute;left:80px;top:212px;width:160px;height:14px;background:#1d4ed8"${tw([0, dur, { x: 0 }, { x: 760 }, "none"])}></div>`,
  sub: { color: "#0d1526", active: "#1d4ed8", stroke: "#ffffff" }, sfx: { db: -22, swap: { hit: "click", glitch: "click", whoosh: "whoosh" } },
};
