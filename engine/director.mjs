// No story.json yet: build one from script.md, by rules. No AI, no tokens. What did well before (insights/weights.json) is preferred.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return d; } };
const words = (s) => s.split(/\s+/).filter((w) => /[0-9a-zא-ת]/i.test(w));
const short = (s, n = 4) => words(s).slice(0, n).join(" ").replace(/[,.:;!?"'—„”]+$/, "");
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// words of the script → a drawing from engine/illustrations. The voice and the subtitles tell; the screen only shows.
const DRAWINGS = [
  [/למבורגיני|פרארי|מכונית|נהג/, "car-supercar"], [/טרקטור/, "tractor"], [/פנס|תאורה|אור /, "flashlight-beam"], [/קזינו|הימור|מהמר|רולטה/, "roulette-wheel"],
  [/דף|A4|נוסחאות|בחינה/, "a4-paper-zoom"], [/פומודורו|עגבני/, "pomodoro-tomato"], [/אפולו|חללית|ירח|טיל|רקטה|נאס״א/, "rocket-apollo"], [/אייפל|פריז|צרפת|מגדל/, "eiffel-tower"],
  [/חימר|בבל|שומר|עתיק/, "clay-tablet"], [/מנעול|אופניים|פריצה|עט /, "bike-lock-pen"], [/ספינה|טבע|טיטאניק|אונייה/, "ship-sinking"], [/בלון|כיסא|לעוף/, "balloon-chair"],
  [/כינור|מוזיקה|מנגינה|תזמורת/, "violin-music"], [/תאריך|יום |שבוע|חודש|סמסטר|מערכת שעות/, "calendar-page"], [/ענן|גיבוי|נמחק|לשמור/, "cloud-backup"], [/טאבים|דפדפן|לשוניות/, "browser-tabs-stack"],
  [/וואטסאפ|בקבוצה|הודעה|טלפון/, "whatsapp-phone"], [/אקסל|גיליון|טבלה/, "excel-glitch"], [/פרס|נובל|מדליה|אלוף|ניצח|הצליח/, "trophy-medal"], [/שעון|בלילה|בבוקר|דקות|שעות|לישון/, "alarm-clock"],
  [/שרת/, "server-off"], [/פרטיות|סיסמה|מוצפן|אבטחה/, "lock-shield"], [/ספר|סיכום|קורס|הרצאה/, "book"], [/בית|חדר/, "house"], [/עולם|מדינה|כדור/, "globe"],
  [/כסף|שקל|דולר|מיליון|מנוי|משלם/, "money-coins"], [/מוח|רעיון|זיכרון|פסיכולוג|חושב/, "brain-idea"], [/אלפקה|חיה|כלב|חתול/, "alpaca"], [/חבר|ביחד|שותק|זוג/, "study-pair"], [/מחשב|קוד|מעבד|שבב/, "chip"],
];
// nothing in the words names a drawing: take turns, so no reel shows one twice in a row
const SPARE = ["brain-idea", "trophy-medal", "globe", "book", "alarm-clock", "study-pair", "chip", "calendar-page", "browser-tabs-stack", "money-coins"];
/** A headline only where a clause is really short: 1-3 words. */
const headline = (s) => s.split(/[,.:;!?—]+/).map((x) => x.replace(/["'„”]/g, "").trim()).find((x) => words(x).length >= 1 && words(x).length <= 3 && x.length > 3) || "";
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
  const found = (s) => DRAWINGS.filter(([re]) => re.test(s)).map(([, d]) => d);
  const used = [], next = (s, i) => {
    const d = found(s).find((x) => !used.includes(x)) || SPARE.map((_, k) => SPARE[(hash(slug) + i + k) % SPARE.length]).find((x) => !used.includes(x)) || SPARE[i % SPARE.length];
    used.push(d); return d;
  };
  // the hook: the drawing the whole story is about, with the title
  const scenes = [{ type: "editorial-prop-3d", prop: next(title + " " + sentences[0], 0), title: words(title).length <= 4 ? title : short(title, 3) }];
  sentences.forEach((s, i) => {
    if (i === 0 || i >= reveal) return;
    const num = s.match(/(?<![\d־-])(\d[\d,]*)\s*(%|אחוז|שניות|דקות|שעות|ש״ח|שקל|דולר|מיליון|נ״ז)?/), year = s.match(/(?<!\d)(1[0-9]{3}|20[0-4]\d)(?!\d)/);
    const scene = year ? { type: "3d-era-portal", year: year[1] }
      : num && +num[1].replace(/,/g, "") > 1 && (w.scene["kinetic-counter-crash"] ?? 1) >= 0.7 ? { type: "kinetic-counter-crash", from: 0, to: +num[1].replace(/,/g, ""), post: num[2] || "", gauge: true }
      : { type: "editorial-prop-3d", prop: next(s, i), title: i % 2 ? headline(s) : "" };
    scenes.push({ on: words(s)[0].replace(/[^0-9a-zא-ת]/gi, ""), ...scene });
  });
  const last = sentences.slice(reveal).join(" ");
  const clips = CLIPS.filter(([re]) => re.test(clipNote + " " + last)).map(([, c]) => c);
  scenes.push({ on: words(sentences[reveal])[0].replace(/[^0-9a-zא-ת]/gi, ""), type: "havruta-3d-device-reveal", clip: clips[0] || "clip_what_if", title: "בחברותא",
    // no recording shows what this script names: the autopilot may show any general one, and says so
    ...(clips.length ? {} : { any_clip: true, clip_note: clipNote }) });
  scenes.push({ on: "בביו", type: "end-card", lines: ["שלחו לקבוצה", "של הקורס"] });
  const chapters = paragraphs.map((t) => ({ cue_phrase: words(t).slice(0, 3).join(" "), text: t }));
  return { director: 3, title, style: "auto", tempo: w.tempo || 1, hook_archetype: "editorial-prop-3d", cta_type: "share_to_course",
    chapters, scenes, caption: `${title}.\n\nשלחו לקבוצה של הקורס. הקישור בביו @havrutaapp`, tags: ["#סטודנטים", "#לימודים", "#אוניברסיטה", "#מבחנים", "#חברותא"], alt: `${title}: ריל מונפש לסטודנטים, ובסופו חברותא, אפליקציית לימודים חינמית` };
}
