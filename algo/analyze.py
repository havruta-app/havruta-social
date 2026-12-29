"""Gene bandit: python algo/analyze.py [--cycle]     Writes algo/state.json, the tables of learnings.md and algo/next_batch_brief.txt.

--cycle  counts this run as a refill (Sunday, Wednesday); only those count for the plateau rule.
Five tracks are tried side by side. Until each has its first 3 reels measured at +72h (cold start) the week is split evenly and no topic is killed.
All the numbers are in config/algo.json and config/tracks.json; the ones here are the start.
For each gene value:  mean = (sum of scores + 2*50) / (n + 2);  ucb = mean + 12*sqrt(ln(N + 1) / (n + 1)).
Killed for 30 days: a template or topic with 3 or more reels/carousels in the bottom quarter of its type, and none in the top quarter.
"""
import datetime as dt
import json
import math
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent / "bot")]
import score as S
import check_queue as C

ROOT = Path(__file__).resolve().parent.parent
load = C.S.load
CFG, REFILL = load("config/algo.json"), C.S.STUDIO["refill"]
BANDIT, KILL, PLATEAU, GEN1 = (CFG[k] for k in ("bandit", "auto_kill", "plateau", "generation_1"))
PLANS = {k: v for k, v in load("generators/registry.json")["templates"].items() if v["enabled"]}
_P = load("batch_spec.schema.json")["properties"]["items"]["items"]["properties"]
GENES = ("track", "template", "theme_skin", "has_live_clip", "topic", "hook_type", "hook_formula", "cta_trigger", "duration_bucket", "post_hour")
KNOWN = {"track": C.S.ON, "template": [k for k, v in PLANS.items() if v["type"] != "story"], "theme_skin": list(load("config/themes.json")["skins"]), "has_live_clip": ["yes", "no"],
         "topic": [x for t in C.S.ON for x in C.TRACKS[t]], **{k: [x for x in _P[k]["enum"] if x != "none"] for k in ("hook_type", "hook_formula", "cta_trigger")},
         "duration_bucket": ["ultra_short_7_10s", "short_11_15s", "mid_16_22s"], "post_hour": ["morning_11_12", "afternoon_16", "evening_19_20"]}
A, B = "<!-- scores:start -->", "<!-- scores:end -->"


def genes(rows):
    posts = [r for r in rows if r["type"] != "story"]
    out = {}
    for g in GENES:
        got = defaultdict(list)
        for r in posts:
            v = r["dna"].get(g)
            if v is not None: got[{True: "yes", False: "no"}.get(v, v)].append(r["score"])
        for k in KNOWN[g]: got.setdefault(k, [])
        n_all = sum(map(len, got.values()))
        t = {}
        for k, v in got.items():
            mean = (sum(v) + BANDIT["prior_items"] * BANDIT["prior_score"]) / (len(v) + BANDIT["prior_items"])
            t[k] = {"n": len(v), "mean": round(mean, 1), "ucb": round(mean + BANDIT["ucb_c"] * math.sqrt(math.log(n_all + 1) / (len(v) + 1)), 1)}
        out[g] = dict(sorted(t.items(), key=lambda x: (-x[1]["ucb"], x[0])))
    return out


def tracks(rows, ledger):
    """What each track did so far. Only pieces of this pipeline count; the old posts were made another way."""
    out = {}
    for t in C.TRACKS:
        r = [x for x in rows if x["dna"].get("track") == t and x["dna"].get("generation", -1) >= 1]; reels = [x for x in r if x["type"] == "reel"]
        w = [x["m"]["ig_reels_avg_watch_time"] / 1000 for x in reels if x["m"].get("ig_reels_avg_watch_time") is not None]
        out[t] = {"published": sum((i.get("dna") or {}).get("track") == t and i["type"] == "reel" for i in ledger["items"]), "measured": sum(not x["early"] for x in reels), "posts": len(r),
                  "views": sum(x["m"]["views"] for x in r), "median": median([x["m"]["views"] for x in reels]) if reels else None, "shares": sum(x["m"].get("shares") or 0 for x in r), "saved": sum(x["m"].get("saved") or 0 for x in r), "watch": round(sum(w) / len(w), 1) if w else None}
    return out


def chilly(stats):
    """Cold start: some track that is switched on does not have its first reels measured yet."""
    return any(stats[t]["measured"] < C.S.track(t)["min_cold_start_reels"] for t in C.S.ON)


