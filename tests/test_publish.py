import datetime as dt, json, os, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bot"))
import publish as p, check_queue, insights
sys.path.insert(0, str(check_queue.ROOT / "algo"))
import score, analyze

T = dt.datetime(2027, 1, 3, 17, 10, tzinfo=dt.timezone.utc)  # 19:10 in Israel


class Fake:
    """Instagram, in memory. `unclear` = what media_publish does the first time."""
    def __init__(s, unclear=None, status="FINISHED", user="havrutaapp"):
        s.posts, s.calls, s.unclear, s.status, s.user, s.n = [], [], unclear, status, user, 0

    def __call__(s, method, path, params=None):
        s.calls.append((method, path, params or {}))
        if path == "me/assigned_instagram_accounts": return {"data": [{"id": "1", "username": s.user}]}
        if path in ("1/media", "1/stories") and method == "GET": return {"data": [{"id": x} for x in s.posts]}
        if path == "1/media": s.n += 1; return {"id": f"c{s.n}"}
        if path == "1/media_publish":
            u, s.unclear = s.unclear, None
            if u != "lost": s.posts.append(f"m{len(s.posts)}")
            if u: raise p.Unclear("timeout")
            return {"id": s.posts[-1]}
        return {"status_code": s.status}


class Run(unittest.TestCase):
    def setUp(s):
        d = Path(tempfile.mkdtemp()); s.q, s.l = d / "q.json", d / "l.json"
        p.QUEUE, p.LEDGER = s.q, s.l
        p.time.sleep = lambda *_: None; p.check_media = lambda *_: None
        os.environ.update(DRY_RUN="0", TEST_ITEM="", IG_TOKEN="SECRET"); os.environ.pop("GITHUB_OUTPUT", None)
        s.put([s.item("a")]); s.l.write_text('{"items":[]}')

    def item(s, id, at="2027-01-03T19:07:00+02:00", type="reel", n=1, status="ready"):
        return dict(id=id, type=type, publish_at=at, media=[f"{k}.mp4" for k in range(n)], caption="x", status=status)
    def put(s, items, status="active"): s.q.write_text(json.dumps({"status": status, "items": items}))
    def go(s, fake=None, now=T): p.api = s.f = fake or Fake(); return p.main(now)
    def queue(s): return json.loads(s.q.read_text())

    def test_publishes_once(s):
        s.assertEqual(s.go(), 0); s.assertEqual(json.loads(s.l.read_text())["items"][0]["media_id"], "m0")
        f = s.f; s.assertEqual(s.go(f), 0); s.assertEqual(f.posts, ["m0"])
    def test_one_per_run_oldest_first(s):
        s.put([s.item("b"), s.item("a", "2027-01-03T18:07:00+02:00")]); s.go()
        s.assertEqual([i["status"] for i in s.queue()["items"]], ["ready", "published"])
    def test_not_yet(s): s.go(now=T - dt.timedelta(hours=1)); s.assertEqual(s.f.calls, [])
    def test_late_is_skipped(s):
        s.go(now=T + dt.timedelta(hours=13)); s.assertEqual(s.queue()["items"][0]["status"], "skipped_late"); s.assertEqual(s.f.calls, [])
    def test_dry_run_sends_nothing(s):
        os.environ["DRY_RUN"] = "1"; before = s.q.read_text(); s.go(); s.assertEqual(s.f.calls, []); s.assertEqual(before, s.q.read_text())
    def test_unclear_but_posted(s): s.assertEqual(s.go(Fake("posted")), 0); s.assertEqual(len(s.f.posts), 1)
    def test_unclear_not_posted_retries_once(s): s.assertEqual(s.go(Fake("lost")), 0); s.assertEqual(len(s.f.posts), 1)
    def test_rejected_media_pauses(s):
        s.assertEqual(s.go(Fake(status="ERROR")), 1); s.assertEqual(s.queue()["status"], "paused"); s.assertEqual(s.f.posts, [])
        s.assertEqual(s.go(), 0); s.assertEqual(s.f.calls, [])
    def test_wrong_account_pauses(s): s.assertEqual(s.go(Fake(user="other")), 1); s.assertEqual(s.queue()["status"], "paused")
    def test_cut_off_run_never_reposts(s):
        s.put([s.item("a", status="publishing")]); s.assertEqual(s.go(), 1); s.assertEqual(s.f.calls, [])
    def test_failed_save_stops_before_posting(s):
        old, p.push = p.push, lambda m: (_ for _ in ()).throw(p.Stop("no push"))
        try: s.assertEqual(s.go(), 1); s.assertEqual(s.f.posts, [])
        finally: p.push = old
    def test_carousel_and_story(s):
        s.put([s.item("a", type="carousel", n=3)]); s.go(); s.assertEqual(s.f.n, 4)
        s.assertEqual(s.f.calls[-1][1], "1/media_publish")
        s.l.write_text('{"items":[]}'); s.put([s.item("s", type="story")]); s.go()
        s.assertTrue(any(c[2].get("media_type") == "STORIES" for c in s.f.calls))
    def test_token_is_redacted(s): s.assertEqual(p.redact("x SECRET y"), "x [token] y")
    def test_real_queue_meets_the_rules(s):
        root = check_queue.ROOT; s.assertEqual(check_queue.problems(json.loads((root / "queue.json").read_text())), [])

    def test_reel_always_has_a_cover_and_trial_flag(s):
        f = p.api = Fake(); it = s.item("a"); p.prepare("1", it, "u/"); s.assertEqual(f.calls[0][2]["thumb_offset"], "1000")
        it.update(cover="c.jpg", dna={"is_trial_reel": True}); f = p.api = Fake(); p.prepare("1", it, "u/")
        s.assertEqual(f.calls[0][2]["cover_url"], "u/c.jpg"); s.assertIn("MANUAL", f.calls[0][2]["trial_params"])
    def test_same_concept_on_neighbouring_days_is_refused(s):
        q = json.loads((check_queue.ROOT / "queue.json").read_text()); a, b = [i for i in q["items"] if i["type"] == "reel" and i.get("dna")][:2]
        b["dna"]["concept"] = a["dna"]["concept"]; b["publish_at"] = a["publish_at"]
        s.assertTrue(any("same concept" in x for x in check_queue.problems(q, plan=True)))


