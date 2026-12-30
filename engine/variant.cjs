// The autopilot's choices laid over a story: pace, how it opens, which mascot. story.json on disk is not changed.
const HOOKS = ["editorial-prop-3d", "punch", "3d-era-portal"];
const MASCOTS = ["none", "gold", "blue", "both"];
const GENERAL = ["clip_what_if", "clip_quota", "clip_course_files", "clip_flashcards"];
const words = (s) => String(s).split(/\s+/).filter((w) => /[0-9a-zא-ת]/i.test(w));
const year = (s) => /(?<!\d)(1[0-9]{3}|20[0-4]\d)(?!\d)/.exec(s)?.[1];

/** The ways this story can open. A hand-made story keeps its own scenes. */
function hooks(story) {
  if (!story.director) return [story.hook_archetype || story.scenes[0].type];
  return HOOKS.filter((h) => h !== "3d-era-portal" || year(story.chapters[0]?.text));
}
function opening(story, hook) {
  const first = story.scenes[0], title = String(story.title || first.title || "").replace(/["'„”]/g, "");
  if (hook === "punch") {
    const w = words(title).slice(0, 6), cut = Math.ceil(w.length / 2);
    const lines = [w.slice(0, cut).join(" "), w.slice(cut).join(" ")].filter(Boolean);
    const size = Math.max(84, Math.min(150, Math.floor(1500 / Math.max(...lines.map((l) => l.length)))));
    return { type: "punch", lines: lines.map((t, i) => ({ t, size, color: i ? "GOLD" : "WHITE" })) };
  }
  if (hook === "3d-era-portal") return { type: "3d-era-portal", year: year(story.chapters[0].text), title: first.title };
  return first;
}
function variant(story, { tempo, hook, mascot, clip } = {}) {
  const s = structuredClone(story);
  if (clip) for (const x of s.scenes) if (x.any_clip) x.clip = clip;
  if (tempo) s.tempo = tempo;
  if (hook && s.director && hooks(s).includes(hook)) { s.scenes[0] = opening(s, hook); s.hook_archetype = hook; }
  if (mascot && s.director) {
    // one visit, on a middle scene: never on the hook, the app or the end card
    const open = s.scenes.map((x, i) => i).filter((i) => i > 0 && !["havruta-3d-device-reveal", "end-card"].includes(s.scenes[i].type));
    s.scenes.forEach((x) => delete x.mascot);
    if (mascot !== "none" && open.length) s.scenes[open[Math.floor(open.length / 2)]].mascot = { who: mascot };
    s.mascot = mascot;
  }
  return s;
}
module.exports = { variant, hooks, MASCOTS, GENERAL };
