import datetime as dt, json, os, sys, tempfile, unittest
from pathlib import Path
os.environ["HAVRUTA_CONFIG"] = str(Path(__file__).resolve().parent)  # tests/config, not our own settings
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
    real_api = staticmethod(p.api)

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
        s.put([s.item("a", status="publishing")]); s.assertEqual(s.go(), 1); s.assertEqual(s.f.posts, []); s.assertEqual(s.queue()["status"], "paused")
    def cut(s, status, posts=()):
        s.put([dict(s.item("a", status="publishing"), container="c1", started=T.isoformat())]); f = Fake(status=status)
        real = f.__call__
        def api(method, path, params=None):
            r = real(method, path, params)
            if path == "1/media" and method == "GET": r["data"] = [{"id": x, "timestamp": T.strftime("%Y-%m-%dT%H:%M:%S+0000")} for x in posts]
            return r
        p.api = api; return p.main(T), f
    def test_cut_off_after_posting_is_only_written_down(s):
        code, f = s.cut("PUBLISHED", ["m7"]); s.assertEqual((code, f.posts), (0, [])); s.assertEqual(json.loads(s.l.read_text())["items"][0]["media_id"], "m7"); s.assertEqual(s.queue()["items"][0]["status"], "published")
    def test_cut_off_before_posting_goes_out_once(s): code, f = s.cut("FINISHED"); s.assertEqual((code, len(f.posts)), (0, 1))
    def test_cut_off_and_not_found_asks_a_person(s): code, f = s.cut("PUBLISHED", []); s.assertEqual((code, f.posts, s.queue()["status"]), (1, [], "paused"))
    def test_busy_meta_waits_and_then_asks(s):
        busy = lambda *a: (_ for _ in ()).throw(p.Unclear("HTTP 503"))
        for n in range(1, 4): p.api = busy; s.assertEqual(p.main(T), 0); s.assertEqual((s.queue()["status"], s.queue()["items"][0]["status"], s.queue()["items"][0]["tries"]), ("active", "ready", n))
        s.assertEqual(p.main(T), 1); s.assertEqual(s.queue()["status"], "paused")
    def test_passing_errors_are_told_from_real_ones(s):
        import io, urllib.error
        def answer(code, body): return lambda *a, **k: (_ for _ in ()).throw(urllib.error.HTTPError("u", code, "x", {}, io.BytesIO(json.dumps({"error": body}).encode())))
        old = p.urllib.request.urlopen; real = Run.real_api
        try:
            for code, body, kind in ((503, {}, p.Unclear), (400, {"code": 4}, p.Unclear), (429, {}, p.Unclear), (400, {"code": 190}, p.Stop), (400, {"code": 100}, p.Stop)):
                p.urllib.request.urlopen = answer(code, body); s.assertRaises(kind, real, "GET", "x")
        finally: p.urllib.request.urlopen = old
    def test_a_feature_that_was_switched_off_is_held(s):
        s.put([dict(s.item("a"), features=["no_such_feature"]), s.item("b")]); s.go(); s.assertEqual([i["status"] for i in s.queue()["items"]], ["held", "published"])
    def test_nothing_goes_out_on_rest_days(s):
        at = dt.datetime(2027, 1, 8, 12, 30, tzinfo=dt.timezone.utc); s.put([s.item("a", "2027-01-08T12:37:00+02:00")]); s.go(now=at); s.assertEqual(s.f.calls, []); s.assertEqual(s.queue()["items"][0]["status"], "ready")
        B = check_queue.S.blackout; day = lambda *a: B(dt.datetime(*a, tzinfo=check_queue.S.TZ))
        s.assertTrue(day(2027, 1, 9, 19, 59)); s.assertFalse(day(2027, 1, 9, 20, 0)); s.assertTrue(day(2027, 5, 3, 21)); s.assertTrue(day(2027, 5, 11, 12)); s.assertFalse(day(2027, 5, 12, 12)); s.assertTrue(day(2027, 10, 11, 12))
    def test_two_writers_do_not_lose_anything(s):
        import subprocess, shutil
        d = Path(tempfile.mkdtemp()); g = lambda c, *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=c, check=True, capture_output=True)
        g(d, "init", "-q", "--bare", "-b", "main", "o"); g(d, "clone", "-q", "o", "x"); p.save(d / "x/queue.json", {"status": "active", "items": [s.item("a"), s.item("b")]}); p.save(d / "x/published.json", {"items": []})
        g(d / "x", "add", "-A"); g(d / "x", "commit", "-qm", "1"); g(d / "x", "push", "-q", "origin", "HEAD:main"); g(d, "clone", "-q", "o", "y")
        q = p.load(d / "y/queue.json"); q["items"].append(s.item("c")); p.save(d / "y/queue.json", q); g(d / "y", "commit", "-qam", "refill"); g(d / "y", "push", "-q", "origin", "HEAD:main")
        old = p.ROOT, p.QUEUE, p.LEDGER; p.ROOT, p.QUEUE, p.LEDGER = d / "x", d / "x/queue.json", d / "x/published.json"; os.environ.update(GIT_PUSH="1", GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t")
        try: q = p.load(p.QUEUE); p.record(q, p.load(p.LEDGER), q["items"][0], "m1")
        finally: p.ROOT, p.QUEUE, p.LEDGER = old; os.environ.pop("GIT_PUSH")
        g(d, "clone", "-q", "o", "z"); s.assertEqual([(i["id"], i["status"]) for i in p.load(d / "z/queue.json")["items"]], [("a", "published"), ("b", "ready"), ("c", "ready")]); s.assertEqual(p.load(d / "z/published.json")["items"][0]["media_id"], "m1"); shutil.rmtree(d)
    def test_failed_save_stops_before_posting(s):
        old, p.push = p.push, lambda *m: (_ for _ in ()).throw(p.Stop("no push"))
        try: s.assertEqual(s.go(), 1); s.assertEqual(s.f.posts, [])
        finally: p.push = old
    def test_carousel_and_story(s):
        s.put([s.item("a", type="carousel", n=3)]); s.go(); s.assertEqual(s.f.n, 4)
        s.assertEqual(s.f.calls[-1][1], "1/media_publish")
        s.l.write_text('{"items":[]}'); s.put([s.item("s", type="story")]); s.go()
        s.assertTrue(any(c[2].get("media_type") == "STORIES" for c in s.f.calls))
    def test_token_is_redacted(s): s.assertEqual(p.redact("x SECRET y"), "x [token] y")
    def test_reel_always_has_a_cover_and_trial_flag(s):
        f = p.api = Fake(); it = s.item("a"); p.prepare("1", it, "u/"); s.assertEqual(f.calls[0][2]["thumb_offset"], "1000")
        it.update(cover="c.jpg", dna={"is_trial_reel": True}); f = p.api = Fake(); p.prepare("1", it, "u/")
        s.assertEqual(f.calls[0][2]["cover_url"], "u/c.jpg"); s.assertIn("MANUAL", f.calls[0][2]["trial_params"])
    def test_same_concept_on_neighbouring_days_is_refused(s):
        q = json.loads((check_queue.ROOT / "queue.json").read_text()); a, b = [i for i in q["items"] if i["type"] == "reel" and i.get("dna")][:2]
        b["dna"]["concept"] = a["dna"]["concept"]; b["publish_at"] = a["publish_at"]
        s.assertTrue(any("same concept" in x for x in check_queue.problems(q, plan=[a["id"], b["id"]])))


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
        s.assertFalse([at for k, at in analyze.slots({"items": []}, dt.datetime(2027, 5, 8, tzinfo=dt.timezone.utc)) if "2027-05-10T19" <= at < "2027-05-11T21:00"])
        st = json.loads((check_queue.ROOT / "algo/state.json").read_text()); s.assertLessEqual(len(analyze.brief(st, q, T).splitlines()), 30)
        s.assertLessEqual(len(analyze.brief(st, {"items": []}, T).splitlines()), 30); s.assertIn("theme_skin", st["genes"]); s.assertIn("has_live_clip", st["genes"])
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
    def test_the_pictures_are_genes_too(s):
        _, st = analyze.analyze(*s.data(*[s.row(k, dict(views=900 if k % 2 else 5), theme_skin="editorial_cream" if k % 2 else "havruta_midnight", has_live_clip=bool(k % 2)) for k in range(10)]), {}, T); g = st["genes"]
        s.assertEqual(g["has_live_clip"]["no"]["n"], 5); s.assertGreater(g["has_live_clip"]["yes"]["mean"], g["has_live_clip"]["no"]["mean"]); s.assertGreater(g["theme_skin"]["editorial_cream"]["mean"], g["theme_skin"]["havruta_midnight"]["mean"])
    def test_fewer_tracks_still_fill_a_week(s):
        S = check_queue.S; old = list(S.ON)
        try: S.ON[:] = old[:3]; free = analyze.slots({"items": []}, T); s.assertEqual(len(analyze.lanes(free, {"items": []}, {t: 1 / 3 for t in S.ON})), len(free))
        finally: S.ON[:] = old
    def test_plateau(s):
        c = lambda d, m: {"at": (T - dt.timedelta(days=d)).isoformat(), "reels": 5, "median": m, "max": m * 3}
        led, sto = s.data(*[s.row(k, dict(views=20)) for k in range(3)], *[s.row(k, dict(views=20), track=list(check_queue.TRACKS)[k % 5]) for k in range(3, 18)])
        go = lambda *old: analyze.analyze(led, sto, {"cycles": list(old)}, T, True)[1]
        s.assertTrue(go(c(7, 50), c(3, 40))["mutation_shock"]); s.assertEqual(go(c(7, 50), c(3, 40))["mix"]["explore"], .6); s.assertFalse(go(c(7, 10), c(3, 9))["mutation_shock"]); s.assertFalse(go(c(3, 50))["mutation_shock"])


if __name__ == "__main__":
    unittest.main()
