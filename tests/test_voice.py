import copy, datetime as dt, json, os, sys, unittest
from pathlib import Path
os.environ["HAVRUTA_CONFIG"] = str(Path(__file__).resolve().parent)
ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "bot"), str(ROOT / "algo"), str(ROOT / "voice")]
import audio, schedule, voice_report, analyze, check_queue as C

META = json.loads((ROOT / "tests/voice_meta.json").read_text())
NOW = dt.datetime(2027, 1, 3, 3, 0, tzinfo=dt.timezone.utc)


def heard(texts, per=0.4, start=0.0):
    out, t = [], start
    for x in texts:
        for w in x.split():
            out.append((w, round(t, 2), round(t + per - 0.05, 2))); t += per
    return out


def entry(id, source="voice_story", at=None, track="grades", **dna):
    d = dict(track=track, generation=1, parent_id=None, source=source, template="voice_story" if source == "voice_story" else "story", topic=id, concept=id, hook_type="voice_story", hook_formula="what_if",
             cta_trigger="share_friend", duration_sec=35.0, duration_bucket="voice_30_38", post_hour=None, is_trial_reel=False, theme_skin="kinetic_contrast", audio_bed="bed_chill_pulse", has_live_clip=True, **dna)
    x = dict(id=id, type="reel", media=[f"media/{id}.mp4"], cover=f"media/{id}.jpg", caption=f"פתיחה {id} 76\n\nבביו", status="ready", origin=id, features=[], dna=d)
    if at: x["publish_at"] = at
    return x


class Align(unittest.TestCase):
    def test_cues_cut_where_they_are_said_even_when_misheard(s):
        texts = [c["text"] for c in META["chapters"]]; h = heard(texts)
        h = [(w.replace("בודקים", "בודקין"), a, b) for w, a, b in h]
        t = audio.timeline(META, h, h[-1][2])
        want = [h[len(texts[0].split())][1], h[len(texts[0].split()) + len(texts[1].split())][1]]
        for got, w in zip(t["chapters"][1:], want):
            s.assertAlmostEqual(got["start"], w, delta=0.15); s.assertGreaterEqual(got["sure"], 0.6)
        s.assertEqual([w[0] for c in t["subtitles"] for w in c["words"]], " ".join(texts).split())
        for c in t["subtitles"]:
            s.assertLessEqual(len(c["words"]), 5); s.assertFalse(any(c["start"] < x["start"] - 0.1 < c["words"][-1][1] - 0.1 for x in t["chapters"][1:]), c)
    def test_without_hearing_times_are_estimated_and_said_so(s):
        t = audio.timeline(META, None, 30.0); c = t["chapters"]
        s.assertFalse(t["heard"]); s.assertEqual([c[0]["start"], c[-1]["end"]], [0.0, 30.0]); s.assertTrue(all(a["end"] == b["start"] and b["start"] > a["start"] for a, b in zip(c, c[1:])))
        s.assertEqual([x["sure"] for x in c[1:]], [0.0, 0.0]); s.assertTrue(t["subtitles"])
    def test_a_cue_that_was_never_said_does_not_crash(s):
        m = copy.deepcopy(META); m["chapters"][1]["cue_phrase"] = "פילים ורודים מעופפים"
        t = audio.timeline(m, heard([c["text"] for c in META["chapters"]]), 12.0); s.assertEqual(t["chapters"][1]["sure"], 0.0); s.assertGreater(t["chapters"][1]["start"], 0.5)
    def test_subtitles_without_a_script_are_what_was_heard(s):
        m = copy.deepcopy(META); [c.pop("text") for c in m["chapters"]]
        t = audio.timeline(m, heard(["שלום לכולם קודם כל בודקים ואז מגיע הממוצע"], per=0.6), 6.0); s.assertFalse(t["script"]); s.assertEqual(t["subtitles"][0]["words"][0][0], "שלום")


class Spelling(unittest.TestCase):
    def test_heard_words_are_written_our_way(s):
        s.assertEqual([w for w, _, _ in audio.spelled([("המודן", 0, 1), ("במוודל", 1, 2), ("ב", 2, 3), ("-2009?", 3, 4), ("מודלים", 4, 5)])], ["המודל", "במודל", "ב-2009?", "מודלים"])
        s.assertIsNone(audio.spelled(None))


