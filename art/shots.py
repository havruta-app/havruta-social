"""More drawings and the shot list of every voice reel. python3 art/shots.py : draws them and writes "shots" into each meta.json.

A shot: (drawing or clip_name, centre_x, centre_y, width, word it starts on, move, extra). The window is 1020x880."""
import json
import math
import random
from pathlib import Path
from lib import *
from make_reels import wheel, alpaca, table, chips

ROOT = Path(__file__).parent


def laptop(x, y, s=1, screen="#dff1ff", inside=""):
    return G(R(-210, -270, 420, 270, "#111827", 22, 9) + R(-188, -250, 376, 230, screen, 10, 5) + inside + P("M-250 0 L250 0 L280 50 L-280 50 Z", "#c4cde0", 10), x, y, s)


def doc(x, y, s=1, rot=0, band="#d4293d"):
    return G(P("M0 0 L80 0 L118 38 L118 150 L0 150 Z", "#fdf3ee", 8) + P("M80 0 L80 38 L118 38 Z", "#e9c9c4", 7) + R(12, 66, 94, 44, band, 8, 6) + L("M16 26 L60 26 M16 46 L96 46 M16 128 L84 128", 7, "#c9a5a0"), x, y, s, rot)


def bubble(x, y, w, h, fill="#fdf8ef", inner="", tail=1):
    return G(R(0, 0, w, h, fill, 40, 9) + P(f"M{w * .25 if tail > 0 else w * .75} {h - 4} l{-34 * tail} 56 l{74 * tail} -52", fill, 9) + inner, x, y)


def pop(body, at, delay, dur=.5):
    """Appears from a point. at = where it comes from, relative."""
    return M("burst", (at[0], at[1], delay, dur), body)


# ---- reel 1: Lamborghini
def insult():
    random.seed(101)
    b = bg("url(#sky)", "#4a2e20", glow_at=(800, 500))
    b += G(d.tractor(), 560, 820, .95)
    b += person(320, 900, 1.15, "#151b2c", ((-150, 250, 40, 5, .5), (300, 40, 60, 18, .22)), mood="sly", hair="short", color="#cfd6e4", glasses=True)
    b += pop(bubble(520, 420, 420, 260, inner=G(d.tractor(), 60, 50, .55)), (-150, 200), .35)
    return svg(b, "#4a2e20")


def build():
    random.seed(102)
    b = bg("#10204a", "#22386b", glow_at=(760, 900))
    gear = lambda cx, cy, r, c: M("swing", (340, 0, 0, 1.4 + r / 200, cx, cy), "".join(R(cx - 14, cy - r - 26, 28, 52, c, 6, 7, extra=f'transform="rotate({i * 45} {cx} {cy})"') for i in range(8)) + E(cx, cy, r, r, c, 9) + E(cx, cy, r * .4, r * .4, "#10204a", 8))
    b += gear(180, 620, 95, "#8d98b4") + gear(340, 480, 60, "#f6c84c") + gear(920, 560, 75, "#8d98b4")
    b += G(d.miura(), 170, 1130, .92)
    b += person(760, 870, 1.0, "#2f64a8", ((-260, 190, 20, 55, .16), (120, 250, 40, 4, .5)), mood="sly", hair="messy")
    b += bob(P("M420 930 l150 0 l0 -44 l70 0 l0 140 l-70 0 l0 -44 l-150 0 Z", "#b9c4d8", 9), 34, 0, .16, (470, 960))
    b += "".join(M("drip", (130, .3 + i * .05), L(f"M{470 + i * 40} {1040 - i * 8} l{14 - i * 6} 30", 10, "#ffd45e")) for i in range(5))
    return svg(b, "#22386b")


