import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
import { lint } from "../algo/lint_copy.mjs";
const good = () => ({ id: "g9-x", type: "reel", template: "debate_math_shock", hook_formula: "head_to_head", caption: "74 במועד א׳. ניגשים למועד ב׳?\n\nכתבו מספר בתגובות. מחשבון חינם בביו.\n\n#סטודנטים #מועדב", p: { beats: [{ big: "קיבלת 74", small: "במועד א׳" }], end: { big: "מה עושים?", small: "כתבו בתגובות" } } });
const no = (why, f) => { const x = good(); f(x); assert.ok(lint(x).some((m) => m.includes(why)), `${why}: ${lint(x)}`); };
test("a good piece passes", () => assert.deepEqual(lint(good()), []));
test("the batch in the repository passes", () => { for (const x of JSON.parse(fs.readFileSync(new URL("../batch_spec.json", import.meta.url))).items) assert.deepEqual(lint(x), [], x.id); });
test("what is refused", () => {
  no("vague hook", (x) => (x.p.beats[0] = { big: "רוצים להצליח יותר?" })); no("weak opening", (x) => (x.p.beats[0].big = "היי סטודנטים"));
  no("hook_formula", (x) => (x.hook_formula = "nice")); no("testimonial", (x) => (x.hook_formula = "someone_elses_result"));
  no("לא רק", (x) => (x.p.end.big = "לא רק ציון אלא גם ממוצע")); no("hype", (x) => (x.p.end.big = "כלי מהפכני")); no("essay", (x) => (x.caption = "בעידן המודרני " + x.caption)); no("sales", (x) => (x.p.end.big = "המחשבון הטוב ביותר"));
  no("only what is live", (x) => (x.p.end.small = "בקרוב")); no("write מודל", (x) => (x.p.end.small = "המוודל")); no("Technion", (x) => (x.p.end.small = "ישר מהמודל"));
  no("more than 5", (x) => (x.caption += " #א #ב #ג #ד")); no("emoji inside", (x) => (x.p.end.big = "מה עושים 😅")); no("invisible", (x) => (x.p.end.big = "מה\u200f עושים"));
  no("125", (x) => (x.caption = "מועד ".repeat(30) + "\n\nבביו")); no("nothing concrete", (x) => (x.caption = "יש לנו משהו בשבילכם.\n\nבביו")); no("no user numbers", (x) => (x.p.end.small = "5000 משתמשים")); no("no time", (x) => (x.p.end.small = "תוך 3 דקות")); no("Google", (x) => (x.p.end.small = "יומן גוגל")); no("own key", (x) => (x.p.end.small = "כרטיסיות עם AI")); no("call to action", (x) => (x.caption = x.caption.replace("בביו", "")));
});
