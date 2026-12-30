"""The Voice Story report: what Dor's reels did and what the next batch should be. No model, only counting.
python algo/voice_report.py      Writes algo/weekly_reels_report.md (Hebrew; Dor pastes it to Gemini)."""
import datetime as dt
import json
import math
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent / "bot")]
import score as S
import settings

ROOT = Path(__file__).resolve().parent.parent
load = settings.load
CFG, BANDIT, DAYS = load("config/voice.json"), load("config/algo.json")["bandit"], 14
GENES = [("reel_archetype", "סוג ריל", "reel_archetypes"), ("hook_formula", "נוסחת הוק", "hook_formulas"), ("track", "נושא", None), ("visual_style", "סגנון חזותי", "visual_styles"),
         ("product_tie_in", "שילוב המוצר", "product_tie_ins"), ("cta_trigger", "קריאה לפעולה", "cta_triggers"), ("duration_bucket", "אורך", None), ("theme_skin", "עיצוב", None), ("post_hour", "שעת פרסום", None)]


def numbers(r):
    m, v = r["m"], max(1, r["m"]["views"])
    w, d = m.get("ig_reels_avg_watch_time"), r["dna"].get("duration_sec")
    return {"views": m["views"], "watch": round(100 * w / 1000 / d) if w is not None and d else None, "shares": round(100 * (m.get("shares") or 0) / v, 1),
            "saves": round(100 * (m.get("saved") or 0) / v, 1), "comments": m.get("comments") or 0, "score": round(r["score"])}


def board(rows, gene, values):
    got = defaultdict(list)
    for r in rows:
        if r["dna"].get(gene) is not None:
            got[r["dna"][gene]].append(r)
    for v in values:
        got.setdefault(v, [])
    total = sum(map(len, got.values()))
    out = []
    for k, rs in got.items():
        mean = (sum(r["score"] for r in rs) + BANDIT["prior_items"] * BANDIT["prior_score"]) / (len(rs) + BANDIT["prior_items"])
        ucb = mean + BANDIT["ucb_c"] * math.sqrt(math.log(total + 1) / (len(rs) + 1))
        watch = [n["watch"] for n in map(numbers, rs) if n["watch"] is not None]
        out.append(dict(value=k, n=len(rs), mean=round(mean), ucb=round(ucb), watch=round(median(watch)) if watch else None))
    return sorted(out, key=lambda x: (-x["ucb"], str(x["value"])))


def blueprint(rows, boards):
    """(lines, generation). 6 on the winners, 3 new, 1 wild; all new while there is little to go by."""
    gen = max([r["dna"].get("generation", 0) for r in rows] + [0]) + 1
    pick = lambda g, k: [x["value"] for x in boards[g][:k]]
    untried = lambda g: [x["value"] for x in boards[g] if not x["n"]] or [x["value"] for x in sorted(boards[g], key=lambda x: x["n"])]
    if len(rows) < 3:
        return ([f"**דור {gen}: 10 רילס, כולם ניסוי.** אין עדיין מספיק מדידות, אז מפזרים:",
                 f"- סוגים: {', '.join(CFG['reel_archetypes'])} (2 מכל אחד)",
                 f"- הוקים שונים ככל האפשר: {', '.join(CFG['hook_formulas'][:6])}",
                 "- לפזר על לפחות 4 נושאים (track), 2 עד 3 רילס בכל אחד: נושא אחד לא עולה יותר מ-4 פעמים בשבוע"], gen)
    tried = lambda g: sorted((x for x in boards[g] if x["n"]), key=lambda x: -x["mean"])
    a, h = tried("reel_archetype"), tried("hook_formula")
    weak = [f"{label} `{x['value']}` (ציון {x['mean']}, {x['n']} רילס)" for g, label, _ in GENES[:6] for x in boards[g] if x["n"] >= 3 and x["mean"] < 40]
    return ([f"**דור {gen}: 6 על המנצחים + 3 ניסויים + 1 מוטציה פרועה.**",
             f"- 6 Exploit: `{a[0]['value']}` + `{h[0]['value']}` (4), `{a[min(1, len(a) - 1)]['value']}` + `{h[min(1, len(h) - 1)]['value']}` (2). אותו מבנה, סיפור אחר ופתיחה חדה יותר.",
             f"- 3 Explore: סוג `{untried('reel_archetype')[0]}`, הוק `{untried('hook_formula')[0]}`, סגנון `{untried('visual_style')[0]}`.",
             f"- 1 מוטציה: לוקחים את המנצח והופכים אותו: שילוב מוצר `{pick('product_tie_in', 2)[-1]}`, אורך 20 עד 25 שניות.",
             "- להרוג: " + (", ".join(weak) or "עוד אין מה להרוג (צריך 3 רילס חלשים מאותו סוג)")], gen)