def weights(stats, g):
    """Even until every track had its 3 reels; then by UCB, between 10% and 30% of the week."""
    on, low = C.S.ON, {t: C.S.track(t)["min_weekly_share"] for t in C.S.ON}
    if chilly(stats): return {t: round(1 / len(on), 3) for t in on}
    u = {t: math.exp((g["track"][t]["ucb"] - BANDIT["prior_score"]) / BANDIT["softmax_temperature"]) for t in on}; w = {t: v / sum(u.values()) for t, v in u.items()}
    for _ in range(20):  # what is cut from one goes to the others
        w = {t: min(C.S.share(t), max(low[t], v)) for t, v in w.items()}; gap = 1 - sum(w.values()); room = [t for t in w if (w[t] < C.S.share(t) if gap > 0 else w[t] > low[t])]
        if abs(gap) < 1e-6 or not room: break
        for t in room: w[t] += gap / len(room)
    return {t: round(v, 3) for t, v in w.items()}


def kill(rows, now, old, cold=False):
    alive = {k: v for k, v in old.items() if dt.datetime.fromisoformat(v["until"]) > now}
    posts, low, high = [r for r in rows if r["type"] != "story" and not r["early"]], defaultdict(int), defaultdict(int)
    for kind in {r["type"] for r in posts}:
        s = sorted(r["score"] for r in posts if r["type"] == kind)
        if len(s) < KILL["min_sample"]: continue
        q = max(1, int(len(s) * KILL["bottom_share"])); a, b = s[q - 1], s[-q]
        for r in posts:
            if r["type"] == kind:
                for g in ("template", "topic"):
                    if r["dna"].get("source") == "voice_story": continue  # Dor's format is never switched off by the machine
                    k = f"{g}:{r['dna'].get(g)}"
                    low[k] += r["score"] <= a; high[k] += r["score"] >= b
    for k, n in low.items():
        if cold and k.startswith("topic:"): continue
        if n >= KILL["min_items"] and not high[k] and not k.endswith(":None") and k not in alive:
            alive[k] = {"until": (now + dt.timedelta(days=KILL["days"])).isoformat(timespec="seconds"), "why": f"{n} items in the bottom quarter, none in the top"}
    return alive


def gen1(rows, now):
    """Start generation 1: 6 measured reels, and (2 above 100 views, or a leader at twice the median, or 14 days since generation 0)."""
    v = sorted((r["m"]["views"] for r in rows if r["type"] == "reel" and not r["early"]), reverse=True)
    if len(v) < GEN1["min_reels"]: return False, f"{len(v)} of {GEN1['min_reels']} reels measured"
    bar = GEN1["views_bar"]
    if sum(x > bar for x in v) >= GEN1["reels_above_bar"] or v[0] >= GEN1["leader_ratio"] * median(v): return True, f"{sum(x > bar for x in v)} reels above {bar} views, leader {v[0] / max(1, median(v)):.1f}x the median"
    first = min((dt.datetime.fromisoformat(r["at"]) for r in rows if r["dna"].get("generation") == 0), default=now)
    if now - first >= dt.timedelta(days=GEN1["force_after_days"]): return True, f"{GEN1['force_after_days']} days passed with no strong winner: mostly wildcards"
    return False, "no clear winner yet"


def week(rows, now, back=0):
    a, b = now - dt.timedelta(days=7 * (back + 1)), now - dt.timedelta(days=7 * back)
    r = [x for x in rows if x["type"] == "reel" and a <= dt.datetime.fromisoformat(x["at"]) < b]
    v = [x["m"]["views"] for x in r]
    top = max(r, key=lambda x: x["m"]["views"], default=None)
    return {"reels": len(v), "views": sum(v), "median": median(v) if v else 0, "max": max(v, default=0), "top": top and top["id"], "shares": sum(x["m"].get("shares") or 0 for x in r), "saved": sum(x["m"].get("saved") or 0 for x in r)}


