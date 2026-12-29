"""Rules every queued item must meet (times, files, captions). Run before each push of new content."""
import datetime as dt
import re
import sys
from pathlib import Path
from publish import ROOT, Stop, check_media, load, when

# (type, weekday, time) with Monday = 0. Reels: 2 a day Sunday to Thursday, 1 on Friday morning, 1 on Saturday night.
WEEK = [6, 0, 1, 2, 3]
SLOTS = {("reel", d, h) for d in WEEK for h in ("12:37", "19:37")} | {("reel", 4, "11:07"), ("reel", 5, "20:37")} \
    | {("carousel", d, "16:07") for d in (6, 0, 2, 3)} | {("story", d, "21:07") for d in WEEK} | {("story", 4, "12:37"), ("story", 5, "21:37")}
WARM_UP = {("carousel", "2027-01-01T09:07")}  # the first three days had fewer posts
FULL_FROM = "2027-01-02"
DNA = {"generation", "parent_id", "source", "template", "topic", "concept", "hook_type", "hook_formula", "cta_trigger", "duration_sec", "duration_bucket", "post_hour", "is_trial_reel"}
BANNED = ["Google Calendar", "יומן Google", "יומן גוגל", "בקרוב", "דקות ואתם", "אוניברסיטת תל אביב", "בן-גוריון", "בן גוריון",
          "האוניברסיטה העברית", "מוודל", "הכי טוב"]
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50]")
BLOCKED_DAYS = {"2027-05-04", "2027-05-11", "2027-05-12"}  # Holocaust day, Memorial day eve and day (check yearly)


def problems(queue, root=ROOT, cfg=None, plan=False):
    cfg = cfg or load(ROOT / "config.json")
    out, ids, last, hooks = [], set(), {}, set()
    state = load(ROOT / "algo/state.json") if (ROOT / "algo/state.json").is_file() else {}
    dead = state.get("deprecated", {})
    live = [i for i in queue["items"] if i["status"] != "skipped_late"]
    for i in queue["items"]:
        def bad(m): out.append(f"{i['id']}: {m}")
        if i["status"] == "published" and (i.get("dna") or {}).get("generation", 1) < 1: continue  # from before the current rules
        t, cap = when(i), i["caption"]
        if i["id"] in ids: bad("id used twice")
        ids.add(i["id"])
        if plan and i["status"] == "ready" and any(o is not i and o["status"] == "ready" and o["publish_at"] == i["publish_at"] for o in live): bad(f"the slot {t:%Y-%m-%d %H:%M} is taken twice")
        if (i["type"], t.weekday(), t.strftime("%H:%M")) not in SLOTS and (i["type"], t.strftime("%Y-%m-%dT%H:%M")) not in WARM_UP: bad(f"not a planned slot: {t}")
        if t.strftime("%Y-%m-%d") in BLOCKED_DAYS: bad("memorial day")
        files = i["media"] + ([i["cover"]] if i.get("cover") else [])
        for f in files:
            if not plan and not (root / f).is_file() and i["status"] == "ready":  # main holds no media: look at the public address
                try: check_media(cfg["media_base"] + f, "video/mp4" if f.endswith(".mp4") else "image/jpeg")
                except Stop as e: bad(str(e))
        if i["type"] == "carousel":
            if not 2 <= len(i["media"]) <= 10: bad("2 to 10 images")
            if len(i.get("alt", [])) != len(i["media"]): bad("alt text for every image")
        if i["type"] != "story":
            if len(re.findall(r"#\S+", cap)) > 5: bad("more than 5 hashtags")
            if len(EMOJI.findall(cap)) > 1: bad("more than one emoji")
            if "בביו" not in cap: bad("no call to action")
            if len(cap) > 2200: bad("caption too long")
        for w in BANNED:
            if w in cap: bad(f"banned text: {w}")
        d = i.get("dna") or {}
        if DNA - set(d): bad(f"dna is missing {sorted(DNA - set(d))}"); continue
        if (d["source"] == "mutation") != bool(d["parent_id"]): bad("a mutation, and only a mutation, has a parent_id")
        if d["is_trial_reel"] and not (cfg.get("trial_reels") and i["type"] == "reel"): bad("trial reels are off")
        for g in ("template", "topic"):
            if i["status"] == "ready" and f"{g}:{d[g]}" in dead: bad(f"{g} {d[g]} is deprecated")
        for o in live:
            od = o.get("dna") or {}
            if o is i or o["id"] < i["id"]: continue
            days = abs((when(o).date() - t.date()).days)
            if od.get("concept") == d["concept"] and days < 3: bad(f"same concept as {o['id']}, less than 3 days apart")
            if o["type"] == i["type"] == "reel" and days == 0 and (od.get("template") == d["template"] or od.get("topic") == d["topic"] or abs(when(o) - t) < dt.timedelta(hours=6)):
                bad(f"too close to {o['id']}: two reels a day need another template, another topic and 6 hours")
        if i["type"] == "reel":
            if not i.get("cover"): bad("a reel needs a cover")
            hook = cap.split("\n")[0]
            if hook in hooks: bad("same opening line as another reel")
            hooks.add(hook)
            src = i["origin"].split()[0]
            if src in last and t - last[src] < dt.timedelta(weeks=6): bad(f"{src} repeats within 6 weeks")
            last[src] = t
    return out


if __name__ == "__main__":
    plan = "--plan" in sys.argv  # a queue that is not made yet: check everything but the files
    found = problems(load(Path(sys.argv[-1]) if plan else ROOT / "queue.json"), plan=plan)
    print("\n".join(found) or "Queue: ok")
    sys.exit(bool(found))
