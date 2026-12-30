"""Three comic scenes for reel 01, drawn here (no image service, no cost, no letters in the art). python draw.py OUT_DIR"""
import math
import random
import sys
from pathlib import Path

INK = "#070d1c"
random.seed(7)


def P(d, fill, w=8, stroke=INK, o=1, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" opacity="{o}" {extra}/>'


def L(d, w=7, stroke=INK, o=1):
    return P(d, "none", w, stroke, o)


def E(cx, cy, rx, ry, fill, w=8, stroke=INK, o=1, extra=""):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" opacity="{o}" {extra}/>'


def R(x, y, w, h, fill, rx=0, sw=8, stroke=INK, o=1, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{o}" {extra}/>'


def M(move, p, body):
    """A part that moves (generators/shared/motion.js reads data-m). No transform of its own, so numbers are in the parent's space."""
    return f'<g data-m="{move}" data-p="{",".join(str(v) for v in p)}">{body}</g>'


def G(body, x=0, y=0, s=1, rot=0, flip=False, extra=""):
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({-s if flip else s},{s})" {extra}>{body}</g>'


DEFS = """<defs>
<pattern id="dot" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="11" cy="11" r="4" fill="#000" opacity=".22"/></pattern>
<radialGradient id="warm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset="1" stop-color="#ffb32e" stop-opacity="0"/></radialGradient>
<radialGradient id="red" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff5a5f" stop-opacity=".9"/><stop offset="1" stop-color="#c62839" stop-opacity="0"/></radialGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd77a"/><stop offset="1" stop-color="#e8862e"/></linearGradient>
<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3c2" stop-opacity=".85"/><stop offset="1" stop-color="#fff3c2" stop-opacity="0"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22386b"/><stop offset="1" stop-color="#070d1c"/></linearGradient>
</defs>"""


def svg(body, under="#070d1c", up=170):
    """The whole drawing sits higher by `up`: faces and action stay above the subtitles; `under` fills the bottom."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">{DEFS}'
            f'<rect width="1080" height="1920" fill="{under}"/><g transform="translate(0,-{up})">{body}</g></svg>')


def dots(x, y, w, h, o=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#dot)" opacity="{o}"/>'


def rays(cx, cy, n, r0, r1, color, o=.5, w=6):
    out = ""
    for i in range(n):
        a = i / n * 2 * math.pi + random.random() * .1
        k = r0 + random.random() * 60
        out += L(f"M{cx + math.cos(a) * k:.0f} {cy + math.sin(a) * k:.0f} L{cx + math.cos(a) * r1:.0f} {cy + math.sin(a) * r1:.0f}", w, color, o)
    return out


def head(skin, shade, hair, mood, glasses=False, stache=None):
    """Looks to the right of the drawing; (0,0) is the middle of the face, about 190 wide."""
    b = E(-88, 6, 20, 30, skin) + E(88, 6, 20, 30, skin)
    b += P("M-86 -40 C-92 40 -74 92 -34 118 Q4 138 44 116 C82 90 96 36 88 -40 C80 -112 -78 -112 -86 -40 Z", skin)
    b += P("M-84 -20 C-86 46 -68 90 -34 116 Q-16 126 0 128 C-44 96 -56 40 -52 -34 Z", shade, 0, "none")
    if mood == "smug":
        brows = L("M-62 -46 Q-36 -62 -10 -48", 13) + L("M20 -58 Q46 -74 72 -54", 13)
        mouth = L("M-22 66 Q14 80 52 52", 10) + L("M52 52 q10 -4 12 -14", 8)
    elif mood == "angry":
        brows = P("M-70 -62 L-8 -34 L-12 -20 L-72 -44 Z", INK, 6) + P("M74 -62 L12 -34 L16 -20 L76 -44 Z", INK, 6)
        mouth = P("M-34 62 Q4 44 42 62 L34 90 Q4 78 -26 90 Z", "#5a0f18", 8) + L("M-26 66 L34 66", 9, "#fff")
    elif mood == "grin":
        brows = P("M-70 -58 L-10 -36 L-12 -24 L-72 -42 Z", INK, 6) + P("M74 -58 L14 -36 L18 -24 L76 -42 Z", INK, 6)
        mouth = P("M-40 52 Q4 70 48 46 Q40 100 0 100 Q-30 96 -40 52 Z", "#5a0f18", 8) + P("M-32 58 Q4 72 40 54 L36 66 Q4 80 -28 70 Z", "#fff", 0, "none")
    else:  # scream
        brows = L("M-68 -40 Q-40 -70 -12 -58", 12) + L("M16 -58 Q44 -70 72 -40", 12)
        mouth = E(4, 74, 30, 36, "#5a0f18") + P("M-16 96 Q4 80 24 96 Q4 112 -16 96 Z", "#e8606a", 0, "none")
    eyes = ""
    for ex in (-34, 40):
        eyes += (E(ex, -12, 19, 17 if mood != "scream" else 22, "#fff", 6) + E(ex + 4, -10, 7 if mood != "scream" else 5, 7 if mood != "scream" else 5, INK, 0))
    b += M("wink", (random.choice([1.9, 2.3, 2.7]), round(random.random(), 2), 3, -12), eyes) + M("swing", (0, 0, -5 if mood != "smug" else 4, .19, 3, -40), brows) + L("M6 -6 Q30 24 4 34", 8)
    b += M("talk", (.55 if mood in ("angry", "smug") else .75, .17 if mood != "scream" else .11, 4, 66), mouth)
    if glasses:
        b += P("M-76 -30 Q-36 -44 -6 -28 Q-10 14 -40 16 Q-72 14 -76 -30 Z", "#0a0f1d", 8) + P("M16 -28 Q46 -44 84 -30 Q80 14 50 16 Q20 14 16 -28 Z", "#0a0f1d", 8)
        b += L("M-8 -26 Q4 -34 18 -26", 8) + L("M-62 -24 L-40 -28", 7, "#f6c84c") + L("M28 -24 L50 -28", 7, "#f6c84c")
    if stache:
        b += P("M-44 46 Q-18 26 4 40 Q28 26 56 44 Q34 62 4 50 Q-24 64 -44 46 Z", stache, 7)
    b += hair
    return b


HAIR_SILVER = P("M-92 -28 C-112 -110 -40 -150 30 -138 C98 -132 112 -80 94 -26 C84 -66 62 -76 40 -82 C4 -62 -50 -70 -68 -60 C-82 -50 -86 -40 -92 -28 Z", "#cfd6e4") + L("M-64 -92 Q-6 -126 62 -104", 6, "#7b86a0") + L("M-50 -112 Q8 -142 70 -112", 5, "#7b86a0")
HAIR_DARK = P("M-92 -24 C-108 -84 -82 -124 -40 -126 C-28 -156 40 -150 52 -126 C100 -122 112 -70 92 -26 C82 -54 66 -70 46 -66 C20 -90 -10 -60 -34 -72 C-50 -56 -74 -58 -92 -24 Z", "#2a1b17") + L("M-54 -102 Q-20 -124 16 -108", 6, "#5d4034")


def magnate():
    """Black suit, sunglasses, a hand that waves him away. (0,0) = neck."""
    b = P("M-190 560 L-176 90 Q-164 20 -82 -4 L0 20 L82 -4 Q160 20 176 90 L190 560 Z", "#151b2c")
    b += P("M-190 560 L-176 90 Q-164 20 -82 -4 L-60 40 L-96 560 Z", "#0b101e", 0, "none")
    b += P("M-62 0 L0 190 L62 0 L26 -16 L-26 -16 Z", "#f4f1e8", 7) + P("M-16 16 L16 16 L26 150 L0 186 L-26 150 Z", "#f6c84c", 7)
    b += P("M-86 -6 L-52 -10 L-6 196 L-30 214 L-104 96 L-62 82 Z", "#222b45", 7) + P("M86 -6 L52 -10 L6 196 L30 214 L104 96 L62 82 Z", "#222b45", 7)
    b += E(0, 260, 13, 13, "#f6c84c", 6) + P("M-138 120 L-92 110 L-88 138 Z", "#c62839", 6)
    b += R(-40, -54, 80, 60, "#d99a72", 14, 7)
    b += M("swing", (5, 0, 8, .9, 0, -40), G(head("#efbf95", "#d59a72", HAIR_SILVER, "smug", glasses=True) + L("M-58 30 q14 22 28 30", 5, "#a8714f") + L("M66 26 q-6 24 -18 34", 5, "#a8714f"), 0, -150, 1.08, -6))
    return b


def flick_arm():
    """The arm that waves him away, from the right shoulder."""
    b = P("M0 0 Q90 40 150 80 Q188 96 214 66 L300 -40 L352 4 L262 134 Q214 202 130 180 Q50 150 -20 96 Z", "#1b2338")
    b += P("M296 -36 L352 6 L336 28 L280 -18 Z", "#f4f1e8", 6)
    hand = P("M300 -40 Q286 -96 314 -124 L330 -150 Q346 -164 354 -146 L346 -108 L386 -158 Q404 -168 408 -148 L374 -96 L420 -124 Q438 -126 434 -106 L390 -68 L424 -74 Q440 -66 426 -52 L382 -30 Q374 8 350 8 Z", "#efbf95", 7)
    return b + hand


def mechanic(mood="angry", arm=True):
    """Blue work jacket, moustache, a wrench. (0,0) = neck."""
    b = P("M-214 560 L-200 110 Q-188 24 -90 -8 L0 14 L90 -8 Q188 24 200 110 L214 560 Z", "#2f64a8")
    b += P("M214 560 L200 110 Q188 24 90 -8 L70 60 L108 560 Z", "#234d85", 0, "none")
    b += P("M-70 -6 L0 120 L70 -6 L30 -18 L-30 -18 Z", "#e9e1cf", 7)
    b += P("M-94 -10 L-56 -16 L-4 122 L-66 112 Z", "#3d77bf", 7) + P("M94 -10 L56 -16 L4 122 L66 112 Z", "#3d77bf", 7)
    b += L("M0 122 L0 560", 7) + R(-150, 150, 96, 86, "#285792", 10, 7) + R(58, 150, 96, 86, "#285792", 10, 7) + L("M-150 176 L-54 176", 6) + L("M58 176 L154 176", 6)
    b += P("M-120 300 q40 24 10 60 q-34 10 -40 -24 Z", "#1a2b47", 0, "none", .7) + P("M90 420 q46 -6 34 34 q-30 22 -48 -6 Z", "#1a2b47", 0, "none", .7)
    b += R(-46, -56, 92, 66, "#c4845c", 14, 7)
    b += M("swing", (3.5, 0, -6, .31, 0, -50), G(head("#dda377", "#bf8259", HAIR_DARK, mood, stache="#2a1b17") + "".join(E(random.randint(-55, 60), random.randint(86, 112), 3, 3, "#4a2f22", 0) for _ in range(34)), 0, -154, 1.1, 5, flip=True))
    if arm:
        still, b = b, ""
        b += P("M-176 60 Q-268 130 -262 250 Q-250 300 -186 290 L-20 232 L-40 158 L-160 196 Q-168 150 -120 110 Z", "#2f64a8")
        wrench = P("M-30 -26 L190 -26 Q200 -74 254 -78 L236 -34 L262 -6 L300 -16 Q300 40 244 46 Q204 46 190 22 L-30 22 Q-60 20 -60 -2 Q-60 -24 -30 -26 Z", "#b9c4d8") + L("M-14 -8 L172 -8", 6, "#eef3ff")
        b += G(wrench, -20, 214, 1, -38)
        b += P("M-46 162 Q14 150 34 186 Q50 232 4 246 Q-40 256 -52 224 Z", "#dda377") + L("M-26 188 L24 180", 6) + L("M-26 212 L26 204", 6)
        b = still + M("swing", (9, 0, -10, .26, -160, 90), b)
    return b


def tractor():
    """A vintage tractor, seen from the side, about 560 wide."""
    b = P("M150 130 L380 130 Q396 132 398 150 L398 250 L150 250 Z", "#2f7d4f") + "".join(L(f"M{300 + i * 24} 152 L{300 + i * 24} 228", 6) for i in range(4))
    b += P("M40 40 L190 40 L206 250 L60 250 Z", "#38975f", 8) + R(60, 60, 110, 90, "#ffd77a", 10, 7)
    b += R(226, 40, 26, 92, "#24304a", 6, 7) + E(240, 18, 22, 14, "#ffffff", 0, o=.6)
    for cx, cy, r in ((90, 270, 118), (370, 300, 78)):
        b += E(cx, cy, r, r, "#1b2338") + E(cx, cy, r * .58, r * .58, "#f6c84c") + E(cx, cy, r * .18, r * .18, "#c62839")
        b += "".join(L(f"M{cx + math.cos(a) * r * .8:.0f} {cy + math.sin(a) * r * .8:.0f} L{cx + math.cos(a) * r * .98:.0f} {cy + math.sin(a) * r * .98:.0f}", 12, "#3a4663") for a in [i * math.pi / 8 for i in range(16)])
    return b


def wheel(cx, cy, r, hub="#d9e1f2"):
    b = E(cx, cy, r, r, "#10151f", 9) + E(cx, cy, r * .66, r * .66, hub, 7)
    b += "".join(L(f"M{cx} {cy} L{cx + math.cos(a) * r * .6:.0f} {cy + math.sin(a) * r * .6:.0f}", 9, "#56627e") for a in [i * math.pi / 3 + .3 for i in range(6)])
    return b + E(cx, cy, r * .17, r * .17, "#f6c84c", 6)


def red_car():
    """A low 1960s coupe, long nose to the right, about 640 wide. No badge."""
    b = E(320, 222, 340, 26, "#000", 0, o=.45)
    b += P("M10 170 Q6 110 70 96 L170 84 Q230 10 330 14 Q396 18 440 90 L560 108 Q640 122 646 172 L636 196 L24 200 Z", "#d4293d")
    b += P("M24 200 L636 196 L646 172 Q500 150 330 160 Q160 170 10 170 Z", "#99182b", 0, "none")
    b += P("M192 88 Q240 34 320 32 L330 92 Z", "#bfe4f2", 8) + P("M346 32 Q392 40 420 92 L350 92 Z", "#bfe4f2", 8) + L("M214 80 L268 44", 7, "#fff")
    b += L("M80 118 Q300 96 560 126", 9, "#ff7d8b") + E(610, 138, 18, 15, "#fff3c2", 7) + R(8, 118, 18, 34, "#ffb32e", 6, 6)
    b += L("M470 138 l40 3 M470 154 l40 3", 6) + wheel(140, 190, 62) + wheel(504, 190, 62)
    return b


def scene1():
    b = R(0, 0, 1080, 1920, "#14224a", sw=0)
    b += R(70, 250, 940, 930, "url(#sky)", 18, 14)
    b += P("M70 900 Q260 820 420 880 Q640 960 800 850 Q920 790 1010 840 L1010 1180 L70 1180 Z", "#8a5a24", 0, "none", .55)
    b += E(820, 470, 230, 230, "url(#warm)", 0) + E(820, 470, 70, 70, "#fff0c4", 0)
    b += G(tractor(), 500, 660, .98) + "".join(L(f"M{x} 262 L{x} 1176", 16, "#0d1733") for x in (383, 697)) + L("M82 620 L998 620", 16, "#0d1733")
    b += "".join(P(f"M{x} 262 L{x + 90} 262 L{x - 170} 1176 L{x - 260} 1176 Z", "#fff", 0, "none", .12) for x in (380, 720))
    b += R(0, 1180, 1080, 740, "url(#floor)", sw=0) + L("M0 1184 L1080 1184", 12)
    b += "".join(L(f"M540 1180 L{x} 1920", 5, "#3c5590", .5) for x in range(-600, 1800, 240))
    b += dots(0, 0, 1080, 250) + dots(0, 1180, 1080, 740, .8) + dots(0, 250, 70, 930) + dots(1010, 250, 70, 930)
    b += M("swing", (1.2, 0, -10, 1.1, 250, 1500), G(magnate(), 250, 932, .98))
    b += M("swing", (17, 0, 0, .34, 396, 1000), G(flick_arm(), 396, 990, .72))
    b += M("throb", (), "".join(L(f"M{690 + i * 8} {850 + i * 38} q34 -10 52 -34", 10, "#fff", .9) for i in range(3)))
    b += M("swing", (1.6, -12, 0, .42, 838, 1500), G(mechanic("angry"), 838, 986, .98))
    b += G(red_car(), 40, 1210, .94)
    b += M("talk", (1.35, .2, 838, 700), L("M706 700 l-34 -30 M752 684 l-8 -46 M930 670 l18 -42 M972 706 l40 -26", 13, "#c62839"))
    return svg(b)


def miura():
    """A low golden wedge of the late sixties, nose to the right, about 800 wide. No badge."""
    b = E(400, 268, 430, 32, "#000", 0, o=.6)
    b += P("M8 214 Q0 128 62 112 L196 96 Q286 14 424 22 Q512 30 566 108 L724 132 Q804 150 808 206 L794 240 L22 244 Z", "#f6c02c")
    b += P("M22 244 L794 240 L808 206 Q600 178 400 190 Q200 202 8 214 Z", "#c4860f", 0, "none")
    b += P("M236 100 Q306 40 414 40 L424 108 Z", "#1c2c55", 8) + P("M444 40 Q506 52 540 108 L450 108 Z", "#1c2c55", 8) + L("M270 90 L340 52", 8, "#9fc4ff")
    b += L("M50 138 Q330 104 714 150", 11, "#fff1b0") + "".join(L(f"M{92 + i * 26} {150 + i * 2} l-10 44", 9) for i in range(4))
    b += P("M668 142 Q716 128 762 154 Q736 182 686 172 Q664 162 668 142 Z", "#fff7d6", 8) + "".join(L(f"M{676 + i * 20} {138 - (i == 2) * 2} l6 -20", 7) for i in range(4))
    b += R(8, 140, 20, 44, "#ff4d4d", 6, 6) + wheel(170, 232, 80) + wheel(628, 232, 80)
    return b


def scene2():
    b = R(0, 0, 1080, 1920, "#0a1128", sw=0)
    b += "".join(R(x, 300, 14, 960, "#132046", sw=0) for x in range(60, 1080, 150))
    b += "".join(L(f"M0 {y} L1080 {y}", 16, "#16244d") for y in (330, 470)) + "".join(L(f"M{x} 330 L{x + 150} 470 L{x + 300} 330", 10, "#16244d") for x in range(-60, 1080, 300))
    for x in (250, 830):
        b += L(f"M{x} 0 L{x} 540", 7) + P(f"M{x - 66} 604 Q{x - 56} 536 {x} 534 Q{x + 56} 536 {x + 66} 604 Z", "#24345f") + E(x, 610, 30, 16, "#ffe9a8", 6)
        b += P(f"M{x - 60} 612 L{x + 60} 612 L{x + 300} 1420 L{x - 300} 1420 Z", "#ffd77a", 0, "none", .09)
    b += R(0, 1420, 1080, 500, "url(#floor)", sw=0) + L("M0 1422 L1080 1422", 12)
    b += E(640, 1210, 560, 330, "url(#warm)", 0, o=.55)
    for x, y, r in ((110, 1420, 90), (210, 1440, 70), (940, 1430, 96), (860, 1452, 64), (480, 1462, 70)):
        b += E(x, y, r * 1.4, r * .7, "#9fb2dd", 0, o=.2)
    b += dots(0, 0, 1080, 330) + dots(0, 1420, 1080, 500)
    cx, cy = 940, 920
    b += rays(cx, cy, 24, 20, 150, "#ffb32e", .9, 8) + rays(cx, cy, 16, 10, 90, "#fff3c2", 1, 6) + E(cx, cy, 56, 56, "url(#warm)", 0)
    b += M("swing", (0, 0, -7, .21, 0, 0), G(miura(), 276, 1112, .98))
    b += M("throb", (), P("M932 1262 L1080 1186 L1080 1420 L932 1292 Z", "url(#beam)", 0, "none"))
    b += M("yank", (70, 26, 5, 0, .55, 190, 1500), M("swing", (2.2, 0, -12, .38, 190, 1400), G(mechanic("grin", arm=False), 190, 950, .88)))
    tarp_at = "translate(-22,62) scale(.95)"
    tarp = P("M300 1030 Q250 830 330 690 Q420 560 600 600 Q560 640 640 672 Q780 640 900 730 Q840 750 880 820 Q760 790 700 840 Q600 820 560 900 Q470 900 440 1010 Q390 990 360 1070 Z", "#31456f", 10)
    tarp += L("M330 940 Q340 760 470 660", 9, "#1b2a4c") + L("M420 930 Q440 790 610 720", 9, "#1b2a4c") + L("M360 810 Q420 680 560 630", 7, "#5874ad")
    tarp = M("swing", (3.5, 14, -20, .33, 400, 1020), tarp)
    b += f'<g data-m="yank" data-p="200,170,24,0,.6,400,1030"><g transform="{tarp_at}">' + tarp
    b += P("M356 960 Q420 990 440 1010 L392 1076 Q330 1060 300 1030 Z", "#31456f", 8)
    b += P("M262 1000 Q300 940 390 990 L424 1020 L382 1082 L330 1050 Q300 1110 236 1130 Z", "#2f64a8") + E(398, 1036, 42, 36, "#dda377") + "</g></g>"
    b += L("M300 640 q-10 -60 -52 -90 M360 590 q4 -58 -18 -96 M262 700 q-50 -34 -96 -30", 12, "#e8eefc", .8)
    for _ in range(46):
        x, y = random.randint(520, 1060), random.randint(760, 1420)
        b += L(f"M{x} {y} l{random.randint(-30, -8)} {random.randint(10, 34)}", random.randint(4, 8), random.choice(["#ffd45e", "#fff3c2", "#ff9d2e"]), .95)
    return svg(b)


def doc(w=96):
    """A red file, the same one again and again. No letters."""
    h = w * 1.28
    return (P(f"M0 0 L{w * .68} 0 L{w} {w * .32} L{w} {h} L0 {h} Z", "#fdf3ee", 8) + P(f"M{w * .68} 0 L{w * .68} {w * .32} L{w} {w * .32} Z", "#e9c9c4", 7)
            + R(w * .12, h * .46, w * .76, h * .28, "#d4293d", 8, 6) + L(f"M{w * .14} {h * .2} L{w * .52} {h * .2} M{w * .14} {h * .34} L{w * .82} {h * .34} M{w * .14} {h * .86} L{w * .7} {h * .86}", 7, "#c9a5a0"))


def popup(w=190):
    return (R(0, 0, w, w * .66, "#fdf3ee", 16, 8) + R(0, 0, w, w * .17, "#c62839", 16, 8) + E(w * .5, w * .42, w * .17, w * .17, "#d4293d", 7)
            + L(f"M{w * .43} {w * .35} L{w * .57} {w * .49} M{w * .57} {w * .35} L{w * .43} {w * .49}", 11, "#fff"))


def scene3():
    b = R(0, 0, 1080, 1920, "#0b1230", sw=0)
    b += R(690, 300, 300, 420, "#16265a", 14, 14) + E(900, 392, 52, 52, "#fdf1c4", 0) + E(922, 378, 48, 48, "#16265a", 0) + L("M840 312 L840 708 M702 510 L978 510", 12)
    b += "".join(E(random.randint(710, 970), random.randint(320, 690), 4, 4, "#fff", 0) for _ in range(18))
    b += E(540, 1080, 640, 620, "url(#red)", 0, o=.75) + rays(540, 1010, 40, 330, 900, "#ff5a5f", .28, 14) + dots(0, 0, 1080, 1920, .7)
    # the whirlwind: files and error windows on a spiral out of the screen
    cx, cy = 540, 1010
    back, front = "", ""
    for i in range(26):
        a, r = i * .72 + .4, 250 + i * 11
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * .72 - i * 6
        if not (-60 < x < 1100 and 360 < y < 1500) or (300 < x < 780 and 700 < y < 1150):
            continue
        item = G(popup(150 + i), x - 80, y - 50, 1, math.degrees(math.sin(a)) * .22) if i % 4 == 0 else G(doc(74 + i * 1.7), x - 44, y - 56, 1, math.degrees(math.cos(a)) * .32)
        back += M("burst", (round(cx - x), round(cy + 250 - y), round(.04 * i, 2), .55), M("swing", (7, random.randint(-18, 18), random.randint(-24, 24), round(.5 + random.random() * .5, 2), round(x), round(y)), item))
    b += L("M300 1200 Q80 1000 230 760 Q420 520 740 640 Q980 760 860 1050", 16, "#ff5a5f", .55) + L("M370 1240 Q180 1060 300 860 Q480 640 700 740", 10, "#ffb3a8", .55) + back
    hoodie = P("M250 1560 Q260 1200 400 1110 L470 1080 L610 1080 L680 1110 Q820 1200 830 1560 Z", "#3a4a78") + P("M680 1110 Q820 1200 830 1560 L700 1560 Q690 1260 610 1100 Z", "#2a365c", 0, "none")
    hoodie += P("M404 1100 Q420 1010 540 1006 Q660 1010 676 1100 Q620 1180 540 1176 Q460 1180 404 1100 Z", "#2a365c") + L("M505 1166 L495 1280 M575 1166 L588 1286", 9, "#f4f1e8") + E(495, 1290, 10, 14, "#f6c84c", 5) + E(588, 1296, 10, 14, "#f6c84c", 5)
    b += hoodie
    messy = P("M-100 -16 C-130 -76 -92 -104 -74 -96 C-86 -140 -42 -150 -24 -126 C-14 -168 40 -160 42 -128 C72 -156 112 -130 92 -100 C124 -96 120 -50 92 -22 C84 -60 60 -66 40 -60 C18 -86 -4 -54 -28 -70 C-46 -46 -70 -54 -100 -16 Z", "#4a2c1d") + L("M-60 -110 q14 -30 40 -30 M20 -128 q20 -26 46 -18", 7, "#7a4c32")
    b += M("swing", (4, 7, 0, .09, 540, 1050), G(head("#e9b98f", "#cd9670", messy, "scream") + L("M-58 22 q20 10 40 2 M20 24 q20 10 42 -2", 6, "#8a5aa0"), 540, 900, 1.3))
    for s, x0 in ((False, 360), (True, 720)):  # both hands on the head
        arm = P("M-20 380 Q-130 300 -112 160 L-44 10 L44 38 L-4 180 Q-12 250 74 300 Z", "#3a4a78")
        hand = P("M-52 22 Q-66 -56 -20 -90 L4 -100 Q28 -100 22 -78 L50 -80 Q72 -70 52 -50 L74 -44 Q90 -28 66 -16 L78 0 Q84 24 52 22 L46 46 Z", "#e9b98f") + L("M2 -66 L40 -60 M10 -36 L56 -28", 6)
        b += M("swing", (6, 0, -26, .14 if s else .17, x0, 1150), G(arm + hand, x0, 850, 1, 0, s))
    b += L("M392 760 l-46 -40 M438 712 l-18 -60 M688 760 l46 -40 M642 712 l18 -60", 13, "#fff", .9) + M("drip", (90, .9), P("M706 866 q-30 46 0 62 q30 -16 0 -62 Z", "#9fd4ff", 6))
    b += R(0, 1490, 1080, 430, "#3a2318", sw=0) + L("M0 1494 L1080 1494", 14) + L("M0 1560 L1080 1560 M0 1700 L1080 1700", 7, "#5a3826")
    lap = P("M300 1250 L780 1250 Q800 1252 798 1274 L772 1500 L308 1500 L282 1274 Q280 1252 300 1250 Z", "#c4cde0", 10) + E(540, 1372, 34, 34, "#e9eefb", 6) + P("M230 1500 L850 1500 L880 1542 L200 1542 Z", "#8d98b4", 10)
    b += M("throb", (), E(540, 1240, 330, 110, "url(#red)", 0)) + lap
    for x, y, c in ((96, 1420, "#c62839"), (196, 1452, "#f6c84c"), (928, 1430, "#2f64a8")):
        b += R(x - 44, y, 88, 90, c, 14, 8) + E(x, y, 44, 13, "#3b2016", 7) + L(f"M{x + 46} {y + 22} q38 4 30 34 q-8 20 -32 14", 9) + M("swing", (0, 10, -18, .6, 0, 0), L(f"M{x - 8} {y - 22} q-18 -22 2 -40 M{x + 20} {y - 26} q-14 -18 4 -36", 6, "#fff", .5))
    for y, c, dx in ((1590, "#2f64a8", 0), (1546, "#c62839", 22), (1504, "#2f7d4f", -8)):
        b += R(806 + dx, y + 60, 250, 44, c, 8, 8) + L(f"M{826 + dx} {y + 82} L{1030 + dx} {y + 82}", 7, "#fdf3ee")
    b += G(doc(100), 120, 660, 1, -18) + G(popup(200), 800, 800, 1, 9) + G(popup(170), 70, 980, 1, -10) + G(doc(92), 910, 1090, 1, 16) + G(doc(80), 190, 1180, 1, 12)
    return svg(b, "#3a2318")


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for n, f in enumerate((scene1, scene2, scene3), 1):
        (out / f"scene_{n}.svg").write_text(f(), encoding="utf-8")
