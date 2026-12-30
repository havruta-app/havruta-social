// What a pack sets. vars: the colours of text on the background and of the line art.
const vars = (v) => `:root{${Object.entries(v).map(([k, x]) => `--${k}:${x}`).join(";")}}`;
const dots = (color, tw, dur, size = 54) => `<div style="position:absolute;inset:-160px;background-image:radial-gradient(${color} 2.5px,transparent 3px);background-size:${size}px ${size}px"${tw([0, dur, { x: 0, y: 0 }, { x: size, y: size * 3 }, "none"])}></div>`;
module.exports = { vars, dots };
