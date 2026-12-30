// The words of a beat → one of the 100 drawings in dictionary.json. Rules only, no AI.
// In one reel a drawing never returns, and two beats in a row never move the same way.
import fs from "node:fs";
import path from "node:path";

export const dictionary = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "dictionary.json"), "utf8"));
export const PRESETS = ["draw-float", "slam-bounce", "shake-alarm", "orbit-tilt-3d", "laser-scan", "pulse-glow", "fly-across", "flip-reveal"];
// what may stand in when the words name nothing
const PLAIN = new Set("exam-sheet notebook brain magnifier heavy-book highlighter flashcards lightbulb hourglass focus-target coffee calendar deadline pdf-stack campus browser laptop gpa-gauge chart-up balance-scale group-friends comment-bubble check-done arrow-shift".split(" "));
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const clean = (s) => String(s).replace(/[״"׳'’־]/g, (c) => (c === "־" ? " " : "")).toLowerCase();

// Hebrew glues "and, the, in, to, from, that, like" to the front of a word, and endings to its back
const patterns = dictionary.map((e) => [...e.keywords_he, ...e.keywords_en].map((k) => {
  const w = clean(k), he = /[א-ת]/.test(w), tail = he && w.length > 3 ? "[א-ת]{0,2}" : "";
  const edge = he ? "א-ת" : "a-z0-9";
  return [new RegExp(`(^|[^${edge}])${he ? "[ובהלמשכד]{0,3}" : ""}${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${tail}(?![${edge}])`, "g"), w.length];
}));
/** How well each drawing fits the words: longer and repeated words count more; our own hero drawings win a tie. */
export function score(text) {
  const t = clean(text);
  return dictionary.map((e, i) => {
    const s = patterns[i].reduce((sum, [re, len]) => sum + (t.match(re)?.length || 0) * len, 0);
    return { e, s: s && s + (e.iconSource.startsWith("custom:") ? 1.5 : 0) };
  }).filter((x) => x.s).sort((a, b) => b.s - a.s);
}

/** One reel's picker. story: all of its words, for the fallback category. */
export function picker(slug, story) {
  const total = {};
  for (const { e, s } of score(story)) total[e.category] = (total[e.category] || 0) + s;
  const themes = Object.keys(total).sort((a, b) => total[b] - total[a]);
  const used = new Set(), moves = [];
  return (text) => {
    let e = score(text).find((x) => !used.has(x.e.id))?.e, fallback = !e;
    // no word names a drawing: a plain student one, from the story's own themes first (never a random ship or car)
    for (const c of e ? [] : [...themes, "study", "focus", "chaos", "grades", "social"]) {
      const left = dictionary.filter((x) => x.category === c && PLAIN.has(x.id) && !used.has(x.id));
      if (left.length) { e = left[hash(slug + used.size) % left.length]; break; }
    }
    used.add(e.id);
    const count = (p) => moves.filter((m) => m === p).length;
    const rest = PRESETS.filter((p) => p !== moves.at(-1)).sort((a, b) => count(a) - count(b) || hash(e.id + a) - hash(e.id + b));
    const motion = e.motionPreset !== moves.at(-1) && count(e.motionPreset) <= count(rest[0]) ? e.motionPreset : rest[0];
    moves.push(motion);
    return { visual: e.id, motion, ...(fallback ? { fallback: true } : {}) };
  };
}