def analyze(ledger, store, old, now, cycle=False):
    rows = S.score(ledger, store)
    ok, why = gen1(rows, now)
    hist = list(old.get("cycles", []))
    if cycle: hist.append({"at": now.isoformat(timespec="seconds"), **week(rows, now)})
    # Plateau: neither of the last two refills beat the one before them, in both median and best. Weeks with no measured reel say nothing.
    n = PLATEAU["cycles"]; h = [c for c in hist if c["reels"]][-n - 1:]
    flat = len(h) == n + 1 and all(max(c[k] for c in h[1:]) <= h[0][k] for k in ("median", "max")) and dt.datetime.fromisoformat(h[-1]["at"]) - dt.datetime.fromisoformat(h[0]["at"]) >= dt.timedelta(days=PLATEAU["min_days"])
    mix = CFG["mix"]["shock" if flat or (ok and "mostly wildcards" in why) else "normal"]
    g, tr = genes(rows), tracks(rows, ledger); cold = chilly(tr); dead = kill(rows, now, old.get("deprecated", {}), cold)
    if cold and not flat: mix = CFG["mix"]["cold_start"]
    for k in dead:
        a, b = k.split(":", 1)
        if b in g[a]: g[a][b]["deprecated"] = True
    winners = [{k: r["dna"].get(k) for k in ("track", "template", "theme_skin", "topic", "hook_type", "hook_formula")} | {"id": r["id"], "type": r["type"], "score": r["score"], "views": r["m"]["views"]} for kind in ("reel", "carousel") for r in [r for r in rows if r["type"] == kind and not r["early"]][:4]]
    return rows, {"updated": now.isoformat(timespec="seconds"), "generation_1": {"open": ok, "why": why}, "mutation_shock": flat, "mix": mix, "cold_start": cold, "tracks": tr, "track_weights": weights(tr, g), "deprecated": dead, "winners": winners, "genes": g, "week": week(rows, now), "week_before": week(rows, now, 1), "cycles": hist[-20:]}


def slots(queue, now, days=REFILL["days_ahead"]):
    """Free places of the calendar, from lead_hours ahead to days_ahead (config/studio.json, refill)."""
    taken = {(i["type"], C.when(i).strftime("%Y-%m-%dT%H:%M")) for i in queue["items"] if i["status"] not in C.S.DEAD}
    out, local = [], now.astimezone(C.S.TZ)
    # Reels are Dor's Voice Stories first: the machine only makes them for the next days, and only when none is waiting.
    pool = load("voice_ready.json")["items"] if (ROOT / "voice_ready.json").is_file() else []
    until = local.replace(tzinfo=None) + dt.timedelta(days=load("config/voice.json")["buffer_days"])
    for n in range(days + 1):
        d = (local + dt.timedelta(days=n)).date()
        for kind, wd, h in C.SLOTS:
            at = f"{d}T{h}"
            if kind == "reel" and (pool or dt.datetime.fromisoformat(at) > until): continue
            if wd == d.weekday() and str(d) >= C.FULL_FROM and not C.S.blackout(dt.datetime.fromisoformat(at).replace(tzinfo=C.S.TZ)) and (kind, at) not in taken and dt.datetime.fromisoformat(at) > local.replace(tzinfo=None) + dt.timedelta(hours=REFILL["lead_hours"]): out.append((kind, at))
    return sorted(out, key=lambda x: x[1])


def plan(free, mix):
    """Says which slot exploits, crosses or explores, spread evenly and always the same way."""
    share, got, out = {k: v for k, v in mix.items() if v}, defaultdict(int), {}
    for kind in ("reel", "carousel", "story"):
        for n, (_, at) in enumerate([f for f in free if f[0] == kind], 1):
            k = "explore" if kind == "story" else max(share, key=lambda m: share[m] * n - got[kind, m]); got[kind, k] += 1; out[kind, at] = k
    return out


def lanes(free, queue, want):
    """A track for every free place: the one furthest behind its share that the rules of check_queue.py allow."""
    fixed = [(i["type"], C.when(i), (i.get("dna") or {}).get("track")) for i in queue["items"] if i["status"] not in C.S.DEAD]
    todo = [(k, C.when({"publish_at": at + ":00" + S_OFFSET(at)})) for k, at in free]; left = [20000]
    def go(n, have):
        if n == len(todo): return None if any(C.track_crowd([x for x in have if x[2]], z) for z in want) else []
        left[0] -= 1
        if left[0] < 0: return None
        kind, t = todo[n]; near = [x for x in have if abs(x[1] - t) < dt.timedelta(days=7) and x[2]]
        # Reels are what is being compared, so they are balanced first among themselves.
        def behind(tr, xs): return want[tr] * (len(xs) + 1) - sum(x[2] == tr for x in xs)
        for tr in sorted(want, key=lambda tr: (-round(behind(tr, [x for x in near if x[0] == kind]), 3), -round(behind(tr, near), 3), tr)):
            x = (kind, t, tr)
            if any(C.track_clash(x, y) for y in near): continue
            w = [y for y in near if y[1] <= t] + [x]
            if sum(y[2] == tr and y[0] == "reel" for y in w) > C.S.reels(tr) or len(w) >= 10 and C.track_crowd(have + [x], tr): continue
            rest = go(n + 1, have + [x])
            if rest is not None: return [tr] + rest
        return None
    got = go(0, fixed); return {f: t for f, t in zip(free, got)} if got else {}


def S_OFFSET(at):
    z = dt.datetime.fromisoformat(at).replace(tzinfo=C.S.TZ).strftime("%z"); return z[:3] + ":" + z[3:]