class Insights(unittest.TestCase):
    def setUp(s):
        d = Path(tempfile.mkdtemp()); p.QUEUE, p.LEDGER, insights.METRICS = d / "q", d / "l", d / "m"
        p.save(p.QUEUE, {"status": "active", "items": []}); p.save(insights.METRICS, {"snapshots": []})
        at = (T - dt.timedelta(hours=21)).isoformat()
        p.save(p.LEDGER, {"items": [dict(id="s", type="story", media_id="9", published_at=at), dict(id="r", type="reel", media_id="8", published_at=at)]})
    def snaps(s): return [(x["id"], x["slot"]) for x in p.load(insights.METRICS)["snapshots"]]
    def test_right_age_and_once(s):
        insights.ask = lambda path, q: ({"data": [{"name": m, "values": [{"value": 7}]} for m in q["metric"].split(",")]}, None)
        insights.main(T); insights.main(T); s.assertEqual(s.snaps(), [("s", "20h")])
        insights.main(T + dt.timedelta(hours=52)); s.assertEqual(s.snaps()[-1], ("r", "72h"))
    def test_one_missing_number_is_noted(s):
        insights.ask = lambda path, q: (None, "bad") if "navigation" in q["metric"] else ({"data": [{"name": q["metric"], "values": [{"value": 1}]}]}, None)
        s.assertEqual(insights.main(T), 0); x = p.load(insights.METRICS)["snapshots"][0]; s.assertEqual(list(x["unavailable"]), ["navigation"])
    def test_only_a_dead_token_pauses(s):
        def boom(e):
            def f(*a): raise e("x")
            return f
        insights.ask = boom(insights.NoPermission); s.assertEqual(insights.main(T), 0); s.assertEqual(p.load(p.QUEUE)["status"], "active")
        insights.ask = boom(insights.BadToken); s.assertEqual(insights.main(T), 1); s.assertEqual(p.load(p.QUEUE)["status"], "paused")