def fuel():
    random.seed(103)
    b = bg("#2a0a14", "#17060c", glow="red", glow_at=(540, 800))
    b += d.rays(540, 900, 30, 300, 800, "#ff9d2e", .35, 14)
    tank = R(560, 560, 330, 650, "#c62839", 30, 12) + R(610, 620, 230, 170, "#fdf8ef", 14, 8) + num(725, 750, "100%", 84, "#d4293d") + E(725, 960, 66, 66, "#f6c84c", 9)
    b += bob(tank, 3, -10, .14, (725, 1200))
    flame = lambda x, y, s: G(P("M0 0 C-90 -40 -70 -150 0 -230 C-4 -170 60 -170 50 -100 C90 -120 90 -40 60 -10 C40 10 20 14 0 0 Z", "#ff9d2e", 9) + P("M10 -10 C-30 -30 -20 -90 14 -130 C14 -90 56 -70 40 -20 Z", "#ffd45e", 0, "none"), x, y, s)
    b += "".join(M("swing", (12, 0, -30, .13 + i * .02, x, 1420), flame(x, 1420, s)) for i, (x, s) in enumerate(((110, 1.3), (330, 1.0), (560, .8), (860, 1.5), (1000, 1.0))))
    b += person(280, 830, 1.0, "#2f64a8", ((-130, 260, 40, 6, .4), (270, 100, 60, 8, .12)), mood="shock", hair="messy")
    return svg(b, "#17060c")


def kicked():
    random.seed(104)
    b = bg("#0b1230", "#3a2318", glow="red", glow_at=(720, 800), lines=False)
    bar = R(-160, -180, 320, 46, "#c9d3ea", 20, 6) + R(-154, -174, 214, 34, "#2f64a8", 16, 0) + E(0, -90, 52, 52, "#d4293d", 7) + L("M-22 -112 L22 -68 M22 -112 L-22 -68", 13, "#fff")
    b += bob(laptop(700, 1180, 1.25, "#fdf8ef", bar), 3, -12, .12, (700, 1100))
    b += M("yank", (0, -380, -40, .5, .5, 700, 500), G(R(-80, -50, 160, 100, "#8d98b4", 20, 9) + L("M-40 -50 L-40 -110 M40 -50 L40 -110", 18) + L("M0 50 Q0 150 110 130", 24), 640, 560, 1.2, 14))
    b += "".join(M("throb", (), L(f"M{x} {y} l34 -46 l6 40 l36 -44", 12, "#ffd45e")) for x, y in ((520, 640), (770, 610)))
    b += person(230, 940, 1.0, "#3a4a78", ((-110, -60, 130, 10, .14), (260, 160, 40, 26, .13)), mood="shock", hair="messy", color="#4a2c1d")
    return svg(b, "#3a2318")


