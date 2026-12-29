"""Puts waiting Voice Stories (voice_ready.json) into the reel slots of queue.json. python voice/schedule.py [--dry]

A Voice Story goes before an automatic reel: the automatic one keeps its files and waits as "reserve".
Never moved aside: published or publishing pieces, holiday pieces (dna.moment), other Voice Stories, and anything
before not_before or within lead_hours. All rules of bot/check_queue.py hold. With nothing of Dor's waiting, a
reserve reel fills an empty slot of the next days, so nothing has to be written again.
"""
import copy
import datetime as dt
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "bot"))
import check_queue as C

CFG = C.S.load("config/voice.json")


def slot_times(now, days):
    """Every reel slot from the first one a change may touch."""
    local = now.astimezone(C.S.TZ)
    start = max(local + dt.timedelta(hours=CFG["lead_hours"]), dt.datetime.fromisoformat(CFG["not_before"]).replace(tzinfo=C.S.TZ))
    for n in range(days + 1):
        d = start.date() + dt.timedelta(days=n)
        for h in sorted(h for kind, wd, h in C.SLOTS if kind == "reel" and wd == d.weekday()):
            t = dt.datetime.fromisoformat(f"{d}T{h}").replace(tzinfo=C.S.TZ)
            if t >= start and not C.S.blackout(t):
                yield t


def attempt(queue, item, t):
    """The queue with this item at this time, or None when a rule says no."""
    q = copy.deepcopy(queue)
    here = [i for i in q["items"] if i["type"] == "reel" and i["status"] not in C.S.DEAD and C.when(i) == t]
    for o in here:
        d = o.get("dna") or {}
        if o["status"] != "ready" or d.get("source") == "voice_story" or d.get("moment") or item["dna"].get("source") != "voice_story":
            return None
        o["status"] = "reserve"
    new = copy.deepcopy(item)
    new.update(status="ready", publish_at=t.isoformat(timespec="seconds"))
    h = t.hour
    new["dna"]["post_hour"] = "morning_11_12" if h < 14 else "afternoon_16" if h < 18 else "evening_19_20"
    q["items"] = [i for i in q["items"] if i["id"] != new["id"]] + [new]
    if any(new["id"] in m or m.startswith("track ") for m in C.problems(q, plan=[new["id"]])):
        return None
    q["items"].sort(key=C.when)
    return q


def schedule(queue, pool, now):
    """(new queue, what still waits, [(id, time)])."""
    placed, waiting = [], []
    for item in pool:
        for t in slot_times(now, 21):
            q = attempt(queue, item, t)
            if q:
                queue = q
                placed.append((item["id"], t.isoformat(timespec="minutes")))
                break
        else:
            waiting.append(item)
    if not pool:
        for t in slot_times(now, CFG["buffer_days"]):
            if any(i["type"] == "reel" and i["status"] not in C.S.DEAD and C.when(i) == t for i in queue["items"]):
                continue
            for item in sorted((i for i in queue["items"] if i["status"] == "reserve"), key=C.when):
                q = attempt(queue, item, t)
                if q:
                    queue = q
                    placed.append((item["id"], t.isoformat(timespec="minutes")))
                    break
    return queue, waiting, placed


if __name__ == "__main__":
    Q, P = ROOT / "queue.json", ROOT / "voice_ready.json"
    pool = json.loads(P.read_text(encoding="utf-8"))
    queue, waiting, placed = schedule(C.load(Q), pool["items"], dt.datetime.now(dt.timezone.utc))
    for i, t in placed:
        print(f"{i} -> {t}")
    print(f"{len(placed)} placed, {len(waiting)} waiting for a slot")
    if "--dry" not in sys.argv and placed:
        Q.write_text(json.dumps(queue, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        pool["items"] = waiting
        P.write_text(json.dumps(pool, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
