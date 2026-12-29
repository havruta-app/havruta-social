"""Rules every queued item must meet (times, files, captions). Run before each push of new content."""
import datetime as dt
import re
import sys
from publish import ROOT, load, when

SLOTS = {("reel", 6, "19:07"), ("reel", 1, "19:07"), ("reel", 3, "19:07"), ("carousel", 2, "13:07"),
         ("story", 0, "20:07"), ("story", 2, "20:07"), ("story", 3, "13:07")}  # Monday is 0
BANNED = ["Google Calendar", "יומן Google", "יומן גוגל", "בקרוב", "דקות ואתם", "אוניברסיטת תל אביב", "בן-גוריון", "בן גוריון",
          "האוניברסיטה העברית", "מוודל", "הכי טוב"]
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50]")
BLOCKED_DAYS = {"2027-05-04", "2027-05-11", "2027-05-12"}  # Holocaust day, Memorial day eve and day (check yearly)


def problems(queue, root=ROOT):
    out, ids, last = [], set(), {}
    for i in queue["items"]:
        def bad(m): out.append(f"{i['id']}: {m}")
        t, cap = when(i), i["caption"]
        if i["id"] in ids: bad("id used twice")
        ids.add(i["id"])
        if (i["type"], t.weekday(), t.strftime("%H:%M")) not in SLOTS: bad(f"not a planned slot: {t}")
        if t.strftime("%Y-%m-%d") in BLOCKED_DAYS: bad("memorial day")
        files = i["media"] + ([i["cover"]] if i.get("cover") else [])
        for f in files:
            if not (root / f).is_file(): bad(f"missing {f}")
        if i["type"] == "carousel":
            if not 2 <= len(i["media"]) <= 10: bad("2 to 10 images")
            if len(i.get("alt", [])) != len(i["media"]): bad("alt text for every image")
        if i["type"] != "story":
            if not 3 <= len(re.findall(r"#\S+", cap)) <= 6: bad("3 to 6 hashtags")
            if len(EMOJI.findall(cap)) > 1: bad("more than one emoji")
            if "בביו" not in cap: bad("no call to action")
            if len(cap) > 2200: bad("caption too long")
        for w in BANNED:
            if w in cap: bad(f"banned text: {w}")
        if i["type"] == "reel":
            src = i["source"].split()[0]
            if src in last and t - last[src] < dt.timedelta(weeks=6): bad(f"{src} repeats within 6 weeks")
            last[src] = t
    return out


if __name__ == "__main__":
    found = problems(load(ROOT / "queue.json"))
    print("\n".join(found) or "Queue: ok")
    sys.exit(bool(found))
