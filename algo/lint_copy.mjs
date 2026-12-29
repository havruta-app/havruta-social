// Copy gate, no model involved. node algo/lint_copy.mjs batch_spec.json   (render_batch.mjs runs it before every render)
// Hook checks: our own Hebrew version of ideas from Jakeschincariol/instagram-agent-skill (MIT) and blader/humanizer (MIT).
import fs from "node:fs";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const { truth } = createRequire(import.meta.url)("../generators/shared/config.cjs"); // what is allowed: config/product_truth.json
export const FORMULAS = ["cost_confession", "negative_command", "nobody_tells_you", "replacement", "time_collapse", "receipt", "wrong_right", "insider_leak", "steal", "if_this", "numbered_favourite", "objection", "before_after", "callout", "flop_record", "verbatim_question", "head_to_head", "cold_open_demo", "deadline", "permission", "mid_sentence", "contrarian_flip", "statistic", "reveal", "someone_elses_result", "superlative"];
export const FORBIDDEN = { statistic: "needs a source we do not have", someone_elses_result: "that is a testimonial", insider_leak: "made-up authority", superlative: "hype", cost_confession: "a made-up personal story" };
const W = (s) => new RegExp(`(?<![א-ת])(?:[ובלמהשכ]{0,3})(?:${s})(?![א-ת])`);
const TOPIC = W("מועד|מבחן|מבחנים|המבחן|ציון|ציונים|הציון|הסופי|סופי|ממוצע|הממוצע|נ״ז|תרגיל|תרגילים|הגשה|הגשתם|הגשות|להגיש|מגן|תקף|פקטור|סילבוס|קורס|קורסים|סמסטר|הסמסטר|מילואים|ממילואים|סיכום|סיכומים|מודל|אקסל|הרצאה|תרגול|בוחן|נוסחאות|מחברת|מרצה|מתרגל|תואר|סטודנט|סטודנטים|ללמוד|לומדים|למדתי|לימוד|חומר|החומר");
const UNIT = /\d{1,2}:\d{2}|\d+\s*(?:%|דקות|שעות|ימים|נ״ז|נקודות|קבצים|הרצאות)|קיבלת\S*\s+\d{2,3}/;
const STAKES = W("לא|בלי|אבל|רק|נכשל\\S*|נשאר\\S*|מחר|הלילה|אפס|איך|כמה|למה|מה|מי|איזה|מאיזה|איפה|ירד\\S*|פספס\\S*|פג|סיכון|מלכודות|אחרון|עוד|שוב|מישהו|אל") , TENSE = /[?!]|״/;
const WEAK = /^(?:היי|הי|שלום|אהלן|אז |ובכן|היום|בסרטון|בפוסט|ברוכים|רוצים לדעת|הידעתם|ידעתם ש|הנה|חברים|סטודנטים יקרים|טיפים|כמה טיפים|בואו)/;
const SLOP = [[/לא רק [^.!?]{2,60}(?:אלא|כי אם) (?:גם|אף)/, "״לא רק X אלא גם Y״"], [/(?:^|[.!?\n] ?)זה לא [^.!?\n]{2,45}[.,] ?זה /, "״זה לא X. זה Y״"], [/מהפכני|פורץ דרך|חדשני|מתקדם ביותר|הבא של|משנה את הכללים|משנה משחק|גיים.?צ׳יינג׳ר/, "hype"], [/בעידן|בעולם של היום|בעולם המודרני|בימינו/, "essay opening"], [/הטוב ביותר|הכי טוב|הכי מתקדם|מספר 1 בישראל|מושלמת? עבורכ|חוויי?ה? (?:ייחודית|חלקה)|פתרון (?:מושלם|מקיף)|בלחיצת כפתור|ללא מאמץ|בקלות ובמהירות/, "sales talk"], [/חשוב לציין|יש לציין|ראוי לציין|בסופו של יום|לסיכום|כמו כן|יתרה מכך|זאת ועוד|חשוב לזכור/, "filler"], [/ממנפ|לרתום את|למקסם|להעצים|מעצים|אקוסיסטם|מסע הלימוד|לשדרג את ה/, "buzzword"], [/—/, "long dash"], [/מצטער|כמודל שפה|אשמח לעזור/, "chat leftovers"]];
const CLAIMS = [[/בפיתוח|עומד לצאת/, "only what is live today"], [/מוודל|moodle/i, "write מודל"], [/אתר רשמי|אפליקציה רשמית|בשיתוף (?:הטכניון|אוניברסיט)|מטעם ה/, "nothing official"], [/\d[\d,]*\+? (?:משתמשים|הורדות)|אלפי סטודנטים|כבר משתמשים|\d+% מהסטודנטים|ביקורות|דירוג \d/, "no user numbers, ratings or statistics"], [/תוך (?:\d+ )?(?:דקה|דקות|שניות|שנייה)|ב-?\d+ (?:דקות|שניות) (?:אתם|ואתם|וזהו)/, "no time promises"], [/מובטח|מבטיחים|תעברו בטוח|100% הצלחה/, "no promises"], [/https?:|www\./, "links do not work in captions"]];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\uFE0F]/gu, HIDDEN = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00A0\u2000-\u200A\u202F\u{E0000}-\u{E007F}]/u;

