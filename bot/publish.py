"""Publishes at most one due item of queue.json to Instagram. Standard library only.

DRY_RUN=1            checks and prints what would happen; never calls Instagram and writes nothing.
TEST_ITEM=<id>       publishes that one item now, whatever its time (still needs status "ready").
Exit codes: 0 fine (also "nothing due"), 1 stopped (the queue is paused and an issue is opened).
"""
import datetime as dt
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import settings
from settings import ROOT, STUDIO

QUEUE, LEDGER = ROOT / "queue.json", ROOT / "published.json"
API = STUDIO["graph_api"]  # Instagram API with Unified Login
PUB = STUDIO["publishing"]
MAX_LATE = dt.timedelta(hours=PUB["max_late_hours"])
POLL_EVERY, POLL_TIMES = PUB["poll_seconds"], PUB["poll_times"]
PASSING = {1, 2, 4, 9, 17, 32, 341, 613, 80002}  # Meta's codes for "busy" and "too many calls"


class Stop(Exception):
    """Something a person has to look at. Pauses the queue."""


class Later(Exception):
    """Meta is busy and nothing went out. The next run tries again; after max_tries a person looks."""


class Unclear(Exception):
    """No clear answer from Instagram: it may or may not have acted."""


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def when(item):
    t = dt.datetime.fromisoformat(item["publish_at"])
    if t.tzinfo is None:
        raise Stop(f"{item['id']}: publish_at has no UTC offset")
    return t


def pick(queue, ledger, now):
    """(item to publish or None, items that are too late)."""
    done = {p["id"] for p in ledger["items"]}
    due = [i for i in queue["items"] if i["status"] == "ready" and i["id"] not in done and when(i) <= now]
    late = [i for i in due if now - when(i) > MAX_LATE]
    fresh = sorted((i for i in due if i not in late), key=when)
    return (fresh[0] if fresh else None), late


def git(*a):
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True)


def commit(message, files, redo):
    """Commits and pushes these files. Local runs and tests (no GIT_PUSH) skip it.
    If somebody else pushed meanwhile, takes their version and calls redo() to make our change on top of it."""
    if os.environ.get("GIT_PUSH") != "1":
        return
    for n in range(5):
        git("add", *[f.name for f in files])
        git("commit", "-m", message)
        if git("push", "origin", "HEAD:main").returncode == 0:
            return
        git("fetch", "origin", "main")
        git("reset", "--hard", "FETCH_HEAD")
        redo()
        time.sleep(3 * (n + 1))
    raise Stop("Could not save the queue to the repository")


def push(message, change):
    """change: {"status": of the queue, "items": {id: new fields}}"""
    mine = load(LEDGER)

    def redo():
        queue, ledger = load(QUEUE), load(LEDGER)
        queue["status"] = change["status"]
        for i in queue["items"]:
            i.update(change["items"].get(i["id"], {}))
        have = {p["id"] for p in ledger["items"]}
        ledger["items"] += [p for p in mine["items"] if p["id"] not in have]
        save(QUEUE, queue)
        save(LEDGER, ledger)
    commit(message, (QUEUE, LEDGER), redo)


# ---- network ----

def redact(text):
    token = os.environ.get("IG_TOKEN") or ""
    return text.replace(token, "[token]") if token else text


