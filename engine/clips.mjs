// stories/clip-map.json is the only place that says which screen of Havruta a story shows. No guessing: a story that is not there fails.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
export function clipMap(root = ROOT) { return JSON.parse(fs.readFileSync(path.join(root, "stories/clip-map.json"), "utf8")); }
export function entry(slug, root = ROOT) {
  const e = clipMap(root)[slug];
  if (!e?.clip_id) throw new Error(`"${slug}" has no clip in stories/clip-map.json: add {"feature": "..", "clip_id": "clip_.."} (the list: npm run clips:record -- --list)`);
  return e;
}
/** The story with its screens taken from the map: the first app scene shows clip_id, the next ones `also`. */
export function withClips(slug, story, root = ROOT) {
  const e = entry(slug, root), ids = [e.clip_id, ...(e.also || [])], s = structuredClone(story);
  let i = 0;
  for (const x of s.scenes) if (x.clip || x.type === "havruta-3d-device-reveal") x.clip = ids[Math.min(i++, ids.length - 1)];
  if (!i) throw new Error(`"${slug}" has no scene that shows the app`);
  return s;
}