def pulse(queue, now):
    """What is in the air: at most 5 lines, from config/calendar_moments.json and radar_feed.json. Of other people's posts only our own topic names get here, never their words."""
    used = {(i.get("dna") or {}).get("moment") for i in queue["items"] if i["status"] not in C.S.DEAD}
    near = [m for m in C.S.moments(now) if m["id"] not in used or m.get("to")]
    trends = [t for t in C.S.CALENDAR["manual_trends"] if t not in used]
    f = ROOT / "radar_feed.json"; feed = load("radar_feed.json") if f.is_file() else None; seen = list(feed["pulse"].items())[:3] if feed and now - dt.datetime.fromisoformat(feed["updated"].replace("Z", "+00:00")) < dt.timedelta(days=3) else []  # an old feed is not news
    out = []
    if near: out.append("  moments (moment = the id): " + " | ".join(f"{m['id']} {m['from'][5:]}{'..' + m['to'][5:] if m.get('to') else ''}: {' / '.join(m['ideas'][:2])}" + (f" ({m['care']})" if m.get("care") else "") for m in near[:4]))
    if trends: out.append("  trends from Dor, use each once (moment = the exact words): " + " | ".join(trends))
    if seen: out.append("  campus pages talk about: " + ", ".join(f"{k} ({n})" for k, n in seen))
    last = max((w["to"] for w in C.S.CALENDAR["hard_blackout_windows"] if w["from"][0].isdigit()), default="")
    if last < (now + dt.timedelta(days=45)).strftime("%Y-%m-%d"): out.append("  THE CALENDAR ENDS SOON: tell Dor that config/calendar_moments.json needs the dates of the next year")
    return ["TIMELY MOMENTS & CAMPUS PULSE (1 or 2 slots of the batch, where the track fits; the facts stay the same):"] + out if out else []


def brief(st, queue, now):
    """All that a refill reads: at most 35 lines."""
    free = slots(queue, now); mode, g, lane = plan(free, st["mix"]), st["genes"], lanes(free, queue, st["track_weights"])
    busy = {}
    for i in queue["items"]:
        if i["status"] not in C.S.DEAD and dt.datetime.fromisoformat(i["publish_at"]) > now - dt.timedelta(days=3): busy[i["dna"]["concept"]] = i["publish_at"][:10]
    out = [f"PLATEAU_SHOCK: {'ON: 60% explore, one new template (look at it once), 7 to 10 second pieces' if st['mutation_shock'] else 'off'}", f"GENERATION: {max([i['dna'].get('generation', 0) for i in queue['items'] if i.get('dna')] + [0]) + 1}"]
    if not free: out.append("SLOTS: none, the queue is full. Do nothing.")
    for kind in ("reel", "carousel", "story"):
        days = defaultdict(list)
        for k, at in free:
            if k == kind: days[at[:10]].append(f"{at[11:]} {lane.get((k, at), 'any')}/{mode[k, at]}")
        if days: out.append(f"SLOTS {kind}: " + "; ".join(f"{d} {', '.join(v)}" for d, v in days.items()))
    out.append(f"TRACKS ({'cold start: even split until each has its first measured reels' if st['cold_start'] else 'by result'}): " + "; ".join(f"{t} {x['measured']} reels measured, {x['views']} views, {x['shares']} shares, {x['saved']} saves, watch {str(x['watch']) + 's' if x['watch'] is not None else 'none yet'}" for t, x in st["tracks"].items()))
    out.append("TOPICS of each track: " + "; ".join(f"{t}: {', '.join(C.TRACKS[t])}" for t in C.S.ON))
    out.append("LAST USE of an idea (again only 3 days later): " + ", ".join(f"{k} {v[5:]}" for k, v in busy.items()))
    out.append("WINNERS (parent_id for exploit and crossover):")
    for w in sorted(st["winners"], key=lambda w: -w["score"])[:5]:
        if not any(f"{k}:{w[k]}" in st["deprecated"] for k in ("template", "topic")): out.append(f"  {w['id']} {w['type']} score {w['score']:.0f}, {w['views']} views: {w['topic']} / {w['hook_type']}" + (f" / {w['template']}" if w["template"] in KNOWN["template"] else "") + (f" / {w['hook_formula']}" if w["hook_formula"] else ""))
    out.append("GENES, best first (value, mean score, times tried; 0 = never tried):")
    for k in ("template", "theme_skin", "has_live_clip", "hook_type", "hook_formula", "cta_trigger", "duration_bucket"):
        t = [(v, x) for v, x in g[k].items() if not x.get("deprecated") and v in KNOWN[k]]  # only what a refill can write  
        out.append(f"  {k}: " + ", ".join(f"{v} {x['mean']:.0f}/{x['n']}" for v, x in t[:7]))
    out.append("DEPRECATED (never use): " + (", ".join(st["deprecated"]) or "none"))
    if (ROOT / "algo/backlog.json").is_file(): out.append("BACKLOG, ready pieces in algo/backlog.json (copy one into batch_spec.json with `at`): " + ", ".join(f"{x['id']} ({x['track']}, {x['type']})" for x in load("algo/backlog.json")["items"] if x["id"] not in {i["id"] for i in queue["items"]} and C.S.usable(x)))
    out[-1:-1] = pulse(queue, now)
    assert len(out) <= 35; return "\n".join(out) + "\n"


