import datetime as dt, json, os, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bot"))
import publish as p, check_queue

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


if __name__ == "__main__":
    unittest.main()
