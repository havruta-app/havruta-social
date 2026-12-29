"""Collects numbers for published items at equal ages into metrics.json. Never publishes anything.

Reels and carousels: +24h, +72h, +7d. Stories: once, 20 to 24 hours after publishing (Instagram deletes them after that).
A number Instagram does not give yet is written down as unavailable. Only a dead token pauses the queue.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

import publish as p

METRICS = p.ROOT / "metrics.json"
H = dt.timedelta(hours=1)
WINDOWS = {"story": {"20h": (20, 24)}, "post": {"24h": (24, 48), "72h": (72, 96), "7d": (168, 192)}}
COMMON = ["views", "reach", "saved", "shares", "likes", "comments"]
WANTED = {"reel": COMMON + ["ig_reels_avg_watch_time", "ig_reels_video_view_total_time", "reels_skip_rate"],
          "carousel": COMMON + ["follows", "profile_visits"],
          "story": ["views", "reach", "shares", "replies", "navigation", "follows", "profile_visits"]}


class BadToken(Exception):
    pass


class NoPermission(Exception):
    pass


def ask(path, params):
    """(answer, None) or (None, reason)."""
    req = urllib.request.Request(f"{p.API}/{path}?{urllib.parse.urlencode(params)}",
                                 headers={"Authorization": f"Bearer {os.environ['IG_TOKEN'].strip()}"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r), None
    except urllib.error.HTTPError as e:
        try:
            err = json.loads(e.read().decode("utf-8", "replace")).get("error", {})
        except (ValueError, AttributeError):
            err = {}
        msg = p.redact(str(err.get("message") or f"HTTP {e.code}"))[:160]
        if err.get("code") == 190:
            raise BadToken(msg)
        # Code 10 is also "Not enough viewers for the media to show insights": that one is normal.
        if (err.get("code") == 200 or err.get("code") == 10) and re.search("permission", msg, re.I):
            raise NoPermission(msg)
        return None, msg
    except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
        return None, p.redact(str(e))[:160]


def value(row):
    if row.get("values"):
        return row["values"][-1].get("value")
    return (row.get("total_value") or {}).get("value")


def collect(media_id, kind):
    """Asks for everything at once; if Instagram refuses the set, one by one."""
    got, missing = {}, {}
    ans, _ = ask(f"{media_id}/insights", {"metric": ",".join(WANTED[kind])})
    if ans:
        got = {r["name"]: value(r) for r in ans.get("data", [])}
    for m in WANTED[kind]:
        if m not in got:
            one, why = ask(f"{media_id}/insights", {"metric": m})
            rows = (one or {}).get("data") or []
            if rows:
                got[m] = value(rows[0])
            else:
                missing[m] = why or "no data"
    return got, missing


def due(ledger, snaps, now):
    have = {(s["id"], s["slot"]) for s in snaps}
    for item in ledger["items"]:
        age = now - dt.datetime.fromisoformat(item["published_at"])
        for slot, (a, b) in WINDOWS["story" if item["type"] == "story" else "post"].items():
            if (item["id"], slot) not in have and a * H <= age < b * H:
                yield item, slot, age / H


def main(now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    ledger, store = p.load(p.LEDGER), p.load(METRICS)
    new = 0
    try:
        for item, slot, age in due(ledger, store["snapshots"], now):
            got, missing = collect(item["media_id"], item["type"])
            if not got and age + 3 < WINDOWS["story" if item["type"] == "story" else "post"][slot][1]:
                print(f"{item['id']} {slot}: nothing yet, trying again next run ({next(iter(missing.values()), '')})")
                continue
            store["snapshots"].append({"id": item["id"], "type": item["type"], "slot": slot, "age_h": round(age, 1),
                                       "at": now.isoformat(timespec="seconds"), "metrics": got, "unavailable": missing})
            new += 1
            print(f"{item['id']} {slot}: {len(got)} numbers, {len(missing)} unavailable")
    except NoPermission as e:
        print(f"::warning::The token has no insights permission yet: {e}")
    except BadToken as e:
        queue = p.load(p.QUEUE)
        if queue["status"] == "paused":  # already reported
            print("The token does not work, and the queue is already paused.")
            return 0
        queue["status"] = "paused"
        p.save(p.QUEUE, queue)
        p.push("Pause the queue: the token stopped working", {"status": "paused", "items": {}})
        p.note("failed", f"token: {e}")
        return 1
    if new:
        def redo():
            theirs = p.load(METRICS)
            have = {(s["id"], s["slot"]) for s in theirs["snapshots"]}
            theirs["snapshots"] += [s for s in store["snapshots"] if (s["id"], s["slot"]) not in have]
            p.save(METRICS, theirs)
        p.save(METRICS, store)
        p.commit(f"Metrics: {new} new", (METRICS,), redo)
    else:
        print("Nothing new.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
