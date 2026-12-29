// The only door to config/*.json for the JavaScript side.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(process.env.HAVRUTA_CONFIG && f.startsWith("config/") ? process.env.HAVRUTA_CONFIG : ROOT, f), "utf8")); // the tests bring their own settings, so changing ours never breaks them
const studio = read("config/studio.json"), truth = read("config/product_truth.json"), tracks = read("config/tracks.json"), themes = read("config/themes.json"), algo = read("config/algo.json"), calendar = read("config/calendar_moments.json"), registry = read("generators/registry.json");
const clips = fs.existsSync(path.join(ROOT, "assets/clips/index.json")) ? read("assets/clips/index.json") : {};
module.exports = { ROOT, read, studio, truth, tracks, themes, algo, calendar, registry, clips };