def api(method, path, params=None):
    data = urllib.parse.urlencode(params or {})
    url = f"{API}/{path}"
    if method == "GET" and data:
        url, data = f"{url}?{data}", ""
    req = urllib.request.Request(url, data=data.encode() if method == "POST" else None, method=method,
                                 headers={"Authorization": f"Bearer {os.environ['IG_TOKEN'].strip()}"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err = json.loads(e.read().decode("utf-8", "replace")).get("error", {})
        except (ValueError, AttributeError):
            err = {}
        text = redact(f"HTTP {e.code}, code {err.get('code')}/{err.get('error_subcode')}: "
                      f"{err.get('error_user_msg') or err.get('message') or 'no details'}")
        # A 5xx, or an error Meta marks as passing, says nothing about whether it was done.
        raise (Unclear if e.code >= 500 or e.code == 429 or err.get("is_transient") or err.get("code") in PASSING else Stop)(f"{method} {path.split('?')[0]}: {text}")
    except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
        raise Unclear(f"{method} {path}: {redact(str(e))}")


def read(path, params=None):
    """GET is safe to repeat."""
    for n in range(3):
        try:
            return api("GET", path, params)
        except Unclear as e:
            if n == 2:
                raise Later(str(e))
            time.sleep(10)


def account():
    want = STUDIO["username"]
    found = read("me/assigned_instagram_accounts", {"fields": "id,username"}).get("data", [])
    for a in found:
        if a.get("username") == want:
            return a["id"]
    raise Stop(f"The token does not give access to @{want}")


def check_media(url, kind):
    """The public file must be there, with the right type, before Instagram is asked to fetch it."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=30) as r:
            got = r.headers.get("Content-Type", "")
    except (urllib.error.URLError, TimeoutError) as e:
        raise (Stop if getattr(e, "code", 0) == 404 else Later)(f"Media file is not reachable: {url} ({e})")
    if kind not in got:
        raise Stop(f"Media file has type {got!r}, expected {kind}: {url}")


def media_urls(item, base):
    return [base + m for m in item["media"]]


def check_item(item, base):
    for u in media_urls(item, base):
        check_media(u, "video/mp4" if u.endswith(".mp4") else "image/jpeg")
    if item.get("cover"):
        check_media(base + item["cover"], "image/jpeg")


# ---- publishing ----

def container(ig, params):
    """Unpublished containers are harmless, so one clean retry is safe here."""
    for n in range(2):
        try:
            return api("POST", f"{ig}/media", params)["id"]
        except Unclear as e:
            if n:
                raise Later(str(e))
            time.sleep(15)


def wait(cid):
    for _ in range(POLL_TIMES):
        s = read(cid, {"fields": "status_code,status"})
        if s.get("status_code") == "FINISHED":
            return
        if s.get("status_code") in ("ERROR", "EXPIRED"):
            raise Stop(f"Instagram rejected the media: {s.get('status')}")
        time.sleep(POLL_EVERY)
    raise Later("Instagram did not finish processing the media in time")


def prepare(ig, item, base):
    urls, cap = media_urls(item, base), item.get("caption", "")
    if item["type"] == "reel":
        p = {"media_type": "REELS", "video_url": urls[0], "caption": cap, "share_to_feed": "true"}
        if item.get("cover"):
            p["cover_url"] = base + item["cover"]
        else:
            p["thumb_offset"] = "1000"  # never the empty first frame
        if item.get("dna", {}).get("is_trial_reel"):
            del p["share_to_feed"]
            p["trial_params"] = json.dumps({"graduation_strategy": "MANUAL"})
        cid = container(ig, p)
    elif item["type"] == "story":
        cid = container(ig, {"media_type": "STORIES", "video_url" if urls[0].endswith(".mp4") else "image_url": urls[0]})
    elif item["type"] == "carousel":
        kids = []
        for i, u in enumerate(urls):
            p = {"image_url": u, "is_carousel_item": "true"}
            if i < len(item.get("alt", [])):
                p["alt_text"] = item["alt"][i]
            kids.append(container(ig, p))
        for k in kids:
            wait(k)
        cid = container(ig, {"media_type": "CAROUSEL", "children": ",".join(kids), "caption": cap})
    else:
        raise Stop(f"Unknown type {item['type']!r}")
    wait(cid)
    return cid


def recent_ids(ig, item):
    edge = "stories" if item["type"] == "story" else "media"
    return [m["id"] for m in read(f"{ig}/{edge}", {"fields": "id,timestamp", "limit": "10"}).get("data", [])]


def publish(ig, item, cid, before):
    """Never posts twice: after an unclear answer it looks at the container and the account first."""
    for n in range(2):
        try:
            return api("POST", f"{ig}/media_publish", {"creation_id": cid})["id"]
        except Unclear as e:
            time.sleep(60)
            new = [m for m in recent_ids(ig, item) if m not in before]
            if len(new) == 1:
                return new[0]
            status = read(cid, {"fields": "status_code"}).get("status_code")
            if new or status != "FINISHED" or n:
                raise Later(f"Unclear answer when publishing ({e}); container status {status}, {len(new)} new posts")


# ---- one run ----

def note(key, text):
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"{key}<<__END__\n{redact(text)}\n__END__\n")
    print(f"[{key}] {redact(text)}")


def resolve(ig, item):
    """An earlier run was cut off after it said "publishing". The container knows whether the post went out."""
    if not item.get("container"):
        raise Stop(f"{item['id']}: an earlier run was cut off while publishing. Check the account by hand.")
    status = read(item["container"], {"fields": "status_code"}).get("status_code")
    if status == "PUBLISHED":
        edge = "stories" if item["type"] == "story" else "media"
        posts = read(f"{ig}/{edge}", {"fields": "id,timestamp", "limit": "10"}).get("data", [])
        done = {p["media_id"] for p in load(LEDGER)["items"]}
        since = dt.datetime.fromisoformat(item["started"]) - dt.timedelta(minutes=2)
        new = [m for m in posts if m["id"] not in done and m.get("timestamp") and dt.datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z") >= since]
        if len(new) == 1:
            return new[0]["id"]
        raise Stop(f"{item['id']} went out, but its number was not found ({len(new)} candidates). Check the account by hand.")
    if status in ("FINISHED", "ERROR", "EXPIRED"):
        return None  # never went out: it may be tried again
    raise Later(f"{item['id']}: container is {status}")


def keep(queue, ledger, message, *items):
    """Writes the files and saves them, with the fields of the changed items for a replay."""
    save(QUEUE, queue)
    save(LEDGER, ledger)
    push(message, {"status": queue["status"], "items": {i["id"]: {k: i[k] for k in ("status", "tries", "container", "started") if k in i} for i in items}})


def record(queue, ledger, item, media_id):
    item["status"] = "published"
    ledger["items"].append({"id": item["id"], "type": item["type"], "media_id": media_id, "dna": item.get("dna"),
                            "published_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")})
    keep(queue, ledger, f"Published {item['id']}", item)
    note("published", item["id"])


def low(queue, now):
    """One warning a day when fewer than low_queue_days are ready."""
    ahead = [when(i) for i in queue["items"] if i["status"] == "ready"]
    left = (max(ahead) - now).total_seconds() / 86400 if ahead else 0
    if left < STUDIO["refill"]["low_queue_days"]:
        note("low", f"{max(0, left):.1f}")


def main(now=None):
    dry, test = os.environ.get("DRY_RUN", "1") != "0", os.environ.get("TEST_ITEM", "").strip()
    now = now or dt.datetime.now(dt.timezone.utc)
    queue, ledger, cfg = load(QUEUE), load(LEDGER), STUDIO
    if queue["status"] != "active":
        print(f"Queue is {queue['status']}; nothing published.")
        return 0
    item = ig = None
    try:
        stuck = [i for i in queue["items"] if i["status"] == "publishing"]
        if stuck and dry:
            raise Stop(f"{stuck[0]['id']} is in the middle of publishing")
        for item in stuck:
            ig = ig or account()
            media_id = resolve(ig, item)
            if media_id:
                record(queue, ledger, item, media_id)
                return 0
            item["status"] = "ready"
            keep(queue, ledger, f"{item['id']} never went out, back to the queue", item)
        item = None
        # Also a few minutes ahead: Instagram takes time to prepare a video, and it must not come out after the hour.
        why = settings.blackout(now) or settings.blackout(now + dt.timedelta(minutes=15))
        if why:
            print(f"Nothing goes out now: {why}.")
            return 0
        if test:
            done = {p["id"] for p in ledger["items"]}
            item = next((i for i in queue["items"] if i["id"] == test and i["status"] == "ready" and test not in done), None)
            late = []
            if not item:
                raise Stop(f"No unpublished item called {test}")
        else:
            # A feature that was taken back in product_truth.json: its pieces wait for a person, the rest goes on.
            held = [i for i in queue["items"] if i["status"] == "ready" and when(i) <= now and settings.untrue(i)]
            for i in held:
                i["status"] = "held"
            if held and not dry:
                keep(queue, ledger, "Hold pieces that are not true any more", *held)
            if held:
                note("held", "\n".join(f"- `{i['id']}`: {settings.untrue(i)}" for i in held))
            item, late = pick(queue, ledger, now)
        if late and not dry:
            for i in late:
                i["status"] = "skipped_late"
            keep(queue, ledger, f"Skip items that are more than {PUB['max_late_hours']} hours late", *late)
        if late:
            note("late", "\n".join(f"- `{i['id']}` ({i['publish_at']})" for i in late))
        low(queue, now)
        if not item:
            print("Nothing due.")
            return 0
        print(f"Due: {item['id']} ({item['type']}, {item['publish_at']})")
        check_item(item, cfg["media_base"])
        if dry:
            print("DRY_RUN: media is reachable, nothing was sent to Instagram.")
            return 0
        ig = ig or account()
        cid = prepare(ig, item, cfg["media_base"])
        before = recent_ids(ig, item)
        # Saved before the post goes out: whatever happens next, no later run can post it again blindly.
        item.update(status="publishing", container=cid, started=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"))
        keep(queue, ledger, f"Publishing {item['id']}", item)
        record(queue, ledger, item, publish(ig, item, cid, before))
        return 0
    except (Stop, Later, Unclear) as e:
        if dry:
            print(f"DRY_RUN: would stop: {redact(str(e))}")
            return 1
        # Meta was busy: the item keeps its place, and the next run tries again.
        if isinstance(e, Later) and item:
            item["tries"] = item.get("tries", 0) + 1
            if item["tries"] < PUB["max_tries"]:
                try:
                    keep(queue, ledger, f"{item['id']}: try {item['tries']} did not work, again in the next run", item)
                    print(f"::warning::{item['id']} waits for the next run (try {item['tries']}): {redact(str(e))}")
                    return 0
                except Stop as err:
                    e = err
        queue["status"] = "paused"
        note("failed", f"{item['id'] if item else 'queue'}: {e}")
        try:
            keep(queue, ledger, "Pause the queue after a failure", *([item] if item else []))
        except Stop as err:
            print(err)
        return 1


if __name__ == "__main__":
    sys.exit(main())