def report(st):
    a, b = st["week"], st["week_before"]; arrow = "↑" if a["views"] > b["views"] else "↓" if a["views"] < b["views"] else "="
    return f"REPORT NUMBERS, reels of the last 7 days: {a['reels']} reels, {a['views']} views {arrow} (week before {b['views']}), median {a['median']:g}, top {a['top']} {a['max']}, shares {a['shares']}, saves {a['saved']}. Killed: {', '.join(st['deprecated']) or 'nothing'}."


def table(rows, st):
    out = [A, f"Updated {st['updated'][:16]} UTC. Generation 1: **{'open' if st['generation_1']['open'] else 'closed'}** ({st['generation_1']['why']}). Mutation shock: {'**ON**' if st['mutation_shock'] else 'off'}.", "Next batch: " + ", ".join(f"{int(v * 100)}% {k}" for k, v in st["mix"].items()) + ".",
           "", f"Cold start: {'**on**, every track gets the same share until it has its first reels measured at +72h' if st['cold_start'] else 'over'}. Share of the next slots: " + ", ".join(f"{t} {v:.0%}" for t, v in st["track_weights"].items()) + ".",
           "", "### Tracks (only pieces of this pipeline)", "", "| Track | Reels out | Measured | Views | Median reel | Shares | Saved | Avg watch s |", "|" + "---|" * 8,
           *[f"| {t} | {x['published']} | {x['measured']} | {x['views']} | " + " | ".join("–" if x[k] is None else str(x[k]) for k in ("median", "shares", "saved", "watch")) + " |" for t, x in st["tracks"].items()],
           "", "Killed: " + (", ".join(f"{k} until {v['until'][:10]}" for k, v in st["deprecated"].items()) or "nothing") + ".", ""]
    for kind in ("reel", "carousel", "story"):
        g = [r for r in rows if r["type"] == kind]
        if not g: continue
        out += [f"### {kind.capitalize()}s ({len(g)})", "", "| Item | Gen | Score | Views | Shares | Saved | Comments | Likes | Avg s | Skip % | Topic | Hook |", "|" + "---|" * 12]
        for r in g if len(g) <= 14 else g[:8] + g[-6:]:
            m = r["m"]; w = m.get("ig_reels_avg_watch_time")
            out.append(f"| {r['id']}{' (early)' if r['early'] else ''} | {r['dna'].get('generation', '')} | **{r['score']}** | {m['views']} | " + " | ".join(str(m.get(k, "–")) for k in ("shares", "saved", "comments", "likes")) + f" | {'–' if w is None else format(w / 1000, '.1f')} | {m.get('reels_skip_rate', '–')} | {r['dna'].get('topic') or '–'} | {r['dna'].get('hook_type') or '–'} |")
        out.append("")
    out += ["### Genes (reels and carousels): mean score, and what to try next (UCB)", ""]
    for g, t in st["genes"].items():
        out.append(f"- **{g}**: " + ", ".join(f"{k} {v['mean']:.0f} (n={v['n']}, ucb {v['ucb']:.0f}{', killed' if v.get('deprecated') else ''})" for k, v in t.items()))
    return "\n".join(out + [B])


if __name__ == "__main__":
    F = ROOT / "algo/state.json"
    rows, st = analyze(load("published.json"), load("metrics.json"), json.loads(F.read_text()) if F.exists() else {}, dt.datetime.now(dt.timezone.utc), "--cycle" in sys.argv)
    F.write_text(json.dumps(st, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    L = ROOT / "learnings.md"; text = L.read_text(encoding="utf-8")
    L.write_text(text[:text.index(A)] + table(rows, st) + text[text.index(B) + len(B):], encoding="utf-8")
    (ROOT / "algo/next_batch_brief.txt").write_text(brief(st, load("queue.json"), dt.datetime.now(dt.timezone.utc)), encoding="utf-8")
    print(report(st))
