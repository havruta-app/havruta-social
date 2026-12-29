"""Rules every queued item must meet (times, files, captions). Run before each push of new content."""
import datetime as dt
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import settings as S
from publish import ROOT, Later, Stop, check_media, load, when

# Everything here comes from config/: change it there, not in this file.
SLOTS = {(kind, S.DAYS.index(d), h) for kind, days in S.STUDIO["slots"].items() for d, hours in days.items() for h in hours}
WARM_UP = {tuple(x) for x in S.STUDIO["warm_up"]["extra"]}
FULL_FROM = S.STUDIO["warm_up"]["until"]
TRACKS = {k: v["topics"] for k, v in S.TRACKS["tracks"].items()}
TRACKS_FROM = S.TRACKS["start"]
GAP = lambda tr: dt.timedelta(hours=S.track(tr)["same_type_cooldown_hours"] * min(1, (len(S.ON) / 5) ** 1.2))  # fewer tracks, less distance
SPACE = S.STUDIO["spacing"]
DNA = {"track", "generation", "parent_id", "source", "template", "topic", "concept", "hook_type", "hook_formula", "cta_trigger", "duration_sec", "duration_bucket", "post_hour", "is_trial_reel"}
NEW = {"theme_skin", "audio_bed", "has_live_clip"}  # since 31 Dec 2026
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50]")


def track_clash(a, b):
    """Two items (type, time, track). 36 hours between pieces of one format, and never twice on one day in any format.
    36 hours across all formats together cannot work: Sunday to Monday has 8 posts and there are 5 tracks. With fewer tracks switched on, both rules give way."""
    if a[2] != b[2] or not a[2]: return False
    return len(S.ON) >= 5 and a[1].date() == b[1].date() or a[0] == b[0] and abs(a[1] - b[1]) < GAP(a[2])


def track_crowd(items, track):
    """The first 7 days in which a track has more than its share of the posts (from 10 posts on) or too many reels."""
    s = sorted(items, key=lambda x: x[1])
    for _, start, _ in s:
        w = [x for x in s if start <= x[1] < start + dt.timedelta(days=7)]; mine = [x for x in w if x[2] == track]
        if len(w) >= 10 and len(mine) > S.share(track) * len(w) or sum(x[0] == "reel" for x in mine) > S.reels(track): return f"{start:%d %b}: {len(mine)} of {len(w)} posts"


