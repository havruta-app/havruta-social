"""Rules every queued item must meet (times, files, captions). Run before each push of new content."""
import datetime as dt
import re
import sys
from publish import ROOT, Stop, check_media, load, when

SLOTS = {("reel", 6, "19:07"), ("reel", 1, "19:07"), ("reel", 3, "19:07"), ("carousel", 2, "13:07"),
         ("story", 0, "20:07"), ("story", 2, "20:07"), ("story", 3, "13:07")}  # Monday is 0
EXTRA = {("reel", 0, "19:07"), ("reel", 2, "19:07")}  # only when config.daily_reels is true
DNA = {"generation", "parent_id", "source", "concept", "pillar", "hook_type", "format_variant", "duration_sec", "cta_type", "is_trial_reel"}
BANNED = ["Google Calendar", "יומן Google", "יומן גוגל", "בקרוב", "דקות ואתם", "אוניברסיטת תל אביב", "בן-גוריון", "בן גוריון",
          "האוניברסיטה העברית", "מוודל", "הכי טוב"]
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50]")
BLOCKED_DAYS = {"2027-05-04", "2027-05-11", "2027-05-12"}  # Holocaust day, Memorial day eve and day (check yearly)


def problems(queue, root=ROOT, cfg=None):
    cfg = cfg or load(ROOT / "config.json")
    out, ids, last, hooks = [], set(), {}, set()
    slots = SLOTS | (EXTRA if cfg.get("daily_reels") else set())
    live = [i for i in queue["items"] if i["status"] != "skipped_late"]
    for i in queue["items"]:
        def bad(m): out.append(f"{i['id']}: {m}")
        t, cap = when(i), i["caption"]
        if i["id"] in ids: bad("id used twice")
        ids.add(i["id"])
        if (i["type"], t.weekday(), t.strftime("%H:%M")) not in slots: bad(f"not a planned slot: {t}")
        if t.strftime("%Y-%m-%d") in BLOCKED_DAYS: bad("memorial day")
        files = i["media"] + ([i["cover"]] if i.get("cover") else [])
        for f in files:
            if not (root / f).is_file() and i["status"] == "ready":  # main holds no media: look at the public address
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
        for o in live:
            if o is not i and o["id"] > i["id"] and (o.get("dna") or {}).get("concept") == d["concept"] and abs((when(o).date() - t.date()).days) <= 1:
                bad(f"same concept as {o['id']} on the same or the next day")
        if i["type"] == "reel":
            if not i.get("cover"): bad("a reel needs a cover")
            hook = cap.split("\n")[0]
            if hook in hooks: bad("same opening line as another reel")
            hooks.add(hook)
            src = i["origin"].split()[0]
            if d["source"] != "mutation" and src in last and t - last[src] < dt.timedelta(weeks=6): bad(f"{src} repeats within 6 weeks")
            last[src] = t
    return out


if __name__ == "__main__":
    found = problems(load(ROOT / "queue.json"))
    print("\n".join(found) or "Queue: ok")
    sys.exit(bool(found))
