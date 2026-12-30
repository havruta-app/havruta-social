"""Shared pieces for the channel's own moving drawings: people, props, backgrounds (helpers from reel-01/draw.py)."""
import importlib.util
import math
import random
from pathlib import Path

_s = importlib.util.spec_from_file_location("draw", Path(__file__).parent / "reel-01/draw.py")
d = importlib.util.module_from_spec(_s)
_s.loader.exec_module(d)
P, L, E, R, M, G, INK = d.P, d.L, d.E, d.R, d.M, d.G, d.INK


def head(mood="happy", skin="#efbf95", shade="#d59a72", hair="short", color="#2a1b17", glasses=False, stache=False):
    """(0,0) = middle of the face. moods: happy, sly, worried, calm, shock."""
    back = ""
    if hair == "long":
        back = P("M-104 -20 C-130 -150 130 -150 104 -20 L124 150 Q70 120 60 60 L-60 60 Q-70 120 -124 150 Z", color)
    b = back + E(-88, 6, 20, 30, skin) + E(88, 6, 20, 30, skin)
    b += P("M-86 -40 C-92 40 -74 92 -34 118 Q4 138 44 116 C82 90 96 36 88 -40 C80 -112 -78 -112 -86 -40 Z", skin)
    eyes = "".join(E(x, -12, 20, 24 if mood == "shock" else 19, "#fff", 6) + E(x + 4, -9, 9, 9, INK, 0) + E(x + 7, -13, 3, 3, "#fff", 0) for x in (-34, 40))
    brow = {"happy": "M-62 -52 Q-36 -66 -12 -52 M18 -52 Q44 -66 70 -52", "sly": "M-62 -54 L-10 -40 M18 -40 L72 -58",
            "worried": "M-64 -44 L-12 -62 M18 -62 L72 -44", "calm": "M-62 -46 L-14 -48 M20 -48 L70 -46", "shock": "M-66 -52 Q-40 -82 -12 -68 M18 -68 Q44 -82 72 -52"}[mood]
    mouth = {"happy": P("M-30 52 Q6 100 44 50 Z", "#5a0f18", 8) + L("M-18 58 L32 56", 9, "#fff"), "sly": L("M-26 68 Q16 82 50 50", 10),
             "worried": L("M-28 82 Q6 52 40 80", 10), "calm": L("M-22 66 Q6 80 34 66", 10), "shock": E(6, 76, 24, 32, "#5a0f18")}[mood]
    b += M("wink", (random.choice([1.7, 2.2, 2.9]), round(random.random(), 2), 3, -12), eyes) + M("swing", (0, 0, 8, .34, 0, -50), L(brow, 12)) + L("M8 4 Q30 28 4 36", 8)
    b += M("talk", (.55, .16 if mood in ("shock", "happy") else .3, 6, 68), mouth)
    if stache:
        b += P("M-44 46 Q-18 26 4 40 Q28 26 56 44 Q34 62 4 50 Q-24 64 -44 46 Z", color, 7)
    if glasses:
        b += E(-34, -12, 34, 30, "none", 9) + E(40, -12, 34, 30, "none", 9) + L("M0 -16 L6 -16", 9)
    top = {"short": "M-92 -24 C-108 -130 108 -140 94 -24 C80 -70 40 -74 10 -68 C-30 -92 -74 -66 -92 -24 Z",
           "long": "M-92 -20 C-100 -130 100 -130 92 -20 C60 -76 10 -60 -10 -88 C-30 -60 -70 -60 -92 -20 Z",
           "messy": "M-100 -16 C-130 -76 -92 -104 -74 -96 C-86 -140 -42 -150 -24 -126 C-14 -168 40 -160 42 -128 C72 -156 112 -130 92 -100 C124 -96 120 -50 92 -22 C84 -60 60 -66 40 -60 C18 -86 -4 -54 -28 -70 C-46 -46 -70 -54 -100 -16 Z",
           "bald": "M-88 -20 C-104 -60 -86 -70 -70 -66 L-78 -20 Z M88 -20 C104 -60 86 -70 70 -66 L78 -20 Z", "none": ""}[hair]
    return b + (P(top, color) if top else "")


def hand(skin="#efbf95"):
    return P("M-40 14 Q-52 -30 -18 -44 L22 -46 Q46 -40 38 -20 L48 -16 Q60 2 38 10 L44 20 Q40 44 6 40 Q-28 40 -40 14 Z", skin, 7)


def arm(x0, y0, x1, y1, shirt, skin="#efbf95", bend=60, move=(5, .3)):
    """From a shoulder to a hand, swinging from the shoulder."""
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2 + bend
    body = L(f"M{x0} {y0} Q{mx} {my} {x1} {y1}", 70) + L(f"M{x0} {y0} Q{mx} {my} {x1} {y1}", 54, shirt) + G(hand(skin), x1, y1, 1.1)
    return M("swing", (move[0], 0, 0, move[1], x0, y0), body)


