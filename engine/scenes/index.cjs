const NAMES = ["3d-era-portal", "3d-flying-cards", "kinetic-counter-crash", "ui-chaos-simulator", "terminal-alarm-stage", "spotlight-reveal", "grid-order-snap", "split-laser-wipe", "editorial-prop-3d", "focus-lock-vignette", "dropin-media-3d", "havruta-3d-device-reveal", "punch", "end-card", "duo-dialogue"];
module.exports = Object.fromEntries(NAMES.map((n) => [n, require(`./${n}.cjs`)]));