def prompt(lines, gen):
    truth, tracks = load("config/product_truth.json"), load("config/tracks.json")["tracks"]
    claims = [f["claim"] for f in truth["allowed_features"].values() if f["status"] == "live"]
    banned = [w for c in truth["banned_claims"] for w in c["words"]]
    example = {"id": "moed-b-gamble", "title": "מועד ב׳: [[משתלם?]]", "caption": "קיבלתם 76. ניגשים שוב?", "hashtags": ["סטודנטים"], "topics": ["moed_b"],
               "chapters": [{"visual": "scene_1", "scene_prompt": "A tired student at a desk at night, ...", "motion": "The student yawns and rubs their eyes, ...", "text": "..."}, {"cue_phrase": "שתי מילים ראשונות", "visual": "scene_2", "text": "..."},
                            {"cue_phrase": "...", "visual": "chart", "chart_data": {"title": "...", "items": [["עכשיו", 76, "plain"], ["מועד ב׳", 82, "good"]]}, "text": "..."},
                            {"cue_phrase": "...", "visual": "scene_3", "text": "..."}],
               "dna": {"source": "voice_story", "generation": gen, "track": "grades", "reel_archetype": CFG["reel_archetypes"][0], "hook_formula": CFG["hook_formulas"][0], "visual_style": CFG["visual_styles"][0],
                       "product_tie_in": CFG["product_tie_ins"][0], "cta_trigger": CFG["cta_triggers"][0]}}
    return "\n".join([
        "אתה כותב 10 רילס סיפור בעברית (30 עד 45 שניות בדיבור) לסטודנטים בישראל, לחשבון של חברותא.",
        "לכל ריל תן: (1) meta.json, (2) בכל פרק איור: \"visual\": \"scene_N\" ו-scene_prompt באנגלית (מה רואים, בלי טקסט בתוך התמונה, בלי לוגואים ובלי אנשים אמיתיים). ו-motion באנגלית (מה זז בתמונה: ידיים, פנים, חפצים). המחשב שלי מצייר מזה את התמונה ומנפיש אותה.",
        "", "התוכנית לדור הזה:", *[l.replace("**", "").replace("`", "") for l in lines], "",
        "שדות dna, רק מהערכים האלה:",
        f"track: {', '.join(t for t, v in tracks.items() if v['enabled'])}",
        *[f"{g}: {', '.join(CFG[k])}" for g, _, k in GENES if k],
        "", "אמת בלבד. מה מותר לומר על האפליקציה:", *[f"- {c}" for c in claims],
        f"- כשמזכירים את המודל: {truth['moodle_line']}.", "אסור לומר: " + ", ".join(banned) + ", הבטחות זמן, מספרי משתמשים, המלצות.",
        "כתוב מודל עם ו׳ אחת. לשון רבים. כל כלל אקדמי (מועד ב׳, ציון מינימום) משתנה בין מוסדות: תבדקו בתקנון.",
        "cue_phrase = 2 עד 4 המילים הראשונות של הפרק, בדיוק כמו בטקסט. title עד 60 תווים.",
        "", "דוגמה ל-meta.json:", json.dumps(example, ensure_ascii=False, indent=1)])


def report(ledger, store, waiting, now):
    rows = [r for r in S.score(ledger, store) if r["type"] == "reel" and r["dna"].get("source") == "voice_story"]
    recent = [r for r in rows if now - dt.datetime.fromisoformat(r["at"]) <= dt.timedelta(days=DAYS)]
    out_count = sum((i.get("dna") or {}).get("source") == "voice_story" for i in ledger["items"])
    boards = {g: board(rows, g, CFG[k] if k else []) for g, _, k in GENES}
    lines, gen = blueprint(rows, boards)
    head = "| ריל | צפיות | % צפייה | שיתופים ל-100 | שמירות ל-100 | תגובות | ציון | DNA |\n|---|---|---|---|---|---|---|---|"
    def row(r):
        n, d = numbers(r), r["dna"]
        return f"| {d.get('title') or r['id']}{' (מוקדם)' if r['early'] else ''} | {n['views']} | {'–' if n['watch'] is None else n['watch']} | {n['shares']} | {n['saves']} | {n['comments']} | **{n['score']}** | {d.get('reel_archetype')} · {d.get('hook_formula')} · {d.get('track')} |"
    ranked = sorted(recent, key=lambda r: -r["score"])
    others = [r["m"]["views"] for r in S.score(ledger, store) if r["type"] == "reel" and r["dna"].get("source") != "voice_story" and r["dna"].get("generation", -1) >= 1]
    out = ["# דוח רילס: Voice Story", "", f"{now.astimezone(settings.TZ):%d.%m.%Y} · פורסמו {out_count}, נמדדו {len(rows)}, מחכים לתור {waiting}." + (f" להשוואה, חציון צפיות ברילס האוטומטיים: {median(others):g}." if others else ""), ""]
    if ranked:
        out += [f"## מנצחים ({DAYS} ימים)", "", head, *map(row, ranked[:3]), ""]
        if len(ranked) > 3:
            out += ["## חלשים", "", head, *map(row, ranked[-min(3, len(ranked) - 3):]), ""]
        out += ["## טבלת DNA (ציון ממוצע, 50 = רגיל; UCB = מה כדאי לנסות)", ""]
        for g, label, _ in GENES:
            got = [x for x in boards[g] if x["n"]]
            if got:
                out.append(f"- **{label}:** " + ", ".join(f"{x['value']} {x['mean']} (n={x['n']}, ucb {x['ucb']}" + (f", צפייה {x['watch']}%" if x["watch"] is not None else "") + ")" for x in sorted(got, key=lambda x: -x["mean"])))
        out.append("")
    else:
        out += ["אין עדיין רילס Voice Story שנמדדו. המספרים הראשונים מגיעים יום אחרי הפרסום.", ""]
    return "\n".join(out + ["## הדור הבא", "", *lines, "", "## להעתקה ל-Gemini", "", "```", prompt(lines, gen), "```", ""])


if __name__ == "__main__":
    f = ROOT / "voice_ready.json"
    text = report(load("published.json"), load("metrics.json"), len(json.loads(f.read_text(encoding="utf-8"))["items"]) if f.is_file() else 0, dt.datetime.now(dt.timezone.utc))
    (ROOT / "algo/weekly_reels_report.md").write_text(text, encoding="utf-8")
    print("algo/weekly_reels_report.md")
