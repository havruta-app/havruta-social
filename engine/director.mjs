// No story.json yet: build one from script.md, by rules. No AI, no tokens. What did well before (insights/weights.json) is preferred.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return d; } };
const words = (s) => s.split(/\s+/).filter((w) => /[0-9a-zא-ת]/i.test(w));
const short = (s, n = 4) => words(s).slice(0, n).join(" ").replace(/[,.:;!?"'—„”]+$/, "");
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// words of the script → the screen that shows them; all that match are candidates, the weights pick among them
const RULES = [
  ["3d-era-portal", /(?<!\d)(1[0-9]{3}|20[0-4]\d)(?!\d)/, (s, m) => ({ year: m[1], label: short(s, 3) })],
  ["ui-chaos-simulator", /וואטסאפ|בקבוצה|הודעות/, (s) => ({ kind: "chat", lines: phrases(s, 4) })],
  ["ui-chaos-simulator", /מודל|אתר הקורס|מתנתק|זרק אותי/, (s) => ({ kind: "session", title: short(s, 3) })],
  ["ui-chaos-simulator", /אקסל|גיליון/, (s) => ({ kind: "excel", title: short(s, 3) })],
  ["ui-chaos-simulator", /מייל|אאוטלוק|תיבה/, (s) => ({ kind: "inbox", title: short(s, 3), lines: phrases(s, 5) })],
  ["terminal-alarm-stage", /מחשב|שגיאה|אזעקה|חללית|מחקר|נאס״א|אפולו/, (s, m) => ({ title: short(s, 3), code: (s.match(/\d{3,4}/) || ["!"])[0], lines: phrases(s, 3) })],
  ["spotlight-reveal", /סוד|תרמית|הונאה|גילו|מתחת|אף אחד לא/, (s) => ({ title: short(s, 3), items: phrases(s, 3) })],
  ["grid-order-snap", /סדר|עמודות|טבלה|לוח|מסודר/, (s) => ({ title: short(s, 4) })],
  ["split-laser-wipe", /^(אז |אבל )?במקום/, (s) => ({ title: "במקום זה", bad: [short(s, 4)], good: phrases(s.replace(/^.*?[,—]/, ""), 3) })],
  ["3d-flying-cards", /PDF|קבצים|דפים|סיכומים|טאבים|מצגות|מסמכים/, (s) => ({ title: short(s, 4), cards: phrases(s, 4) })],
  ["focus-lock-vignette", /ריכוז|שקט|טיימר|פומודורו|להתרכז/, (s) => ({ title: short(s, 4) })],
  ["kinetic-counter-crash", /(?<![\d־-])(\d[\d,]*)\s*(%|אחוז|שעות|דקות|שניות|ש״ח|שקל|דולר|מיליון|נ״ז)?/, (s, m) => ({ title: short(s, 3), from: 0, to: +m[1].replace(/,/g, ""), post: m[2] || "", gauge: true })],
  ["editorial-prop-3d", /מכונית|טרקטור|לוח חימר|כדור הארץ|בלון|בית|שעון|ספר/, (s, m) => ({ title: short(s, 4), prop: { מכונית: "car", טרקטור: "tractor", "לוח חימר": "tablet", "כדור הארץ": "globe", בלון: "balloon", בית: "house", שעון: "clock", ספר: "book" }[m[0]] })],
];
const phrases = (s, n) => s.split(/[,.:;!?—]+/).map((x) => short(x, 4)).filter((x) => x.length > 2).slice(0, n);
const CLIPS = [[/ZIP|קבצי|PDF/i, "clip_course_files"], [/מה אם|ממוצע|מועד ב/, "clip_what_if"], [/מחשבון|ציון מבחן|כמה צריך/, "clip_exam_grade"], [/נוסחאות/, "clip_cheat_sheet"], [/כרטיסיות|חזרה/, "clip_flashcards"], [/מילואים/, "clip_miluim"], [/חדר|פומודורו/, "clip_study_room"], [/לוח משותף/, "clip_board"], [/מערכת שעות|מערכת הזמנים/, "clip_timetable"], [/מה השתנה|שינויים/, "clip_moodle_diff"], [/שעות פנויות|זמן משותף/, "clip_free"], [/קוויז|קישור|שיתוף/, "clip_share_link"], [/הגשות|מטלות|מכסה/, "clip_quota"]];

export function parseScript(md) {
  const lines = md.split(/\r?\n/), title = (lines.find((l) => l.startsWith("#")) || "").replace(/^#+\s*(ריל\s*\d+\s*:)?\s*/, "").trim();
  const clipNote = (lines.find((l) => /^קליפ סיום/.test(l.trim())) || "").replace(/^.*?:/, "").trim();
  const paragraphs = md.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter((p) => p && !p.startsWith("#") && !/^קליפ סיום/.test(p));
  return { title, clipNote, paragraphs };
}

export function direct(slug, md) {
  const { title, clipNote, paragraphs } = parseScript(md), w = read("insights/weights.json", { scene: {}, tempo: 1, palette: {} });
  if (!paragraphs.length) throw new Error("script.md has no text");
  const sentences = paragraphs.join(" ").split(/(?<=[.?!])\s+|\s*—\s*/).map((s) => s.trim()).filter((s) => words(s).length);
  for (let i = sentences.length - 1; i > 0; i--) if (words(sentences[i]).length < 3) sentences.splice(i - 1, 2, `${sentences[i - 1]} ${sentences[i]}`);
  const product = sentences.findIndex((s) => s.includes("חברותא"));
  const reveal = product > 0 ? product : sentences.length - 1;
  const scenes = [{ type: "punch", lines: phrases(title, 2).map((t, i) => ({ t, color: i ? "SIGN" : "WHITE", size: 130 })), sfx: true }];
  const used = {};
  let fallbacks = 0;
  sentences.forEach((s, i) => {
    if (i === 0 || i >= reveal) return;
    const found = RULES.filter(([, re]) => re.test(s)).map(([type, re, make]) => ({ type, ...make(s, s.match(re)), score: (w.scene[type] ?? 1) / (1 + (used[type] || 0)) }));
    found.sort((a, b) => b.score - a.score);
    // one time in five take the second choice, so that the learning keeps testing
    // nothing in the words points to a picture: take turns, so that a reel is never a row of the same screen
    const two = phrases(s, 3), prop = ["ring", "globe", "chip", "clock", "book"][hash(slug + i) % 5];
    const turns = [
      { type: "punch", lines: two.map((t, k) => ({ t, size: 110, plate: k > 0, color: k > 1 ? "GOLD" : "WHITE" })), mascot: { who: hash(slug + i) % 2 ? "gold" : "blue" } },
      { type: "editorial-prop-3d", prop, title: two[0] || short(s, 3), label: two[1] || "" },
      { type: "spotlight-reveal", title: two[0] || short(s, 3), items: two.slice(1).length ? two.slice(1) : [short(words(s).slice(3).join(" "), 4) || "?"] },
      { type: "punch", mood: "gold", lines: two.map((t, k) => ({ t, size: k ? 130 : 110, color: k === 1 ? "GOLD" : "WHITE" })) },
    ];
    // one time in five take the second choice, so that the learning keeps testing
    const pick = found[found.length > 1 && hash(slug + i) % 5 === 0 ? 1 : 0] || turns[(hash(slug) + fallbacks++) % turns.length];
    delete pick.score; used[pick.type] = (used[pick.type] || 0) + 1;
    scenes.push({ on: words(s)[0].replace(/[^0-9a-zא-ת]/gi, ""), ...pick });
  });
  const last = sentences.slice(reveal).join(" ");
  const clips = CLIPS.filter(([re]) => re.test(clipNote + " " + last)).map(([, c]) => c);
  scenes.push({ on: words(sentences[reveal])[0].replace(/[^0-9a-zא-ת]/gi, ""), type: "havruta-3d-device-reveal", clip: clips[0] || "clip_what_if", title: "בחברותא" });
  scenes.push({ on: "בביו", type: "end-card", lines: ["שלחו לקבוצה", "של הקורס"] });
  const chapters = paragraphs.map((t) => ({ cue_phrase: words(t).slice(0, 3).join(" "), text: t }));
  return { title, tempo: w.tempo || 1, palette: Object.entries(w.palette || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || "default", hook_archetype: "punch", cta_type: "share_to_course",
    chapters, scenes, caption: `${title}.\n\nשלחו לקבוצה של הקורס. הקישור בביו @havrutaapp`, tags: ["#סטודנטים", "#לימודים", "#אוניברסיטה", "#מבחנים", "#חברותא"], alt: `${title}: ריל מונפש לסטודנטים, ובסופו חברותא, אפליקציית לימודים חינמית` };
}
