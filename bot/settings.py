"""The only door to config/*.json for the Python side."""
import datetime as dt
import json
import os
import zoneinfo
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OWN = os.environ.get("HAVRUTA_CONFIG")  # the tests bring their own settings, so changing ours never breaks them
load = lambda f: json.loads((Path(OWN if OWN and f.startswith("config/") else ROOT) / f).read_text(encoding="utf-8"))
STUDIO, TRACKS, ALGO, TRUTH, CALENDAR = (load(f"config/{n}.json") for n in ("studio", "tracks", "algo", "product_truth", "calendar_moments"))
TZ = zoneinfo.ZoneInfo(STUDIO["timezone"])
DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]  # Python counts from Monday


def track(name):
    """A track with the defaults filled in."""
    return {**TRACKS["defaults"], **TRACKS["tracks"][name]}


ON = [k for k, v in TRACKS["tracks"].items() if v["enabled"]]
# With few tracks switched on, 30% each cannot fill a week: the share grows just enough.
share = lambda name: max(track(name)["max_weekly_share"], 1.5 / max(1, len(ON)) if len(ON) < 5 else 0)
reels = lambda name: max(track(name)["max_weekly_reels"], round(share(name) * sum(map(len, STUDIO["slots"]["reel"].values()))))
BANNED = [w for c in TRUTH["banned_claims"] for w in c["words"]] + TRUTH["banned_ai_cliches"]
DEAD = ("skipped_late", "held", "reserve")  # reserve: an automatic reel that made room for a Voice Story


def untrue(item):
    """Why a queued piece may not go out any more, after a change in product_truth.json. None = fine."""
    gone = [f for f in item.get("features", []) if TRUTH["allowed_features"].get(f, {}).get("status") not in ("live", "dev")]
    words = [w for w in BANNED if w in item.get("caption", "")]
    return ", ".join(gone + words) or None


def usable(piece):
    """Can this piece of the backlog be offered with the settings as they are now?"""
    text = json.dumps(piece, ensure_ascii=False)
    off = [s for f in TRUTH["allowed_features"].values() if f["status"] == "off" for s in f["shows"]]
    return piece["track"] in ON and load("generators/registry.json")["templates"].get(piece["template"], {}).get("enabled") and not any(f'"{s}' in text for s in off) and not any(w in text for w in BANNED)


def blackout(t):
    """Why nothing may be published at this moment, or None. t = a time with a zone."""
    t = t.astimezone(TZ)
    now, here = t.strftime("%Y-%m-%dT%H:%M"), (t.weekday(), t.strftime("%H:%M"))
    at = lambda s: (DAYS.index(s.split()[0]), s.split()[1])
    for w in CALENDAR["hard_blackout_windows"]:
        if w["from"][0].isdigit():
            if w["from"] <= now < w["to"]:
                return w["why"]
        else:  # every week, such as "fri 14:00"
            a, b = at(w["from"]), at(w["to"])
            if (a <= here < b) if a <= b else (here >= a or here < b):
                return w["why"]
    return None


def moments(now, days=10):
    """What is coming in the next days, or running now. The short ones first: a season is there every day."""
    a = now.astimezone(TZ).date()
    b, day = a + dt.timedelta(days=days), dt.date.fromisoformat
    near = [m for m in CALENDAR["cultural_and_academic_moments"] if day(m["from"]) <= b and day(m.get("to", m["from"])) >= a]
    return sorted(near, key=lambda m: (day(m.get("to", m["from"])) - day(m["from"]) > dt.timedelta(days=7), m["from"]))