class Priority(unittest.TestCase):
    AUTO = "2027-01-03T12:37:00+02:00"
    def q(s, *items): return {"status": "active", "items": list(items)}
    def test_a_voice_story_takes_the_slot_of_an_automatic_reel_which_waits(s):
        q, waiting, placed = schedule.schedule(s.q(entry("auto", "wildcard", s.AUTO, "moodle_chaos")), [entry("vs-a")], NOW)
        by = {i["id"]: i for i in q["items"]}; s.assertEqual(placed, [("vs-a", "2027-01-03T12:37+02:00")]); s.assertEqual(by["auto"]["status"], "reserve"); s.assertEqual(by["vs-a"]["dna"]["post_hour"], "morning_11_12"); s.assertFalse(waiting)
    def test_holiday_pieces_published_ones_and_other_voice_stories_stay(s):
        for other in (entry("m", "wildcard", s.AUTO, "moodle_chaos", moment="sylvester"), {**entry("p", "wildcard", s.AUTO, "moodle_chaos"), "status": "published"}, entry("vs-old", at=s.AUTO, track="moodle_chaos")):
            q, _, placed = schedule.schedule(s.q(other), [entry("vs-a")], NOW); s.assertNotEqual(placed[0][1][:16], "2027-01-03T12:37")
            s.assertEqual({i["id"]: i for i in q["items"]}[other["id"]]["status"], other["status"])
    def test_two_of_dors_a_day_are_fine_and_the_track_cap_holds(s):
        q, waiting, placed = schedule.schedule(s.q(), [entry("vs-a"), entry("vs-b", track="study_tools")], NOW)
        s.assertEqual([p[1][:10] for p in placed], ["2027-01-03", "2027-01-03"])
        q, waiting, placed = schedule.schedule(s.q(), [entry(f"vs-{i}") for i in range(12)], NOW)
        days = sorted(dt.date.fromisoformat(p[1][:10]) for p in placed); s.assertTrue(all(sum(0 <= (b - a).days < 7 for b in days) <= 4 for a in days), days)
    def test_nothing_before_the_first_day_dor_allowed(s):
        _, _, placed = schedule.schedule(s.q(), [entry("vs-a")], dt.datetime(2026, 12, 29, tzinfo=dt.timezone.utc)); s.assertGreaterEqual(placed[0][1], "2026-12-31")
    def test_with_nothing_of_dors_a_reserve_reel_fills_a_gap(s):
        r = {**entry("auto", "wildcard", "2027-01-20T12:37:00+02:00", "moodle_chaos"), "status": "reserve"}
        q, _, placed = schedule.schedule(s.q(r), [], NOW); s.assertEqual(placed, [("auto", "2027-01-03T12:37+02:00")]); s.assertEqual(q["items"][0]["status"], "ready")
    def test_the_refill_gets_reel_slots_only_for_the_next_days(s):
        at = [a for k, a in analyze.slots({"items": []}, NOW) if k == "reel"]; s.assertTrue(at); s.assertLessEqual(max(at), "2027-01-08T06")


class Report(unittest.TestCase):
    def data(s, n):
        items, snaps = [], []
        for k in range(n):
            id = f"vs-{k}"
            items.append(dict(id=id, type="reel", published_at=(NOW - dt.timedelta(days=4, hours=k)).isoformat(), media_id=str(k), dna={**entry(id)["dna"], "title": f"ריל {k}", "reel_archetype": "math_mythbuster" if k % 2 else "moodle_roast", "visual_style": "ai_cinematic", "product_tie_in": "mid_reveal"}))
            snaps.append(dict(id=id, type="reel", slot="72h", metrics=dict(views=100 + 300 * (k % 2), shares=(k % 2) * 8, saved=k % 2, likes=3, comments=1, ig_reels_avg_watch_time=14000 + 7000 * (k % 2))))
        return {"items": items}, {"snapshots": snaps}
    def test_winners_leaderboard_blueprint_and_prompt(s):
        t = voice_report.report(*s.data(8), 2, NOW)
        for part in ("## מנצחים", "## חלשים", "טבלת DNA", "## הדור הבא", "דור 2: 6 על המנצחים", "## להעתקה ל-Gemini", "meta.json", "math_mythbuster", "60%"): s.assertIn(part, t)
        s.assertLess(t.index("math_mythbuster"), t.index("## חלשים"))
    def test_no_data_means_explore(s): s.assertIn("כולם ניסוי", voice_report.report({"items": []}, {"snapshots": []}, 0, NOW))


if __name__ == "__main__": unittest.main()