def problems(queue, root=ROOT, cfg=None, plan=None):
    """plan = the ids that are being added. The calendar and track rules are for them only: a change in config/ never
    breaks what is already queued. Without plan: files, captions, claims and rest days of everything that is ready."""
    cfg = cfg or S.STUDIO
    out, ids, last, hooks, seek = [], set(), {}, set(), []
    state = load(ROOT / "algo/state.json") if (ROOT / "algo/state.json").is_file() else {}
    dead = state.get("deprecated", {})
    live = [i for i in queue["items"] if i["status"] not in S.DEAD]
    lanes = [(i["type"], when(i), (i.get("dna") or {}).get("track")) for i in live]
    for tr in sorted({(i.get("dna") or {}).get("track") for i in live if i["id"] in (plan or ())} & set(TRACKS)):
        crowd = track_crowd(lanes, tr)
        if crowd: out.append(f"track {tr} is crowded in the 7 days from {crowd} (limits: config/tracks.json)")
    for i in queue["items"]:
        def bad(m): out.append(f"{i['id']}: {m}")
        if i["status"] == "published" and (i.get("dna") or {}).get("generation", 1) < 1: continue  # from before the current rules
        t, cap, new = when(i), i["caption"], i["id"] in (plan or ())
        if i["id"] in ids: bad("id used twice")
        ids.add(i["id"])
        if i["status"] == "reserve": continue  # waiting outside the calendar: checked again when it gets a slot
        if new and any(o is not i and o["status"] == "ready" and o["publish_at"] == i["publish_at"] for o in live): bad(f"the slot {t:%Y-%m-%d %H:%M} is taken twice")
        if new and (i["type"], t.weekday(), t.strftime("%H:%M")) not in SLOTS and (i["type"], t.strftime("%Y-%m-%dT%H:%M")) not in WARM_UP: bad(f"not a planned slot: {t}")
        if i["status"] == "ready" and S.blackout(t): bad(f"nothing is published then: {S.blackout(t)}")
        files = i["media"] + ([i["cover"]] if i.get("cover") else [])
        if plan is None and i["status"] == "ready": seek += [(i["id"], f) for f in files if not (root / f).is_file()]
        if i["type"] == "carousel":
            if not 2 <= len(i["media"]) <= 10: bad("2 to 10 images")
            if len(i.get("alt", [])) != len(i["media"]): bad("alt text for every image")
        if i["type"] != "story":
            if len(re.findall(r"#\S+", cap)) > S.TRUTH["max_hashtags"]: bad(f"more than {S.TRUTH['max_hashtags']} hashtags")
            if len(EMOJI.findall(cap)) > S.TRUTH["max_emoji"]: bad("more than one emoji")
            if "בביו" not in cap: bad("no call to action")
            if len(cap) > 2200: bad("caption too long")
        if plan is not None and i["status"] == "ready" and S.untrue(i): bad(f"not allowed by product_truth.json: {S.untrue(i)}")  # one that is already queued: the publisher holds it by itself
        d = i.get("dna") or {}
        if DNA - set(d): bad(f"dna is missing {sorted(DNA - set(d))}"); continue
        if i["status"] == "ready" and t.strftime("%Y-%m-%d") >= TRACKS_FROM and NEW - set(d): bad(f"dna is missing {sorted(NEW - set(d))}")
        if i["status"] == "ready" and d["track"] in TRACKS and new and d["track"] not in S.ON: bad(f"track {d['track']} is switched off")
        if d["track"] not in TRACKS: bad(f"no track {d['track']}"); continue
        if d["topic"] not in TRACKS[d["track"]] and any(d["topic"] in v for v in TRACKS.values()): bad(f"topic {d['topic']} belongs to another track than {d['track']}")
        if (d["source"] == "mutation") != bool(d["parent_id"]): bad("a mutation, and only a mutation, has a parent_id")
        if d["is_trial_reel"] and not (cfg["trial_reels_enabled"] and i["type"] == "reel"): bad("trial reels are off")
        for g in ("template", "topic"):
            if new and f"{g}:{d[g]}" in dead: bad(f"{g} {d[g]} is deprecated")
        for o in live:
            od = o.get("dna") or {}
            if o is i or o["id"] < i["id"]: continue
            if not (new or o["id"] in (plan or ())): continue
            days = abs((when(o).date() - t.date()).days)
            if max(when(o), t).strftime("%Y-%m-%d") >= TRACKS_FROM and "ready" in (i["status"], o["status"]) and track_clash((i["type"], t, d["track"]), (o["type"], when(o), od.get("track"))): bad(f"track {d['track']} again too close to {o['id']}")
            if od.get("concept") == d["concept"] and days < SPACE["same_concept_days"]: bad(f"same concept as {o['id']}, less than {SPACE['same_concept_days']} days apart")
            if o["type"] == i["type"] == "reel" and days == 0 and (od.get("template") == d["template"] != "voice_story" or od.get("topic") == d["topic"] or abs(when(o) - t) < dt.timedelta(hours=SPACE["reels_hours"])):
                bad(f"too close to {o['id']}: two reels a day need another template, another topic and {SPACE['reels_hours']} hours")
        if i["type"] == "reel":
            if not i.get("cover"): bad("a reel needs a cover")
            hook = cap.split("\n")[0]
            if hook in hooks: bad("same opening line as another reel")
            hooks.add(hook)
            src = i["origin"].split()[0]
            if src in last and t - last[src] < dt.timedelta(days=SPACE["same_file_days"]): bad(f"{src} repeats within {SPACE['same_file_days']} days")
            last[src] = t

    def served(x):  # main holds no media: look at the public address
        try: check_media(cfg["media_base"] + x[1], "video/mp4" if x[1].endswith(".mp4") else "image/jpeg")
        except (Stop, Later) as e: return f"{x[0]}: {e}"
    with ThreadPoolExecutor(12) as ex: out += [m for m in ex.map(served, seek) if m]
    return out


if __name__ == "__main__":
    # --plan FILE id,id: a queue that is not made yet, with these new items
    plan = sys.argv[sys.argv.index("--plan") + 1:] if "--plan" in sys.argv else None
    found = problems(load(Path(plan[0]) if plan else ROOT / "queue.json"), plan=plan and plan[1].split(","))
    print("\n".join(found) or "Queue: ok")
    sys.exit(bool(found))