export const strings = (v) => typeof v === "string" ? (/^(?:good|bad|plain)$/.test(v) ? [] : [v]) : v && typeof v === "object" ? Object.entries(v).filter(([k]) => !["kind", "screen", "app", "source", "clip", "wallpaper", "icon", "clock", "time"].includes(k)).flatMap(([, x]) => strings(x)) : [];
const plain = (s) => s.replace(/\[\[|\]\]/g, "");
/** What the viewer reads first. */
export const hookOf = ({ template: t, p }) => plain({ whatsapp_drama: () => `${p.hook} ${p.msgs[0].text}`.split(/\s+/).slice(0, Math.max(9, p.hook.split(/\s+/).length)).join(" "), live_calculator_twist: () => p.question, notification_panic: () => `${p.hook} ${p.alerts[0].title}`, debate_math_shock: () => `${p.beats[0].big} ${p.beats[0].small || ""}`, chaos_vs_calm: () => p.hook, editorial_guide: () => p.slides[0].title, story: () => `${p.title} ${p.kicker}` }[t]?.() ?? p.hook ?? "").trim();
export function hookScore(h) {
  const n = h.split(/\s+/).length, front = h.split(/\s+/).slice(0, 5).join(" ");
  const s = { length: n >= 2 && n <= 9 ? 100 : n > 9 ? Math.max(0, 100 - (n - 9) * 15) : 40, concrete: (TOPIC.test(h) ? 60 : 0) + (UNIT.test(h) ? 60 : /\d/.test(h) ? 25 : 0), stakes: (STAKES.test(h) ? 70 : 10) + (TENSE.test(h) ? 30 : 0), front: TOPIC.test(front) || UNIT.test(front) || STAKES.test(front) ? 100 : 40 };
  for (const k in s) s[k] = Math.min(100, s[k]);
  const v = Object.values(s); return { score: Math.round(v.reduce((a, b) => a + b) / v.length * 0.6 + Math.min(...v) * 0.4), parts: s };
}
/** The features a piece shows, by its clips and screens. */
export function features(x) {
  const shown = new Set(); JSON.stringify(x.p, (k, v) => { if ((k === "clip" || k === "screen") && typeof v === "string") shown.add(v.split(":")[0]); return v; });
  const F = Object.entries(truth.allowed_features); return [...shown].map((s) => F.find(([, f]) => f.shows.includes(s))?.[0] || `?${s}`).filter((f, i, a) => a.indexOf(f) === i);
}
/** Truth only, for words a person wrote or said (voice_story): banned claims, unverified things, the spelling of מודל. Style is Dor's. */
export function claims(text) {
  const bad = [], t = String(text || "");
  for (const [re, why] of CLAIMS) { const m = t.match(re); if (m) bad.push(`${why}: ${m[0].trim()}`); }
  for (const { words, why } of truth.banned_claims) for (const w of words) if (t.toLowerCase().includes(w.toLowerCase())) bad.push(`banned: ${w} (${why})`);
  return bad;
}
export function lint(x) {
  const bad = [], pic = strings(x.p), cap = x.caption || "", all = [...pic, cap].join("\n"), h = hookOf(x), first = cap.split("\n")[0];
  if (!FORMULAS.includes(x.hook_formula)) bad.push(`hook_formula must be one of: ${FORMULAS.join(", ")}`); else if (FORBIDDEN[x.hook_formula]) bad.push(`hook_formula ${x.hook_formula}: ${FORBIDDEN[x.hook_formula]}`);
  const s = hookScore(h);
  if (WEAK.test(h)) bad.push(`weak opening: ${h}`);
  if (x.type !== "story" && !s.parts.concrete) bad.push(`vague hook, needs a grade, credits, an hour, an exam sitting or a real student pain: ${h}`);
  else if (x.type !== "story" && s.score < 50) bad.push(`weak hook (${s.score}/100 ${JSON.stringify(s.parts)}): ${h}`);
  if (x.type !== "story") {
    const seen = cap.slice(0, 125);
    if (first.length > 125) bad.push(`the first line (${first.length}) is cut before "more": keep it under 125`);
    if (WEAK.test(first)) bad.push(`weak caption opening: ${first}`);
    if (!TOPIC.test(seen) && !UNIT.test(seen)) bad.push("the first 125 characters of the caption say nothing concrete");
    if (/#/.test(first)) bad.push("hashtag in the first line");
    if ((cap.match(/#\S+/g) || []).length > truth.max_hashtags) bad.push(`more than ${truth.max_hashtags} hashtags`);
    if (!cap.includes("בביו")) bad.push("the caption needs a call to action with ״בביו״");
    if ((cap.match(EMOJI) || []).length > truth.max_emoji) bad.push(`more than ${truth.max_emoji} emoji`);
    // Whoever says what the app does with Moodle also says where the connection was checked.
    if ((/(?:מהמודל|במודל|למודל)/.test(all) || features(x).some((f) => truth.allowed_features[f]?.moodle)) && !truth.moodle_line_needs.every((w) => cap.includes(w))) bad.push(`mentions Moodle or shows a screen that needs it: the caption must say where the connection was checked: ${truth.moodle_line}`);
  }
  if (pic.join("").match(EMOJI)) bad.push("emoji inside a picture");
  if (HIDDEN.test(all)) bad.push("invisible character");
  if (/<|&\w+;/.test(all)) bad.push("no HTML in the spec");
  for (const [re, why] of [...SLOP, ...CLAIMS]) { const m = all.match(re); if (m) bad.push(`${why}: ${m[0].trim()}`); }
  for (const f of features(x)) {
    const t = truth.allowed_features[f];
    if (!t) { bad.push(`no feature in config/product_truth.json shows ${f.slice(1)}`); continue; }
    if (t.status === "dev" && !all.includes(truth.next_version_line)) bad.push(`${f} is not on the live site yet: say ״${truth.next_version_line}״`);
    if (!["live", "dev"].includes(t.status)) bad.push(`${f} is switched off in config/product_truth.json`);
    if (t.needs && !all.includes(t.needs)) bad.push(`${f}: say ״${t.needs}״`);
  }
  for (const { words, why } of truth.banned_claims) for (const w of words) if (all.toLowerCase().includes(w.toLowerCase())) bad.push(`banned: ${w} (${why})`);
  for (const w of truth.banned_ai_cliches) if (all.includes(w)) bad.push(`cliché: ${w}`);
  if (/(?:AI|בינה מלאכותית|בוחן אוטומטי)/.test(all) && !/מפתח/.test(all)) bad.push("AI needs the student's own key: say so");
  if (x.template === "whatsapp_drama" && x.p.msgs.some((m) => /חברותא/.test(m.text))) bad.push("nobody in a made-up chat recommends Havruta");
  if (!/[א-ת]/.test(h) || !/[א-ת]/.test(x.type === "story" ? h : cap)) bad.push("no Hebrew");
  return bad;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const spec = JSON.parse(fs.readFileSync(process.argv[2] || "batch_spec.json")); let n = 0;
  for (const x of spec.items) { const b = lint(x); n += b.length; console.log(b.length ? "REJECT" : "ok    ", x.id, hookScore(hookOf(x)).score, "|", hookOf(x), ...b.map((m) => `\n        ${m}`)); }
  process.exitCode = n ? 1 : 0;
}
