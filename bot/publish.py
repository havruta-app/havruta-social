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
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUEUE, LEDGER = ROOT / "queue.json", ROOT / "published.json"
API = "https://graph.facebook.com/v27.0"  # Instagram API with Unified Login
MAX_LATE = dt.timedelta(hours=12)
POLL_EVERY, POLL_TIMES = 60, 10


class Stop(Exception):
    """Something a person has to look at. Pauses the queue."""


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


def push(message, files=("queue.json", "published.json")):
    """Commits the given files. Local runs and tests (no GIT_PUSH) skip it."""
    if os.environ.get("GIT_PUSH") != "1":
        return
    def git(*a):
        return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True)
    git("add", *files)
    git("commit", "-m", message)
    for n in range(4):
        if git("push", "origin", "HEAD:main").returncode == 0:
            return
        git("pull", "--rebase", "origin", "main")
        time.sleep(3 * (n + 1))
    raise Stop("Could not save the queue to the repository")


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
        raise (Unclear if e.code >= 500 or err.get("is_transient") else Stop)(f"{method} {path.split('?')[0]}: {text}")
    except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
        raise Unclear(f"{method} {path}: {redact(str(e))}")


def read(path, params=None):
    """GET is safe to repeat."""
    for n in range(3):
        try:
            return api("GET", path, params)
        except Unclear as e:
            if n == 2:
                raise Stop(str(e))
            time.sleep(10)


def account():
    want = load(ROOT / "config.json")["username"]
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
        raise Stop(f"Media file is not reachable: {url} ({e})")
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
                raise Stop(str(e))
            time.sleep(15)


def wait(cid):
    for _ in range(POLL_TIMES):
        s = read(cid, {"fields": "status_code,status"})
        if s.get("status_code") == "FINISHED":
            return
        if s.get("status_code") in ("ERROR", "EXPIRED"):
            raise Stop(f"Instagram rejected the media: {s.get('status')}")
        time.sleep(POLL_EVERY)
    raise Stop("Instagram did not finish processing the media in time")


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


def publish(ig, item, cid):
    """Never posts twice: after an unclear answer it looks at the container and the account first."""
    before = set(recent_ids(ig, item))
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
                raise Stop(f"Unclear answer when publishing ({e}); container status {status}, "
                           f"{len(new)} new posts. Check the account by hand before anything else.")


# ---- one run ----

def note(key, text):
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"{key}<<__END__\n{redact(text)}\n__END__\n")
    print(f"[{key}] {redact(text)}")


def main(now=None):
    dry, test = os.environ.get("DRY_RUN", "1") != "0", os.environ.get("TEST_ITEM", "").strip()
    now = now or dt.datetime.now(dt.timezone.utc)
    queue, ledger, cfg = load(QUEUE), load(LEDGER), load(ROOT / "config.json")
    if queue["status"] != "active":
        print(f"Queue is {queue['status']}; nothing published.")
        return 0
    item = None
    try:
        stuck = [i["id"] for i in queue["items"] if i["status"] == "publishing"]
        if stuck:
            raise Stop(f"{', '.join(stuck)}: an earlier run was cut off while publishing. Check the account by hand.")
        if test:
            done = {p["id"] for p in ledger["items"]}
            item = next((i for i in queue["items"] if i["id"] == test and i["status"] == "ready" and test not in done), None)
            late = []
            if not item:
                raise Stop(f"No unpublished item called {test}")
        else:
            item, late = pick(queue, ledger, now)
        if late and not dry:
            for i in late:
                i["status"] = "skipped_late"
            save(QUEUE, queue)
            push("Skip items that are more than 12 hours late")
        if late:
            note("late", "\n".join(f"- `{i['id']}` ({i['publish_at']})" for i in late))
        if not item:
            print("Nothing due.")
            return 0
        print(f"Due: {item['id']} ({item['type']}, {item['publish_at']})")
        check_item(item, cfg["media_base"])
        if dry:
            print("DRY_RUN: media is reachable, nothing was sent to Instagram.")
            return 0
        ig = account()
        cid = prepare(ig, item, cfg["media_base"])
        # Saved before the post goes out: whatever happens next, no later run can post it again.
        item["status"] = "publishing"
        save(QUEUE, queue)
        push(f"Publishing {item['id']}")
        media_id = publish(ig, item, cid)
        item["status"] = "published"
        ledger["items"].append({"id": item["id"], "type": item["type"], "media_id": media_id, "dna": item.get("dna"),
                                "published_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")})
        save(QUEUE, queue)
        save(LEDGER, ledger)
        push(f"Published {item['id']}")
        note("published", item["id"])
        return 0
    except (Stop, Unclear) as e:
        if dry:
            print(f"DRY_RUN: would stop: {redact(str(e))}")
            return 1
        queue["status"] = "paused"
        save(QUEUE, queue)
        note("failed", f"{item['id'] if item else 'queue'}: {e}")
        try:
            push("Pause the queue after a failure")
        except Stop as err:
            print(err)
        return 1


if __name__ == "__main__":
    sys.exit(main())
