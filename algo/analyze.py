"""Gene bandit: python algo/analyze.py [--cycle]     Writes algo/state.json, the tables of learnings.md and algo/next_batch_brief.txt.

--cycle  counts this run as a refill (Sunday, Wednesday); only those count for the plateau rule.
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

ROOT = Path(__file__).resolve().parent.parent
GENES = ("template", "topic", "hook_type", "hook_formula", "cta_trigger", "duration_bucket", "post_hour")
KNOWN = {"template": ["whatsapp_drama", "notification_panic", "debate_math_shock", "chaos_vs_calm", "editorial_guide"],
         "topic": ["exam_grade", "moed_b", "grade_posted", "exam_night_panic", "gpa_credits", "moodle_pain", "miluim", "zero_server", "cram_cards", "deadlines", "student_humor"],
         "hook_type": ["question_debate", "panic_alert", "number_shock", "relatable_pov", "before_after", "myth_bust"],
         "hook_formula": ["negative_command", "nobody_tells_you", "replacement", "time_collapse", "receipt", "wrong_right", "steal", "if_this", "numbered_favourite", "objection", "before_after", "callout", "flop_record", "verbatim_question", "head_to_head", "cold_open_demo", "deadline", "permission", "mid_sentence", "contrarian_flip", "reveal"],
         "cta_trigger": ["share_to_group", "comment_number", "save_for_finals", "tag_friend", "link_in_bio"],
         "duration_bucket": ["ultra_short_7_10s", "short_11_15s", "mid_16_22s"], "post_hour": ["morning_11_12", "afternoon_16", "evening_19_20"]}
A, B = "<!-- scores:start -->", "<!-- scores:end -->"
load = lambda f: json.loads((ROOT / f).read_text(encoding="utf-8"))


def genes(rows):
    posts = [r for r in rows if r["type"] != "story"]
    out = {}
    for g in GENES:
        got = defaultdict(list)
        for r in posts:
            if r["dna"].get(g): got[r["dna"][g]].append(r["score"])
        for k in KNOWN[g]: got.setdefault(k, [])
        n_all = sum(map(len, got.values()))
        t = {}
        for k, v in got.items():
            mean = (sum(v) + 100) / (len(v) + 2)
            t[k] = {"n": len(v), "mean": round(mean, 1), "ucb": round(mean + 12 * math.sqrt(math.log(n_all + 1) / (len(v) + 1)), 1)}
        out[g] = dict(sorted(t.items(), key=lambda x: (-x[1]["ucb"], x[0])))
    return out


def kill(rows, now, old):
    alive = {k: v for k, v in old.items() if dt.datetime.fromisoformat(v["until"]) > now}
    posts, low, high = [r for r in rows if r["type"] != "story" and not r["early"]], defaultdict(int), defaultdict(int)
    for kind in {r["type"] for r in posts}:
        s = sorted(r["score"] for r in posts if r["type"] == kind)
        if len(s) < 8: continue
        a, b = s[len(s) // 4 - 1], s[-(len(s) // 4)]
        for r in posts:
            if r["type"] == kind:
                for g in ("template", "topic"):
                    k = f"{g}:{r['dna'].get(g)}"
                    low[k] += r["score"] <= a; high[k] += r["score"] >= b
    for k, n in low.items():
        if n >= 3 and not high[k] and not k.endswith(":None") and k not in alive:
            alive[k] = {"until": (now + dt.timedelta(days=30)).isoformat(timespec="seconds"), "why": f"{n} items in the bottom quarter, none in the top"}
    return alive


def gen1(rows, now):
    """Start generation 1: 6 measured reels, and (2 above 100 views, or a leader at twice the median, or 14 days since generation 0)."""
    v = sorted((r["m"]["views"] for r in rows if r["type"] == "reel" and not r["early"]), reverse=True)
    if len(v) < 6: return False, f"{len(v)} of 6 reels measured"
    if sum(x > 100 for x in v) >= 2 or v[0] >= 2 * median(v): return True, f"{sum(x > 100 for x in v)} reels above 100 views, leader {v[0] / max(1, median(v)):.1f}x the median"
    first = min((dt.datetime.fromisoformat(r["at"]) for r in rows if r["dna"].get("generation") == 0), default=now)
    if now - first >= dt.timedelta(days=14): return True, "14 days passed with no strong winner: mostly wildcards"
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
    h = [c for c in hist if c["reels"]][-3:]
    flat = len(h) == 3 and all(max(c[k] for c in h[1:]) <= h[0][k] for k in ("median", "max")) and dt.datetime.fromisoformat(h[2]["at"]) - dt.datetime.fromisoformat(h[0]["at"]) >= dt.timedelta(days=6)
    mix = {"exploit": .2, "crossover": .2, "explore": .6} if flat or (ok and "mostly wildcards" in why) else {"exploit": .5, "crossover": .3, "explore": .2}
    g, dead = genes(rows), kill(rows, now, old.get("deprecated", {}))
    for k in dead:
        a, b = k.split(":", 1)
        if b in g[a]: g[a][b]["deprecated"] = True
    winners = [{k: r["dna"].get(k) for k in ("template", "topic", "hook_type", "hook_formula")} | {"id": r["id"], "type": r["type"], "score": r["score"], "views": r["m"]["views"]} for kind in ("reel", "carousel") for r in [r for r in rows if r["type"] == kind and not r["early"]][:4]]
    return rows, {"updated": now.isoformat(timespec="seconds"), "generation_1": {"open": ok, "why": why}, "mutation_shock": flat, "mix": mix, "deprecated": dead, "winners": winners, "genes": g, "week": week(rows, now), "week_before": week(rows, now, 1), "cycles": hist[-20:]}


def slots(queue, now, days=10):
    """Free places of the calendar from 12 hours ahead, up to `days` days ahead."""
    import check_queue as C
    taken = {(i["type"], C.when(i).strftime("%Y-%m-%dT%H:%M")) for i in queue["items"] if i["status"] != "skipped_late"}
    import zoneinfo; out, local = [], now.astimezone(zoneinfo.ZoneInfo("Asia/Jerusalem"))
    for n in range(days + 1):
        d = (local + dt.timedelta(days=n)).date()
        for kind, wd, h in C.SLOTS:
            at = f"{d}T{h}"
            if wd == d.weekday() and str(d) >= C.FULL_FROM and str(d) not in C.BLOCKED_DAYS and (kind, at) not in taken and dt.datetime.fromisoformat(at) > local.replace(tzinfo=None) + dt.timedelta(hours=12): out.append((kind, at))
    return sorted(out, key=lambda x: x[1])


def plan(free, mix):
    """Says which slot exploits, crosses or explores, spread evenly and always the same way."""
    share, got, out = {k: v for k, v in mix.items() if v}, defaultdict(int), {}
    for kind in ("reel", "carousel", "story"):
        for n, (_, at) in enumerate([f for f in free if f[0] == kind], 1):
            k = "explore" if kind == "story" else max(share, key=lambda m: share[m] * n - got[kind, m]); got[kind, k] += 1; out[kind, at] = k
    return out


def brief(st, queue, now):
    """All that a refill reads: at most 25 lines."""
    free = slots(queue, now); mode, g = plan(free, st["mix"]), st["genes"]
    busy = {}
    for i in queue["items"]:
        if i["status"] != "skipped_late" and dt.datetime.fromisoformat(i["publish_at"]) > now - dt.timedelta(days=3): busy[i["dna"]["concept"]] = i["publish_at"][:10]
    out = [f"PLATEAU_SHOCK: {'ON: 60% explore, one new template (look at it once), 7 to 10 second pieces' if st['mutation_shock'] else 'off'}", f"GENERATION: {max([i['dna'].get('generation', 0) for i in queue['items'] if i.get('dna')] + [0]) + 1}"]
    if not free: out.append("SLOTS: none, the queue is full. Do nothing.")
    for kind in ("reel", "carousel", "story"):
        days = defaultdict(list)
        for k, at in free:
            if k == kind: days[at[:10]].append(f"{at[11:]} {mode[k, at]}")
        if days: out.append(f"SLOTS {kind}: " + "; ".join(f"{d} {', '.join(v)}" for d, v in days.items()))
    out.append("LAST USE of an idea (again only 3 days later): " + ", ".join(f"{k} {v[5:]}" for k, v in busy.items()))
    out.append("WINNERS (parent_id for exploit and crossover):")
    for w in sorted(st["winners"], key=lambda w: -w["score"])[:6]:
        if not any(f"{k}:{w[k]}" in st["deprecated"] for k in ("template", "topic")): out.append(f"  {w['id']} {w['type']} score {w['score']:.0f}, {w['views']} views: {w['topic']} / {w['hook_type']}" + (f" / {w['template']}" if w["template"] in KNOWN["template"] else "") + (f" / {w['hook_formula']}" if w["hook_formula"] else ""))
    out.append("GENES, best first (value, mean score, times tried; 0 = never tried):")
    for k in ("template", "topic", "hook_type", "hook_formula", "cta_trigger", "duration_bucket"):
        t = [(v, x) for v, x in g[k].items() if not x.get("deprecated") and (k != "template" or v in KNOWN["template"])]
        out.append(f"  {k}: " + ", ".join(f"{v} {x['mean']:.0f}/{x['n']}" for v, x in t[:7]))
    out.append("DEPRECATED (never use): " + (", ".join(st["deprecated"]) or "none"))
    assert len(out) <= 25; return "\n".join(out) + "\n"


def report(st):
    a, b = st["week"], st["week_before"]; arrow = "↑" if a["views"] > b["views"] else "↓" if a["views"] < b["views"] else "="
    return f"REPORT NUMBERS, reels of the last 7 days: {a['reels']} reels, {a['views']} views {arrow} (week before {b['views']}), median {a['median']:g}, top {a['top']} {a['max']}, shares {a['shares']}, saves {a['saved']}. Killed: {', '.join(st['deprecated']) or 'nothing'}."


def table(rows, st):
    out = [A, f"Updated {st['updated'][:16]} UTC. Generation 1: **{'open' if st['generation_1']['open'] else 'closed'}** ({st['generation_1']['why']}). Mutation shock: {'**ON**' if st['mutation_shock'] else 'off'}.", "Next batch: " + ", ".join(f"{int(v * 100)}% {k}" for k, v in st["mix"].items()) + ".",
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
