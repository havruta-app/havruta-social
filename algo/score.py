"""Virality score. The same numbers always give the same score. Reels are compared with reels, carousels with carousels, stories with stories.

weighted = shares*8 + saved*6 + comments*5 + likes          (stories: replies count as comments)
rate     = weighted / (views + 50)                          50 keeps two likes from three viewers from looking like a hit
raw      = log1p(views) * (1 + 3*rate) * (0.75 + 0.5*retention) * (0.9 + 0.2*velocity)
retention = r/(r+median r) in its type, r = average watch time / length. No length known: (100 - skip rate) in the same way. Unknown: 0.5
velocity  = v72/v24 - 1, limited to 0..1. Unknown: 0.5
score    = 100 * raw / (raw + median raw of its type)       50 = typical
"""
import math
from collections import defaultdict
from statistics import median

ORDER = {"24h": 1, "72h": 2, "7d": 3, "20h": 2}


def rate(m):
    n = lambda k: m.get(k) or 0
    return (n("shares") * 8 + n("saved") * 6 + (n("comments") + n("replies")) * 5 + n("likes")) / (n("views") + 50)


def rows(ledger, store):
    """One row per item: +72h is final, +24h an early read. The 43 posts from before the machine have one reading at mixed ages."""
    out, snaps = [], defaultdict(dict)
    for s in store.get("snapshots", []):
        if s["metrics"].get("views") is not None:
            snaps[s["id"]][s["slot"]] = s["metrics"]
    for i in ledger["items"]:
        have = snaps.get(i["id"], {})
        slot = next((k for k in ("72h", "20h", "24h") if k in have), None)
        if slot:
            v = have["72h"]["views"] / max(1, have["24h"]["views"]) - 1 if "72h" in have and "24h" in have else None
            out.append(dict(id=i["id"], type=i["type"], at=i["published_at"], dna=i.get("dna") or {}, m=have[slot], slot=slot, early=slot == "24h", velocity=v))
    for b in store.get("baseline", []):
        if b["metrics"].get("views") is not None:
            out.append(dict(id=b["id"], type=b["type"], at=b["published_at"], dna=b.get("dna") or {}, m=b["metrics"], slot="old", early=False, velocity=None))
    return out


def score(ledger, store):
    data, by = rows(ledger, store), defaultdict(list)
    for r in data:
        by[r["type"]].append(r)
    for group in by.values():
        for r in group:
            d, w = r["dna"].get("duration_sec"), r["m"].get("ig_reels_avg_watch_time")
            r["watched"] = w / 1000 / d if d and w is not None else None
        for key in ("watched", "stay"):
            vals = []
            for r in group:
                s = r["m"].get("reels_skip_rate")
                r["stay"] = None if s is None else 100 - s
                if r[key] is not None: vals.append(r[key])
            mid = median(vals) if vals else 0
            for r in group:
                r[key + "_n"] = r[key] / (r[key] + mid) if r[key] is not None and r[key] + mid else None
        for r in group:
            r["retention"] = r["watched_n"] if r["watched_n"] is not None else r["stay_n"] if r["stay_n"] is not None else .5
            v = .5 if r["velocity"] is None else max(0, min(1, r["velocity"]))
            r["raw"] = math.log1p(r["m"]["views"]) * (1 + 3 * rate(r["m"])) * (.75 + .5 * r["retention"]) * (.9 + .2 * v)
        mid = median(r["raw"] for r in group)
        for r in group:
            r["score"] = round(100 * r["raw"] / (r["raw"] + mid), 1) if r["raw"] + mid else 50.0
    return sorted(data, key=lambda r: (r["type"], -r["score"], r["id"]))
