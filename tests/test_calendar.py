"""Our own calendar (config/calendar_moments.json, not a copy): in every window nothing is planned and nothing goes out."""
import datetime as dt, json, os, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "bot"), str(ROOT / "algo")]
import publish as p, settings as S, analyze
LONG = [w for w in S.CALENDAR["hard_blackout_windows"] if w["from"][0].isdigit()]
day = lambda s: dt.datetime.fromisoformat(s).replace(tzinfo=S.TZ)
MIN = dt.timedelta(minutes=1)


def windows():
    """Every window as real times. The weekly one: every week of 2027, so the change of the clock is in it too."""
    out = [(day(w["from"]), day(w["to"]), w["why"]) for w in LONG]
    for w in S.CALENDAR["hard_blackout_windows"]:
        if w["from"][0].isdigit(): continue
        (d1, h1), (d2, h2) = w["from"].split(), w["to"].split(); a = dt.date(2027, 1, 1)
        while S.DAYS[a.weekday()] != d1: a += dt.timedelta(days=1)
        n = (S.DAYS.index(d2) - S.DAYS.index(d1)) % 7
        out += [(day(f"{a + dt.timedelta(days=7 * k)}T{h1}"), day(f"{a + dt.timedelta(days=7 * k + n)}T{h2}"), w["why"]) for k in range(52)]
    return out


class Calendar(unittest.TestCase):
    def test_the_days_that_must_be_there(s):
        s.assertTrue(S.blackout(day("2027-01-08T14:00"))); s.assertTrue(S.blackout(day("2027-01-09T19:59"))); s.assertIsNone(S.blackout(day("2027-01-08T13:59"))); s.assertIsNone(S.blackout(day("2027-01-09T20:00")))
        for d in ("2027-05-04T12:00", "2027-05-10T21:00", "2027-05-11T12:00", "2027-10-10T19:00", "2027-10-11T12:00", "2027-10-25T12:00"): s.assertTrue(S.blackout(day(d)), d)
        s.assertIsNone(S.blackout(day("2027-05-12T12:00")))  # Independence Day is a happy one
    def test_every_window_is_closed_from_its_first_to_its_last_minute(s):
        for a, b, why in windows():
            t = a
            while t < b: s.assertTrue(S.blackout(t), f"{why} {t}"); t += dt.timedelta(minutes=30)
            s.assertTrue(S.blackout(b - MIN), why)
    def test_the_publisher_does_not_even_ask_instagram(s):
        d = Path(tempfile.mkdtemp()); p.QUEUE, p.LEDGER = d / "q.json", d / "l.json"; p.LEDGER.write_text('{"items": []}'); os.environ.update(DRY_RUN="0", IG_TOKEN="x"); os.environ.pop("GITHUB_OUTPUT", None)
        def no(*a, **k): raise AssertionError("asked Instagram")
        p.api, out = no, sys.stdout
        try:
            sys.stdout = open(os.devnull, "w")
            for a, b, why in windows():
                for now in (a - 10 * MIN, a, a + (b - a) / 2, b - MIN):
                    for named in ("", "x"):
                        os.environ["TEST_ITEM"] = named; p.save(p.QUEUE, {"status": "active", "items": [{"id": "x", "type": "story", "publish_at": (now - MIN).isoformat(), "media": ["x.jpg"], "caption": "", "status": "ready"}]})
                        s.assertEqual(p.main(now), 0, why); s.assertEqual(p.load(p.QUEUE)["items"][0]["status"], "ready", why)
        finally: sys.stdout.close(); sys.stdout = out; os.environ["TEST_ITEM"] = ""
    def test_the_plan_offers_no_slot_inside(s):
        W = windows()
        for a in sorted({w[0].date() for w in W})[::1]:
            for k, at in analyze.slots({"items": []}, dt.datetime.combine(a, dt.time(0), S.TZ) - dt.timedelta(days=2), 5):
                hit = [w[2] for w in W if w[0] <= day(at) < w[1]]; s.assertFalse(hit, f"{k} {at} {hit}")
    def test_moments(s):
        near = [m["id"] for m in S.moments(day("2027-02-10T09:00"))]; s.assertEqual(near[0], "valentine"); s.assertIn("exams_a", near)
        q = {"items": [{"status": "ready", "dna": {"moment": "valentine"}}]}; t = "\n".join(analyze.pulse(q, day("2027-02-10T09:00"))); s.assertNotIn("valentine", t); s.assertIn("exams_a", t)
        old = S.CALENDAR["manual_trends"]
        try:
            S.CALENDAR["manual_trends"] = ["טרנד א", "טרנד ב"]; q["items"][0]["dna"]["moment"] = "טרנד א"; t = "\n".join(analyze.pulse(q, day("2027-02-10T09:00"))); s.assertIn("טרנד ב", t); s.assertNotIn("טרנד א", t)
            s.assertLessEqual(len(t.splitlines()), 5)
        finally: S.CALENDAR["manual_trends"] = old
        s.assertIn("ENDS SOON", "\n".join(analyze.pulse({"items": []}, day("2027-12-01T09:00"))))


if __name__ == "__main__": unittest.main()