def pileup():
    random.seed(105)
    b = bg("#14102e", "#1d1438", glow="red", glow_at=(540, 1100))
    for i in range(8):
        x, y = 110 + (i % 4) * 240, 1000 - (i // 4) * 320
        b += pop(doc(x, y, 1.6, random.randint(-9, 9)) + num(x + 150, y + 40, str(i + 1), 74, "#fff"), (540 - x, 500 - y), .16 * i, .3)
    b += person(540, 1300, .9, "#3a4a78", ((-220, 40, 120, 8, .2), (220, 40, 120, 8, .24)), mood="worried", hair="messy")
    return svg(b, "#1d1438")


def crying():
    random.seed(106)
    b = bg("#10204a", "#141c3c", glow_at=(700, 700))
    b += person(280, 960, 1.15, "#56627e", ((-90, 190, 60, 4, .3), (150, 130, 80, 5, .2)), mood="worried", hair="long", color="#6b3a20")
    b += "".join(M("drip", (220, .55 + i * .12), P(f"M{x} 800 q-26 40 0 56 q26 -16 0 -56 Z", "#9fd4ff", 6)) for i, x in enumerate((215, 345)))
    for i, (x, y) in enumerate(((520, 420), (600, 640), (500, 860), (590, 1070))):
        b += pop(bubble(x, y, 420, 150, "#fdf8ef" if i % 2 else "#d8f8c8", "".join(L(f"M40 {50 + k * 46} l{330 - k * 110} 0", 16, "#56627e") for k in range(2)), 1 if i % 2 else -1), (-100, 200), .28 * i)
    return svg(b, "#141c3c")


def hero():
    random.seed(107)
    b = bg("#0c2a3a", "#08181a", glow_at=(540, 750))
    b += d.rays(540, 820, 28, 360, 800, "#8ce0b0", .3, 12)
    b += person(540, 880, 1.2, "#2f7d4f", ((-240, 30, 90, 10, .35), (220, 210, 40, 5, .5)), mood="happy", hair="messy")
    for i, (x, y, c) in enumerate(((150, 520, "#d4293d"), (900, 480, "#2f64a8"), (130, 1100, "#f6c84c"), (890, 1090, "#2f7d4f"))):
        b += pop(bob(doc(x, y, 1.3, (i - 2) * 9, c), 10, -24, .5 + i * .08, (x + 60, y + 80)), (540 - x, 900 - y), .12 * i)
    b += laptop(540, 1420, 1.1, "#10204a", num(0, -105, "✓", 150, "#8ce0b0"))
    return svg(b, "#08181a")


# ---- reel 2: the flashlight
def keys():
    random.seed(201)
    b = bg("#05081a", "#0a0f24", glow_at=(720, 1250), lines=False)
    b += M("swing", (26, 0, 0, .55, 330, 990), P("M330 990 L1080 1060 L1080 1500 Z", "url(#warm)", 0, "none"))
    b += person(280, 830, 1.1, "#7c4dbb", ((-130, 280, 40, 4, .5), (230, 140, 60, 10, .4)), mood="worried", hair="messy") + phone(490, 900, 110, 190, "#fff6cf", 62)
    key = E(0, 0, 46, 46, "#f6c84c", 9) + E(0, 0, 16, 16, "#05081a", 7) + L("M46 0 L170 0 M140 0 L140 34 M168 0 L168 26", 24, "#f6c84c")
    b += M("throb", (), E(830, 1290, 190, 130, "url(#warm)", 0)) + G(key, 740, 1290, 1.1, -12)
    return svg(b, "#0a0f24")


def tag():
    random.seed(202)
    b = bg("#140a2a", "#1d1438", glow="red", glow_at=(540, 800))
    b += person(540, 900, 1.2, "#2f64a8", ((-200, 280, 30, 4, .6), (200, 280, 30, 4, .5)), mood="shock", hair="short")
    tg = P("M0 0 L260 0 L330 90 L260 180 L0 180 Z", "#f6c84c", 11) + E(285, 90, 18, 18, "#140a2a", 7) + num(130, 130, "$0.02", 90, "#fff")
    b += M("swing", (20, 0, 0, .5, 820, 1010), L("M640 960 Q760 920 830 1010", 9, "#fff") + G(tg, 690, 1010, 1, 14))
    for i, (x, y) in enumerate(((150, 520), (900, 520), (130, 820), (940, 790))):
        b += pop(pin(x, y, 1.5), (540 - x, 800 - y), .15 * i)
    return svg(b, "#1d1438")


def servers():
    random.seed(203)
    b = bg("#10142e", "#141c3c", glow="red", glow_at=(540, 1000))
    for x in (130, 420, 710):
        b += R(x, 560, 240, 700, "#2a365c", 18, 11)
        for y in range(600, 1200, 100):
            b += R(x + 22, y, 196, 66, "#111827", 8, 6) + M("throb", (), E(x + 54, y + 33, 12, 12, "#8ce0b0" if (x + y) % 3 else "#ff5a5f", 4))
    b += rain([G(R(0, 0, 120, 64, "#8ce0b0", 8, 7) + num(60, 50, "$", 50, "#fff"), random.randint(60, 900), random.randint(380, 900), 1, random.randint(-30, 30)) for _ in range(12)], 500, 1.0)
    b += "".join(M("swing", (10, 0, -24, .14, x, 560), P(f"M{x - 50} 560 C{x - 60} 480 {x} 470 {x - 6} 400 C{x + 50} 460 {x + 70} 500 {x + 50} 560 Z", "#ff9d2e", 8)) for x in (250, 540, 830))
    return svg(b, "#141c3c")


def shield():
    random.seed(204)
    b = bg("#0c2a3a", "#08181a", glow_at=(540, 850))
    mark = M("talk", (1.12, .5, 0, -135), P("M-90 -220 L0 -250 L90 -220 L80 -110 Q60 -50 0 -26 Q-60 -50 -80 -110 Z", "#8ce0b0", 9) + L("M-40 -140 L-8 -108 L46 -176", 18, "#08181a"))
    b += laptop(540, 1160, 1.7, "#10204a", mark)
    cloud = E(0, 0, 130, 80, "#8d98b4", 10) + E(-90, 30, 70, 50, "#8d98b4", 10) + E(90, 30, 80, 52, "#8d98b4", 10) + E(0, 20, 120, 60, "#8d98b4", 0)
    b += bob(G(cloud + L("M-130 -110 L130 110 M130 -110 L-130 110", 36, "#ff5a5f"), 850, 480, .95), 6, -22, .6, (850, 480))
    b += person(190, 830, .85, "#7c4dbb", ((-120, 230, 50, 5, .4), (210, 120, 60, 9, .35)), mood="happy", hair="messy")
    return svg(b, "#08181a")


def quizlink():
    random.seed(205)
    b = bg("#10204a", "#141c3c", glow_at=(540, 700))
    b += person(220, 1010, .95, "#2f64a8", ((-120, 250, 40, 4, .5), (190, 90, 70, 6, .3)), mood="happy", hair="short") + phone(380, 1020, 100, 170, "#d8f8c8", 8)
    b += person(860, 1010, .95, "#c62839", ((-190, 90, 70, 6, .35), (120, 250, 40, 4, .5)), mood="shock", hair="long", color="#1a1a22") + phone(600, 1020, 100, 170, "#cfe8ff", -8)
    b += L("M420 900 Q540 500 680 900", 10, "#8ce0b0", .8)
    link = R(-120, -55, 240, 110, "#fdf8ef", 55, 9) + L("M-56 0 q0 -30 34 -30 l20 0 M56 0 q0 30 -34 30 l-20 0 M-20 0 L20 0", 14, "#2f64a8")
    b += M("yank", (-130, 300, -20, .2, .9, 540, 640), bob(G(link + num(0, -90, "?", 110, "#f6c84c"), 540, 640), 8, -26, .45, (540, 640)))
    return svg(b, "#141c3c")


# ---- reel 3: the casino
def slot():
    random.seed(301)
    b = bg("#2a0a24", "#1a0716", glow_at=(600, 800))
    m = R(400, 470, 560, 760, "#c62839", 50, 13) + R(440, 620, 480, 250, "#fdf8ef", 20, 10) + L("M600 620 L600 870 M760 620 L760 870", 9)
    for i, x in enumerate((520, 680, 840)):
        m += M("drip", (40, .12 + i * .03), num(x, 780, "92", 96, "#d4293d"))
    m += "".join(M("throb", (), E(x, 540, 20, 20, "#ffd45e", 5)) for x in range(470, 940, 66))
    b += bob(m, 2, -8, .16, (680, 1200)) + M("swing", (34, 0, 0, .35, 970, 900), L("M970 900 L1040 700", 24, "#8d98b4") + E(1040, 690, 34, 34, "#d4293d", 8))
    b += person(220, 940, 1.05, "#2f64a8", ((-130, 260, 40, 4, .5), (220, -20, 90, 16, .2)), mood="happy", hair="short")
    b += rain([coin(random.randint(420, 940), random.randint(960, 1100), 30) for _ in range(10)], 260, .8)
    return svg(b, "#1a0716")


def seesaw():
    random.seed(302)
    b = bg("#14102e", "#1d1438", glow="red", glow_at=(800, 900))
    beam = R(90, 990, 900, 46, "#a9772f", 20, 10) + G(R(-120, -170, 240, 170, "#fdf8ef", 20, 10) + num(0, -40, "76", 130, "#2f64a8"), 230, 990) + G(R(-120, -170, 240, 170, "#fdf8ef", 20, 10) + num(0, -40, "?", 140, "#d4293d"), 850, 990)
    b += M("swing", (24, 0, 0, .7, 540, 1012), beam) + P("M540 1030 L660 1230 L420 1230 Z", "#8d98b4", 11)
    b += person(540, 640, .95, "#c62839", ((-190, 100, 80, 12, .3), (190, 100, 80, 12, .34)), mood="worried", hair="messy")
    return svg(b, "#1d1438")


def pro():
    random.seed(303)
    b = bg("#0c2a1c", "#08150f", glow_at=(540, 600))
    b += person(540, 880, 1.2, "#151b2c", ((-170, 300, 30, 3, .5), (80, 260, 60, 6, .2)), mood="sly", hair="short", color="#1a1a22", glasses=True)
    b += table(1200, "#14633f")
    calc = R(0, 0, 220, 300, "#111827", 24, 10) + R(20, 22, 180, 66, "#d8f8c8", 8, 5) + "".join(R(22 + (i % 3) * 62, 108 + (i // 3) * 46, 52, 34, "#8d98b4", 8, 5) for i in range(12))
    b += bob(G(calc, 600, 1070, 1, 9), 5, -10, .3, (700, 1200)) + bob(chips(180, 1330, 6, "#d4293d") + chips(330, 1350, 4, "#2f64a8"), 0, -8, .5)
    return svg(b, "#08150f")


# ---- reel 4: the A4 page
def legend():
    random.seed(401)
    b = bg("#14224a", "#4a2e20", glow_at=(720, 700), lines=False)
    page = R(0, 0, 420, 590, "#fdf8ef", 10, 12) + num(210, 340, "A4", 190, "#2f64a8")
    b += M("yank", (0, -500, -18, .2, .7, 760, 800), bob(G(page, 540, 500, 1, 5), 4, -16, .5, (750, 800)))
    b += person(280, 900, 1.15, "#56627e", ((-130, 260, 40, 4, .5), (270, 30, 40, 16, .24)), mood="happy", hair="bald", color="#cfd6e4", glasses=True, stache=True)
    return svg(b, "#4a2e20")


def word():
    random.seed(402)
    b = bg("#10142e", "#141c3c", glow="red", glow_at=(560, 850))
    win = R(150, 500, 780, 760, "#fdf8ef", 26, 12) + R(150, 500, 780, 100, "#2f64a8", 26, 10) + "".join(E(210 + i * 56, 550, 17, 17, c, 6) for i, c in enumerate(("#ff5a5f", "#f6c84c", "#8ce0b0")))
    win += "".join(L(f"M{200 + (i % 2) * 30} {650 + i * 26} L{600 - (i * 37) % 240} {650 + i * 26}", 7, "#56627e") for i in range(21))
    b += bob(win, 1.5, -6, .12, (540, 900))
    piece = lambda x, y: G(R(0, 0, 150, 110, "#fdf8ef", 8, 8) + L("M20 34 L126 34 M20 66 L100 66", 8, "#56627e"), x, y, 1, random.randint(-40, 40))
    for i, (x, y) in enumerate(((800, 660), (860, 900), (720, 1100), (900, 440), (640, 420), (880, 1180))):
        b += pop(bob(piece(x, y), 24, -26, .3 + i * .04, (x + 75, y + 55)), (500 - x, 850 - y), .5 + .1 * i)
    b += person(230, 1210, .85, "#3a4a78", ((-130, -20, 110, 12, .12), (230, -40, 100, 24, .12)), mood="shock", hair="messy")
    return svg(b, "#141c3c")


def fontsize():
    random.seed(403)
    b = bg("#1a1030", "#3a2318", glow_at=(720, 800), lines=False)
    b += sheet(430, 430, 560, 780, 3, 4, True)
    glass = E(0, 0, 120, 120, "#bfe4f2", 20, o=.6) + L("M84 84 L190 190", 42) + L("M84 84 L190 190", 22, "#a9772f")
    b += M("swing", (0, 300, 260, .5, 700, 800), G(glass, 700, 800))
    b += person(250, 960, 1.2, "#3a4a78", ((-120, 250, 40, 3, .4), (260, -10, 70, 8, .5)), mood="worried", hair="long", color="#6b3a20")
    b += num(190, 560, "3pt", 120, "#ff5a5f", -12)
    return svg(b, "#3a2318")


def trash():
    random.seed(404)
    b = bg("#0c2a2a", "#08181a", glow_at=(720, 900))
    b += P("M560 920 L940 920 L900 1420 L600 1420 Z", "#56627e", 12) + "".join(L(f"M{x} 970 L{x + 6} 1370", 14) for x in (660, 750, 840)) + R(530, 860, 440, 70, "#8d98b4", 24, 10)
    b += "".join(M("drip", (420, .55 + i * .11), M("swing", (90, i * 14, 0, .3, x, y), G(sheet(x - 70, y - 90, 140, 180, random.randint(-30, 30), 1), 0, 0))) for i, (x, y) in enumerate(((650, 480), (790, 420), (880, 560), (720, 640))))
    b += person(270, 910, 1.15, "#2f7d4f", ((-130, 260, 40, 4, .5), (280, -60, 110, 28, .22)), mood="sly", hair="long", color="#2a1b17")
    return svg(b, "#08181a")


# ---- reel 5: someone staring quietly
def stare():
    random.seed(501)
    b = bg("#10142e", "#141c3c", glow_at=(540, 800))
    eye = lambda x: M("wink", (1.4, .1 if x < 500 else .2, x, 780), E(x, 780, 190, 230, "#fff", 16) + M("swing", (0, 90, 30, .7, x, 800), E(x, 800, 86, 86, INK, 0) + E(x + 26, 770, 26, 26, "#fff", 0)))
    b += eye(320) + eye(760)
    b += M("swing", (0, 0, 30, .5, 540, 500), L("M140 470 Q320 380 480 500 M600 500 Q760 380 940 470", 34, "#6b3a20"))
    return svg(b, "#141c3c")


def tabs():
    random.seed(502)
    b = bg("#1b1145", "#141c3c", glow="red", glow_at=(540, 850))
    for i in range(9):
        x, y = 60 + (i % 3) * 330, 420 + (i // 3) * 270
        inner = (alpaca(150, 150, .55) if i % 3 == 1 else P(f"M110 90 L210 140 L110 190 Z", "#d4293d", 9) if i % 3 == 0 else num(150, 180, "%", 120, "#2f64a8"))
        b += pop(bob(G(R(0, 0, 300, 230, "#fdf8ef", 20, 9) + R(0, 0, 300, 46, "#8d98b4", 20, 8) + inner, x, y, 1, random.randint(-7, 7)), 6, -14, .4 + i * .03, (x + 150, y + 115)), (540 - x, 900 - y), .17 * i, .35)
    b += person(540, 1330, .85, "#c62839", ((-230, -20, 100, 10, .25), (230, -20, 100, 10, .3)), mood="happy", hair="messy")
    return svg(b, "#141c3c")


def alone():
    random.seed(503)
    b = bg("#05081a", "#140c08", glow_at=(540, 900), lines=False)
    b += R(690, 430, 280, 360, "#16265a", 14, 14) + E(890, 520, 50, 50, "#fdf1c4", 0) + L("M830 430 L830 790 M690 610 L970 610", 12)
    b += person(440, 920, 1.1, "#3a4a78", ((-150, 280, 30, 2, .9), (90, 90, 90, 4, .7)), mood="calm", hair="messy")
    b += phone(540, 940, 120, 200, "#cfe8ff", 14) + M("throb", (), E(560, 1000, 260, 200, "url(#warm)", 0, o=.4))
    b += R(0, 1330, 1080, 60, "#4a2e20", 0, 10) + R(0, 1390, 1080, 530, "#140c08", 0, 0)
    b += "".join(M("drip", (-200, 1.6 + i * .3), num(x, 700, "z", 70 + i * 16, "#9fd4ff")) for i, x in enumerate((180, 240, 300)))
    return svg(b, "#140c08")


def invite():
    random.seed(504)
    b = bg("#0c2a3a", "#08181a", glow_at=(540, 650))
    b += person(230, 1000, 1.0, "#2f64a8", ((-120, 250, 40, 4, .5), (210, 40, 80, 14, .22)), mood="happy", hair="short", glasses=True)
    b += person(850, 1000, 1.0, "#7c4dbb", ((-210, 40, 80, 14, .26), (120, 250, 40, 4, .5)), mood="happy", hair="long", color="#6b3a20")
    plane = P("M-120 0 L130 -60 L-20 100 L-34 30 Z", "#fdf8ef", 10) + L("M-34 30 L130 -60", 8)
    b += M("yank", (-330, 280, -30, .15, 1.0, 540, 600), bob(G(plane, 540, 600, 1.3), 10, -30, .4, (540, 600)))
    b += L("M300 850 Q420 600 520 610", 9, "#8ce0b0", .7) + "".join(pop(P(f"M{x} {y} c-30 -40 -80 6 0 56 c80 -50 30 -96 0 -56 Z", "#ff5a5f", 6), (540 - x, 700 - y), .9 + .1 * i) for i, (x, y) in enumerate(((700, 480), (830, 620), (420, 440))))
    return svg(b, "#08181a")


DRAW = {"reel-01": [insult, build, fuel, kicked, pileup, crying, hero], "reel-02": [keys, tag, servers, shield, quizlink],
        "reel-03": [slot, seesaw, pro], "reel-04": [legend, word, fontsize, trash], "reel-05": [stare, tabs, alone, invite]}

# Per chapter: the shots in order. (name, cx, cy, width, word, move). "" word = the chapter's start.
W = 1080
SHOTS = {
 "reel-01": [
  [("scene_1", 540, 800, W, "", "in"), ("insult", 540, 790, W, "שאנזו", "in"), ("scene_1", 790, 680, 560, "העליב", "punch"), ("insult", 370, 660, 640, "אחי", "right")],
  [("scene_1", 790, 690, 480, "", "punch"), ("build", 540, 820, W, "הלך", "in"), ("scene_2", 540, 850, W, "רק", "left"), ("scene_2", 270, 700, 560, "להשפיל", "punch"), ("fuel", 540, 760, W, "כי", "in"), ("fuel", 400, 630, 620, "הדלק", "punch")],
  [("scene_3", 540, 800, 900, "", "in"), ("kicked", 540, 780, W, "ברגע", "right"), ("kicked", 330, 660, 600, "זרק", "punch"), ("pileup", 540, 800, W, "והוריד", "in"), ("scene_3", 540, 700, 560, "משהו", "punch")],
  [("crying", 540, 790, W, "", "in"), ("hero", 540, 750, W, "בניתי", "punch"), ("clip_course_files", 0, 0, 0, "שכבה", ""), ("clip_course_files", 1, 0, 0, "פותחת", ""), ("clip_what_if", 0, 0, 0, "ומחשבת", ""), ("hero", 540, 660, 760, "תבדקו", "punch")],
 ],
 "reel-02": [
  [("scene_1", 540, 790, W, "", "in"), ("keys", 560, 780, W, "באייפון", "right"), ("scene_1", 540, 620, 640, "מיליוני", "punch"), ("keys", 420, 680, 640, "איך", "punch")],
  [("scene_2", 420, 790, 900, "", "in"), ("scene_2", 790, 660, 560, "ומכרה", "punch"), ("tag", 540, 800, W, "ככה", "in"), ("tag", 620, 750, 780, "חינם", "punch")],
  [("servers", 540, 830, W, "", "up"), ("tag", 540, 620, 600, "אז", "punch"), ("scene_3", 540, 790, W, "או", "in"), ("scene_3", 330, 700, 540, "הכי", "punch")],
  [("shield", 540, 730, W, "", "in"), ("shield", 780, 560, 720, "שרת", "punch"), ("shield", 430, 830, 880, "הכול", "left"), ("quizlink", 540, 800, W, "ואפילו", "in"), ("quizlink", 540, 680, 700, "בוואטסאפ", "punch"), ("clip_share_link", 0, 0, 0, "השאלות", ""), ("shield", 540, 760, W, "אפס", "in"), ("tag", 540, 780, 800, "שקל", "punch"), ("clip_what_if", 0, 0, 0, "ואין", ""), ("shield", 280, 720, 660, "חינם", "punch")],
 ],
 "reel-03": [
  [("scene_1", 540, 830, W, "", "in"), ("slot", 560, 800, W, "טריק", "right"), ("scene_1", 850, 640, 540, "בית", "punch"), ("scene_1", 330, 720, 600, "וזה", "punch"), ("seesaw", 540, 700, W, "במועד", "in")],
  [("slot", 680, 730, 640, "", "punch"), ("scene_2", 540, 820, W, "כשאתה", "in"), ("seesaw", 230, 880, 560, "76", "punch"), ("scene_2", 420, 880, 640, "המוח", "left"), ("scene_2", 720, 560, 640, "92", "punch")],
  [("scene_3", 540, 800, W, "", "in"), ("scene_3", 790, 620, 520, "אכזרי", "punch"), ("scene_3", 300, 1070, 560, "מוחק", "punch"), ("seesaw", 540, 710, W, "שאלה", "in"), ("scene_3", 310, 580, 620, "וירדת", "punch"), ("pro", 540, 780, W, "מהמרים", "in"), ("pro", 560, 700, 620, "בלי", "punch"), ("pro", 700, 1030, 560, "נזק", "punch")],
  [("seesaw", 540, 700, W, "", "in"), ("pro", 540, 830, W, "תבדוק", "left"), ("clip_what_if", 0, 0, 0, "בסימולטור", ""), ("clip_what_if", 1, 0, 0, "כמה", ""), ("scene_2", 500, 800, 980, "חינם", "in")],
 ],
 "reel-04": [
  [("legend", 540, 800, W, "", "in"), ("legend", 760, 700, 600, "תביאו", "punch"), ("scene_1", 540, 840, W, "אז", "right"), ("scene_1", 230, 620, 520, "סטודנט", "punch"), ("scene_1", 700, 850, 640, "והעמיד", "punch")],
  [("scene_1", 700, 640, 480, "", "in"), ("fontsize", 560, 800, W, "דוחסים", "in"), ("fontsize", 250, 700, 540, "שלוש", "punch"), ("word", 540, 820, W, "בוורד", "right"), ("scene_2", 540, 850, W, "ואז", "in"), ("scene_2", 500, 1040, 820, "איפה", "punch"), ("scene_2", 850, 450, 520, "בזמן", "punch")],
  [("legend", 280, 720, 600, "", "punch"), ("scene_3", 540, 800, W, "שלוש", "up"), ("scene_3", 440, 620, 640, "שאלה", "right"), ("trash", 540, 830, W, "וכל", "in"), ("trash", 750, 800, 660, "עפה", "punch")],
  [("word", 540, 800, W, "", "in"), ("word", 640, 720, 800, "שמתפרק", "punch"), ("clip_cheat_sheet", 0, 0, 0, "יש", ""), ("clip_cheat_sheet", 1, 0, 0, "להדפסה", ""), ("scene_3", 800, 720, 620, "חינם", "punch")],
 ],
 "reel-05": [
  [("scene_1", 540, 790, W, "", "in"), ("stare", 540, 780, W, "במוח", "punch"), ("scene_1", 380, 780, 640, "ארבע", "punch"), ("scene_1", 830, 690, 520, "מישהו", "punch"), ("stare", 540, 780, 820, "ושותק", "in"), ("scene_3", 540, 800, W, "קוראים", "left")],
  [("alone", 540, 830, W, "", "in"), ("alone", 440, 760, 560, "ילד", "punch"), ("tabs", 540, 830, W, "פותח", "in"), ("tabs", 540, 700, 700, "ותוך", "up"), ("scene_2", 540, 820, W, "בודק", "in"), ("scene_2", 750, 760, 620, "אלפקה", "punch")],
  [("scene_1", 830, 800, 640, "", "right"), ("scene_3", 540, 680, 760, "טיימר", "punch"), ("stare", 540, 780, W, "הבושה", "in"), ("scene_3", 540, 760, W, "נועלת", "punch"), ("scene_3", 280, 740, 520, "בלי", "right"), ("scene_3", 800, 740, 520, "ידבר", "punch")],
  [("invite", 540, 800, W, "", "in"), ("clip_study_room", 0, 0, 0, "חדרי", ""), ("clip_study_room", 1, 0, 0, "עם", ""), ("invite", 540, 650, 720, "קישור", "punch"), ("scene_3", 540, 800, W, "ונכנסים", "in")],
 ],
}

if __name__ == "__main__":
    for name, fs in DRAW.items():
        for f in fs:
            (ROOT / name / f"{f.__name__}.svg").write_text(f(), encoding="utf-8")
        meta = json.loads((ROOT / name / "meta.json").read_text(encoding="utf-8"))
        assert len(meta["chapters"]) == len(SHOTS[name]), name
        for c, shots in zip(meta["chapters"], SHOTS[name]):
            c["shots"] = [dict(zip(("art", "x", "y", "w", "word", "move"), s)) for s in shots]
        (ROOT / name / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
