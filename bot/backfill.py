"""Once: numbers for what was on @havrutaapp before this pipeline (generation -1, the baseline). Reads only.

These are lifetime numbers at different ages, so algo/score.py compares them only with each other, never with +72h numbers.
Safe to run again: it replaces the old baseline and keeps tags that were corrected by hand.
"""
import datetime as dt
import sys

import insights
import publish as p

KIND = {"REELS": "reel"}
PILLARS = [("miluim", ["מילואים"]), ("grades", ["ציון", "ציונים", "ממוצע", "פקטור"]), ("privacy", ["שרת", "פרטיות", "מוצפן"]),
           ("timetable", ["מערכת שעות", "סילבוס"]), ("exam_prep", ["מבחן", "כרטיסיות", "קוויז"]), ("study_together", ["קבוצ", "חדר לימוד", "ביחד"]),
           ("moodle_hub", ["מודל", "Moodle", "הגשות"])]


def tag(caption):
    first = next((x.strip() for x in caption.splitlines() if x.strip()), "")
    pillar = next((k for k, words in PILLARS if any(w in first for w in words)), None) \
        or next((k for k, words in PILLARS if any(w in caption for w in words)), "student_pain")
    hook = "question" if "?" in first else "number_shock" if any(c.isdigit() for c in first) else "pain_statement"
    return dict(generation=-1, parent_id=None, source="existing", concept=None, pillar=pillar, hook_type=hook, format_variant="unknown",
                duration_sec=None, cta_type="bio_link" if "ביו" in caption else "none", is_trial_reel=False, tagged_by="caption")


def main():
    store, ledger = p.load(insights.METRICS), p.load(p.LEDGER)
    ours = {i["media_id"] for i in ledger["items"]}
    old = {b["media_id"]: b for b in store.get("baseline", [])}
    now, out, after = dt.datetime.now(dt.timezone.utc), [], None
    ig = p.account()
    while len(out) < 200:
        params = {"fields": "id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count", "limit": "50"}
        if after:
            params["after"] = after
        page = p.read(f"{ig}/media", params)
        for m in page.get("data", []):
            if m["id"] in ours:
                continue
            kind = KIND.get(m.get("media_product_type"), "carousel")
            got, missing = insights.collect(m["id"], kind)
            got.setdefault("likes", m.get("like_count"))
            got.setdefault("comments", m.get("comments_count"))
            at = dt.datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z")
            cap = m.get("caption") or ""
            dna = old.get(m["id"], {}).get("dna")
            out.append(dict(id=f"old-{m['id'][-6:]}", media_id=m["id"], type=kind, media_type=m.get("media_type"), permalink=m.get("permalink"),
                            published_at=at.isoformat(), age_h=round((now - at).total_seconds() / 3600), caption=cap,
                            dna=dna if dna and dna.get("tagged_by") != "caption" else tag(cap), metrics=got, unavailable=missing))
        after = page.get("paging", {}).get("cursors", {}).get("after") if page.get("paging", {}).get("next") else None
        if not after:
            break
    store["baseline"] = out
    p.save(insights.METRICS, store)
    p.commit(f"Baseline: {len(out)} earlier posts", (insights.METRICS,), lambda: p.save(insights.METRICS, {**p.load(insights.METRICS), "baseline": out}))
    print(f"{len(out)} earlier posts, {sum(b['type'] == 'reel' for b in out)} of them reels")


if __name__ == "__main__":
    try:
        main()
    except (p.Stop, p.Unclear, insights.NoPermission, insights.BadToken) as e:
        print("FAILED:", p.redact(str(e)))
        sys.exit(1)