class Score(unittest.TestCase):
    def row(s, k, m, type="reel", **d): return dict(id=str(k), type=type, media_id="1", published_at=(T - dt.timedelta(hours=1)).isoformat(), dna={"duration_sec": 20, "generation": 1, **d}), dict(id=str(k), type=type, slot="72h", metrics=m)
    def data(s, *rows): return {"items": [r[0] for r in rows]}, {"snapshots": [r[1] for r in rows]}
    def run_(s, *ms, type="reel"): return {r["id"]: r["score"] for r in score.score(*s.data(*[s.row(k, m, type) for k, m in enumerate(ms)]))}
    def test_typical_is_50(s): s.assertEqual(s.run_(dict(views=100, likes=4, ig_reels_avg_watch_time=9000)), {"0": 50.0})
    def test_shares_beat_likes_and_views_count(s):
        r = s.run_(dict(views=100, shares=5), dict(views=100, likes=5), dict(views=900, likes=5)); s.assertGreater(r["0"], r["1"]); s.assertGreater(r["2"], r["1"])
    def test_types_are_not_mixed_and_zero_is_safe(s): s.assertEqual(s.run_(dict(views=0), type="carousel"), {"0": 50.0})
    def test_two_likes_from_three_viewers_do_not_win(s): r = s.run_(dict(views=3, likes=2), dict(views=150, likes=2)); s.assertGreater(r["1"], r["0"])
    def test_gen1_rule(s):
        g = lambda views, days=0: analyze.gen1(score.score(*s.data(*[s.row(k, dict(views=v), generation=0) for k, v in enumerate(views)])), T + dt.timedelta(days=days))[0]
        s.assertFalse(g([500] * 5)); s.assertTrue(g([101, 101, 90, 90, 90, 90])); s.assertTrue(g([60, 30, 30, 20, 20, 20])); s.assertFalse(g([30] * 6)); s.assertTrue(g([30] * 6, 14))
    def test_brief_is_short_and_offers_only_free_slots(s):
        q = json.loads((check_queue.ROOT / "queue.json").read_text()); taken = {(i["type"], i["publish_at"][:16]) for i in q["items"]}
        free = analyze.slots(q, T); s.assertFalse(taken & set(free)); s.assertTrue(all(at > "2027-01-04T07:10" for _, at in free))
        s.assertFalse([at for k, at in analyze.slots({"items": []}, dt.datetime(2027, 5, 8, tzinfo=dt.timezone.utc)) if at[:10] in check_queue.BLOCKED_DAYS])
        st = json.loads((check_queue.ROOT / "algo/state.json").read_text()); s.assertLessEqual(len(analyze.brief(st, q, T).splitlines()), 25)
        mode = list(analyze.plan([("reel", f"{n:02}") for n in range(10)], {"exploit": .5, "crossover": .3, "explore": .2}).values()); s.assertEqual([mode.count(k) for k in ("exploit", "crossover", "explore")], [5, 3, 2])
    def test_kill_needs_three_low_and_no_high(s):
        lane = list(check_queue.TRACKS); rows = [s.row(k, dict(views=5), topic="bad", track=lane[k]) for k in range(3)] + [s.row(k, dict(views=200 + k), topic="good", track=lane[k % 5]) for k in range(3, 18)]
        _, st = analyze.analyze(*s.data(*rows), {}, T); s.assertEqual(list(st["deprecated"]), ["topic:bad"])
        _, later = analyze.analyze({"items": []}, {}, st, T + dt.timedelta(days=31)); s.assertEqual(later["deprecated"], {})
    def test_tracks_start_even_and_are_capped(s):
        lane = list(check_queue.TRACKS); cold = [s.row(k, dict(views=5), topic="bad", track=lane[0]) for k in range(4)] + [s.row(k, dict(views=300), topic="good", track=lane[1]) for k in range(4, 16)]
        _, st = analyze.analyze(*s.data(*cold), {}, T); s.assertTrue(st["cold_start"]); s.assertEqual(set(st["track_weights"].values()), {.2}); s.assertEqual(list(st["deprecated"]), [])
        _, st = analyze.analyze(*s.data(*[s.row(k, dict(views=5000 if k % 5 == 0 else 5), track=lane[k % 5]) for k in range(25)]), {}, T); w = st["track_weights"]
        s.assertFalse(st["cold_start"]); s.assertAlmostEqual(sum(w.values()), 1, 2); s.assertEqual(max(w, key=w.get), lane[0]); s.assertTrue(all(.099 <= v <= .3 for v in w.values()))
    def test_lanes_obey_the_rules(s):
        e = {"items": []}; free = [x for x in analyze.slots(e, T) if x[0]]; got = analyze.lanes(free, e, {t: .2 for t in check_queue.TRACKS}); s.assertEqual(len(got), len(free))
        x = [(k, check_queue.when({"publish_at": at + ":00+02:00"}), t) for (k, at), t in got.items()]
        s.assertFalse([1 for n, a in enumerate(x) for b in x[:n] if check_queue.track_clash(a, b)]); s.assertFalse([t for t in check_queue.TRACKS if check_queue.track_crowd(x, t)])
        s.assertTrue(check_queue.track_clash(("reel", T, "grades"), ("reel", T + dt.timedelta(hours=35), "grades"))); s.assertFalse(check_queue.track_clash(("reel", T, "grades"), ("reel", T + dt.timedelta(hours=36), "grades")))
    def test_plateau(s):
        c = lambda d, m: {"at": (T - dt.timedelta(days=d)).isoformat(), "reels": 5, "median": m, "max": m * 3}
        led, sto = s.data(*[s.row(k, dict(views=20)) for k in range(3)], *[s.row(k, dict(views=20), track=list(check_queue.TRACKS)[k % 5]) for k in range(3, 18)])
        go = lambda *old: analyze.analyze(led, sto, {"cycles": list(old)}, T, True)[1]
        s.assertTrue(go(c(7, 50), c(3, 40))["mutation_shock"]); s.assertEqual(go(c(7, 50), c(3, 40))["mix"]["explore"], .6); s.assertFalse(go(c(7, 10), c(3, 9))["mutation_shock"]); s.assertFalse(go(c(3, 50))["mutation_shock"])


if __name__ == "__main__":
    unittest.main()
