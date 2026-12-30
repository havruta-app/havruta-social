const { vars } = require("./_base.cjs");
const dark = (a, l) => [a, "#05070b", l, "#0f766e", "#1e293b"];
module.exports = {
  label: "מסך בקרה", floor: "#020306", lights: "66",
  moods: { royal: dark("#0c1424", "#10b981"), night: dark("#0b0f17", "#0ea5e9"), alarm: dark("#22070c", "#ef4444"), gold: dark("#1f1605", "#f59e0b"), win: dark("#04201a", "#10b981"), terminal: dark("#03170f", "#22c55e") },
  css: vars({ lw: ".85px", echo: ".5", ex: ".3px", on: "#e8fff5", shade: "0 0 36px #10b98166", sign: "linear-gradient(90deg,#34d399,#fbbf24,#fb7185)", ink: "#d7fbe9", art: "#34d399", art2: "#fbbf24", red: "#fb4b63", green: "#34d399", gold: "#fbbf24", faint: "#34d39955", plate: "#07120f", glow: "22px" }) +
    `.kplate-d{background:#07120fee!important;color:#d7fbe9!important;border:3px solid #34d399;border-radius:6px!important}`,
  deco: (tw, dur) => `<div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 5px,#ffffff0a 5px 7px)"></div><div style="position:absolute;inset:0;background:linear-gradient(90deg,#34d39912 1px,transparent 1px) 0 0/90px 90px,linear-gradient(#34d39912 1px,transparent 1px) 0 0/90px 90px"></div><div style="position:absolute;left:0;top:-200px;width:1080px;height:200px;background:linear-gradient(transparent,#34d39926)"${tw([0, dur, { y: 0 }, { y: 2300 * Math.ceil(dur / 6) }, "none"])}></div>` +
    [[40, 180, "6px 0 0 6px"], [960, 180, "6px 6px 0 0"], [40, 1500, "0 0 6px 6px"], [960, 1500, "0 6px 6px 0"]].map(([x, y, w]) => `<i style="position:absolute;left:${x}px;top:${y}px;width:80px;height:80px;border-style:solid;border-color:#34d399;border-width:${w}"></i>`).join(""),
  sub: { color: "#e8fff5", active: "#fbbf24", stroke: "#020306" }, sfx: { db: -18, swap: { chime: "tick", whoosh: "glitch", hit: "riser" } },
};