def person(x, y, s=1.0, shirt="#2f64a8", arms=(), flip=False, tilt=4, legs=False, **face):
    """(x,y) = neck. arms: ((hand_x, hand_y, bend, degrees, seconds), ...) in the body's own space."""
    b = ""
    if legs:
        b += L("M-60 430 L-80 690 M60 430 L80 690", 86) + L("M-60 430 L-80 690 M60 430 L80 690", 68, "#24304a") + E(-92, 704, 56, 26, "#10151f") + E(96, 704, 56, 26, "#10151f")
    h = 450 if legs else 560
    b += P(f"M-168 {h} L-150 90 Q-136 18 -66 -4 L0 18 L66 -4 Q136 18 150 90 L168 {h} Z", shirt)
    b += R(-36, -50, 72, 66, face.get("skin", "#efbf95"), 14, 7) + P("M-42 -4 L0 50 L42 -4 Z", "#f4f1e8", 7)
    for i, (hx, hy, bend, deg, sec) in enumerate(arms):
        side = -1 if hx < 0 else 1
        b += arm(118 * side, 74, hx, hy, shirt, face.get("skin", "#efbf95"), bend, (deg, sec))
    b += M("swing", (tilt, 0, -7, .42 + random.random() * .2, 0, -40), G(head(**face), 0, -146, 1.08))
    return M("swing", (1.0, 0, -9, .7 + random.random() * .3, x, y + 500), G(b, x, y, s, 0, flip))


def bg(top, floor, glow="warm", glow_at=(540, 800), lines=True):
    b = R(0, 0, 1080, 1920, top, sw=0) + E(glow_at[0], glow_at[1], 520, 480, f"url(#{glow})", 0, o=.5) + d.dots(0, 0, 1080, 1420, .6)
    b += R(0, 1420, 1080, 500, floor, sw=0) + L("M0 1420 L1080 1420", 12)
    if lines:
        b += "".join(L(f"M540 1420 L{x} 1920", 5, "#000", .3) for x in range(-600, 1800, 260))
    return b


def num(x, y, text, size, fill="#f6c84c", rot=0):
    return f'<text x="{x}" y="{y}" font-family="Rubik,sans-serif" font-weight="900" font-size="{size}" text-anchor="middle" direction="ltr" fill="{fill}" stroke="{INK}" stroke-width="{size / 9:.0f}" paint-order="stroke" transform="rotate({rot} {x} {y})">{text}</text>'


def coin(x, y, r=38):
    return E(x, y, r, r, "#f6c84c", 7) + E(x, y, r * .58, r * .58, "#e0a62b", 5)


def pin(x, y, s=1):
    return G(P("M0 60 C-40 10 -46 -6 -46 -24 C-46 -80 46 -80 46 -24 C46 -6 40 10 0 60 Z", "#ff5a5f", 8) + E(0, -24, 17, 17, "#fff", 6), x, y, s)


def rain(items, fall=300, sec=1.1):
    """Things that drop again and again."""
    return "".join(M("drip", (fall, round(sec + (i % 4) * .2, 2)), it) for i, it in enumerate(items))


def bob(body, deg=6, dy=-16, sec=.6, at=(540, 900)):
    return M("swing", (deg, 0, dy, sec, at[0], at[1]), body)


def phone(x, y, w, h, screen="#dff1ff", rot=0):
    return G(R(0, 0, w, h, "#111827", 26, 9) + R(12, 22, w - 24, h - 44, screen, 12, 5), x, y, 1, rot)


def lock(x, y, s=1, body="#f6c84c"):
    return G(L("M-60 0 L-60 -60 Q-60 -130 0 -130 Q60 -130 60 -60 L60 0", 34) + L("M-60 0 L-60 -60 Q-60 -130 0 -130 Q60 -130 60 -60 L60 0", 20, "#cfd6e4")
             + R(-96, -10, 192, 160, body, 26, 9) + E(0, 52, 20, 20, INK, 0) + L("M0 60 L0 100", 16), x, y, s)


def sheet(x, y, w, h, rot=0, cols=1, tiny=False, colors=("#d4293d", "#2f64a8", "#2f7d4f")):
    b = R(0, 0, w, h, "#fdf8ef", 8, 9)
    cw = (w - 40) / cols
    for c in range(cols):
        cx = 20 + c * cw
        if cols > 1:
            b += R(cx + 6, 24, cw - 16, 44, colors[c % 3], 8, 6)
        step = 14 if tiny else 34
        for yy in range(96 if cols > 1 else 40, int(h) - 24, step):
            b += L(f"M{cx + 8} {yy} L{cx + cw - 14 - random.randint(0, int(cw / 4))} {yy}", 4 if tiny else 8, "#56627e")
    return G(b, x, y, 1, rot)


def svg(body, under="#070d1c"):
    return d.svg(body, under)
