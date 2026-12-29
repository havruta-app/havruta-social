// node scripts/build_schema.mjs [--check]   Writes batch_spec.schema.json from config/, generators/registry.json and each template's spec.json.
// Run it after changing any of them. The self test fails when the schema is out of date.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
import { FORMULAS, FORBIDDEN } from "../algo/lint_copy.mjs";
const need = createRequire(import.meta.url), { ROOT, read, registry, tracks, clips } = need("../generators/shared/config.cjs");
export function build() {
  const T = Object.entries(registry.templates).filter(([, t]) => t.enabled), S = read("generators/shared/screens.json"), on = Object.entries(tracks.tracks).filter(([, t]) => t.enabled).map(([k]) => k);
  const names = Object.keys(S).filter((k) => k !== "_"), one = { exam: "\\d{1,3}:\\d{1,3}:\\d{1,3}", whatif: "\\d{1,3}" };
  const about = (o) => Object.entries(o).filter(([k]) => k !== "_").map(([k, v]) => `${k}: ${v.about}`).join(" | ");
  const item = {
    type: "object", additionalProperties: false,
    required: ["id", "type", "at", "track", "template", "theme_skin", "topic", "concept", "hook_type", "hook_formula", "cta_trigger", "source", "parent_id", "p"],
    properties: {
      id: { type: "string", pattern: "^g\\d+-[a-z0-9-]+$", description: "gGENERATION-short-name" }, type: { enum: ["reel", "carousel", "story"] },
      at: { type: "string", pattern: "^20\\d\\d-\\d\\d-\\d\\dT\\d\\d:\\d\\d$", description: "a slot from the brief, Israel time" },
      track: { enum: on, description: "the one next to the slot in the brief" }, template: { enum: T.map(([k]) => k), description: T.map(([k, t]) => `${k} (${t.type}): ${t.use_for}`).join(" | ") },
      theme_skin: { enum: [...new Set(T.flatMap(([, t]) => t.skins))], description: "one the template allows; vary it" }, audio_bed: { enum: [...new Set(T.flatMap(([, t]) => t.beds))], description: "reels only; leave out for the default" },
      topic: { type: "string", pattern: "^[a-z_]+$", description: "a topic of the track" }, concept: { type: "string", pattern: "^[a-z0-9_]+$", description: "the idea itself" },
      hook_type: { enum: ["question_debate", "panic_alert", "number_shock", "relatable_pov", "before_after", "myth_bust"] }, hook_formula: { enum: FORMULAS.filter((f) => !FORBIDDEN[f]) },
      cta_trigger: { enum: ["share_to_group", "comment_number", "save_for_finals", "tag_friend", "link_in_bio", "none"] }, source: { enum: ["mutation", "wildcard"] }, parent_id: { type: ["string", "null"], description: "a mutation names the winner it comes from" },
      moment: { type: "string", maxLength: 160, description: "only for a piece about a moment or a trend of the brief: its id, or the exact words of the trend" },
      caption: { type: "string", maxLength: 1000, description: "not for stories" }, p: { type: "object" },
    },
    allOf: [...T.map(([k, t]) => ({ if: { properties: { template: { const: k } } }, then: { properties: { type: { const: t.type }, theme_skin: { enum: t.skins }, ...(t.beds[0] === "none" ? { audio_bed: false } : { audio_bed: { enum: t.beds } }), p: { $ref: `#/$defs/${k}` } } } })), { if: { properties: { type: { enum: ["reel", "carousel"] } } }, then: { required: ["caption"] } }],
  };
  return {
    $comment: "Written by scripts/build_schema.mjs. The only thing a refill writes is batch_spec.json, in this shape. Plain Hebrew, no HTML; [[words]] get the marker of the skin.",
    type: "object", additionalProperties: false, required: ["generation", "items"],
    properties: { generation: { type: "integer", minimum: 1 }, learned: { type: "array", maxItems: 4, items: { type: "string" }, description: "English, up to 4 lines for learnings.md: what won, what was dropped, what this batch tests" }, drop: { type: "array", items: { type: "string" }, description: "ids of ready pieces to take out of the queue, when a new one takes the slot" }, items: { type: "array", minItems: 1, items: item } },
    $defs: {
      clip: { enum: Object.keys(clips), description: "A moving recording of the live site. Prefer it to a screen. " + about(clips) },
      screen: { type: "string", pattern: `^(?:${names.map((n) => n + (one[n] ? ":" + one[n] : "")).join("|")})$`, description: "A still screen, captured fresh. " + about(S) },
      icon: { enum: ["cap", "clock", "check", "warn", "chat", "file", "chart", "lock", "bell", "heart", "save", "share"] },
      ...Object.fromEntries(T.map(([k]) => [k, read(`generators/${k}/spec.json`)])),
    },
  };
}
export const text = () => JSON.stringify(build()) + "\n";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = path.join(ROOT, "batch_spec.schema.json"), now = text();
  if (process.argv.includes("--check")) { if (fs.readFileSync(f, "utf8") !== now) { console.error("batch_spec.schema.json is out of date: node scripts/build_schema.mjs"); process.exit(1); } } else { fs.writeFileSync(f, now); console.log(`batch_spec.schema.json: ${now.length} characters`); }
}
