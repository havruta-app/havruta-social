const { vars, dots } = require("./_base.cjs");
module.exports = {
  label: "נייבי תלת־ממד", floor: "#0a1028", lights: "bb",
  moods: { royal: ["#1d3f9e", "#41209a", "#22d3ee", "#a855f7", "#F5C431"], night: ["#163a8c", "#101c4a", "#2dd4bf", "#6d28d9", "#d99a1f"], alarm: ["#b0112e", "#4a0716", "#ff5a6e", "#c2185b", "#f97316"], gold: ["#a8660a", "#5a2a06", "#fbbf24", "#ea580c", "#facc15"], win: ["#0f8f6e", "#0b4a58", "#34d399", "#0ea5e9", "#a3e635"], terminal: ["#04261c", "#02130e", "#22c55e", "#0e7490", "#65a30d"] },
  css: vars({ lw: "1.15px", echo: ".32", ex: ".4px", on: "#ffffff", shade: "0 8px 40px #000c", sign: "linear-gradient(90deg,#8CE0B0,#7CC4FA,#B79CED)", ink: "#f4f7ff", art: "#F5C431", art2: "#7CC4FA", red: "#ff5a6e", green: "#34d399", gold: "#F5C431", faint: "#ffffff55", plate: "#101b33", glow: "14px" }),
  deco: (tw, dur) => `<div class=kray${tw([0, dur, { x: -90 }, { x: 90 }, "none"])}></div>` + dots("#ffffff2b", tw, dur),
  sub: { color: "#ffffff", active: "#F5C431", stroke: "#060b16" }, sfx: { db: -18, swap: {} },
};
