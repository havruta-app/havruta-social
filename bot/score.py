"""Fitness score, the same way every time. Writes the tables in learnings.md; the hypotheses below them are written by hand.

engagement = shares*5 + saved*4 + comments*3 + likes      (stories: shares*5 + replies*3)
Each part is compared with the median of its own media type: r = value / (value + median), so 0.5 is typical.
Reels:            50% engagement per person reached, 30% views, 20% watched part (average watch time / length)
Carousels, stories: 60% engagement per person reached, 40% views
fitness = 100 * that. 50 = typical for its type. Reels and carousels at +72h, stories at +20h.
"""
import sys
from collections import defaultdict
from statistics import median

import publish as p

FILE = p.ROOT / "learnings.md"
A, B = "<!-- scores:start -->", "<!-- scores:end -->"
SMOOTH = 20          # a like from 3 viewers must not beat 30 likes from 900
MIN_REELS, MIN_REACH = 6, 100  # before this, differences are noise and nothing is mutated


def parts(kind, m, dna):
    n = lambda k: m.get(k) or 0
    eng = n("shares") * 5 + n("replies") * 3 if kind == "story" else n("shares") * 5 + n("saved") * 4 + n("comments") * 3 + n("likes")
    out = {"engagement": 100 * eng / (n("reach") + SMOOTH), "views": n("views")}
    if kind == "reel" and dna.get("duration_sec") and m.get("ig_reels_avg_watch_time") is not None:
        out["watched"] = m["ig_reels_avg_watch_time"] / 1000 / dna["duration_sec"]
    return out


def score(ledger, store):
    dna = {i["id"]: i.get("dna") or {} for i in ledger["items"]}
    rows = [dict(id=s["id"], type=s["type"], dna=dna.get(s["id"], {}), m=s["metrics"], parts=parts(s["type"], s["metrics"], dna.get(s["id"], {})))
            for s in store["snapshots"] if s["slot"] == ("20h" if s["type"] == "story" else "72h") and s["metrics"].get("views") is not None]
    by = defaultdict(list)
    for r in rows:
        by[r["type"]].append(r)
    for kind, group in by.items():
        w = {"engagement": .5, "views": .3, "watched": .2} if kind == "reel" else {"engagement": .6, "views": .4}
        mid = {k: median([r["parts"][k] for r in group if k in r["parts"]] or [0]) for k in w}
        for r in group:
            have = {k: v for k, v in w.items() if k in r["parts"]}
            rel = {k: (r["parts"][k] / (r["parts"][k] + mid[k]) if r["parts"][k] + mid[k] else .5) for k in have}
            r["fitness"] = round(100 * sum(rel[k] * have[k] for k in have) / sum(have.values()), 1)
    return sorted(rows, key=lambda r: (r["type"], -r["fitness"], r["id"]))


def ready(rows):
    reels = [r for r in rows if r["type"] == "reel"]
    return len(reels) >= MIN_REELS and median([r["m"].get("reach") or 0 for r in reels]) >= MIN_REACH


def report(rows):
    out = [A, "## Scores", "", f"Enough data to choose winners: **{'yes' if ready(rows) else 'no'}** "
           f"(needs {MIN_REELS} reels measured at +72h with a median reach of {MIN_REACH}).", ""]
    if not rows:
        return "\n".join(out + ["No measured items yet.", B])
    out += ["| Item | Gen | Fitness | Views | Reach | Shares | Saved | Watched | Skipped |", "|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        m, w = r["m"], r["parts"].get("watched")
        out.append(f"| {r['id']} | {r['dna'].get('generation', '')} | **{r['fitness']}** | " + " | ".join(str(m.get(k, "–")) for k in ("views", "reach", "shares", "saved"))
                   + f" | {f'{w:.0%}' if w is not None else '–'} | {m.get('reels_skip_rate', '–')} |")
    out += ["", "### Average by trait (reels)", ""]
    for trait in ("hook_type", "pillar", "format_variant", "source"):
        g = defaultdict(list)
        for r in rows:
            if r["type"] == "reel":
                g[r["dna"].get(trait)].append(r["fitness"])
        if g:
            out.append(f"- **{trait}**: " + ", ".join(f"{k} {sum(v) / len(v):.0f} (n={len(v)})" for k, v in sorted(g.items(), key=lambda x: -sum(x[1]) / len(x[1]))))
    return "\n".join(out + [B])


if __name__ == "__main__":
    rows = score(p.load(p.LEDGER), p.load(p.ROOT / "metrics.json"))
    text = FILE.read_text(encoding="utf-8")
    FILE.write_text(text[:text.index(A)] + report(rows) + text[text.index(B) + len(B):], encoding="utf-8")
    print(report(rows))
    sys.exit(0)
