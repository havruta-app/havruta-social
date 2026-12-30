"""Scenes and scripts of the voice reels 2-5. python3 art/make_reels.py : writes art/reel-0N/scene_*.svg and meta.json."""
import json
import math
import random
from pathlib import Path
from lib import *

ROOT = Path(__file__).parent


def r2s1():  # a flashlight app that earns money
    random.seed(21)
    b = bg("#0a1030", "#141c3c", glow_at=(540, 620))
    b += M("throb", (), P("M470 900 L120 330 L960 330 L610 900 Z", "url(#warm)", 0, "none"))
    b += rain([coin(random.randint(60, 1020), random.randint(420, 900), random.randint(28, 48)) for _ in range(18)], 420, 1.0)
    b += person(540, 1110, 1.05, "#7c4dbb", ((-190, 190, 60, 8, .4), (150, 20, 90, 6, .35)), mood="shock", hair="messy")
    b += bob(phone(660, 1000, 130, 230, "#fff6cf", 10), 5, -20, .5, (700, 1100))
    b += bob(coin(170, 1330, 70) + coin(280, 1370, 62) + coin(880, 1350, 72) + coin(790, 1390, 56), 0, -18, .45)
    b += num(880, 760, "$", 190, "#8ce0b0", 12) + num(190, 830, "$", 130, "#8ce0b0", -14)
    return svg(b, "#141c3c")


def r2s2():  # it takes your location and sells it
    random.seed(22)
    b = bg("#140a2a", "#1d1438", glow="red", glow_at=(300, 1000))
    b += "".join(L(f"M{x} 320 L{x - 90} 1400", 5, "#3c2d6b", .7) for x in range(120, 1300, 150)) + "".join(L(f"M0 {y} L1080 {y - 60}", 5, "#3c2d6b", .7) for y in range(420, 1400, 150))
    b += bob(phone(100, 880, 260, 460, "#cfe8ff", -8) + pin(245, 1080, 1.4), 3, -14, .6, (230, 1100))
    for i in range(7):
        x, y = 320 + i * 66, 1010 - int(math.sin(i / 6 * math.pi) * 300)
        b += M("burst", (230 - x, 1080 - y, round(.12 * i, 2), .7), bob(pin(x, y, .75), 10, -26, .35 + i * .03, (x, y)))
    b += person(780, 900, 1.05, "#23262f", ((-200, 180, 40, 7, .3), (190, 260, 30, 4, .5)), mood="sly", glasses=True, hair="bald", color="#14161c", skin="#d9a57c")
    b += P("M630 700 Q780 640 930 700 L900 730 Q780 700 660 730 Z", "#14161c") + R(690, 570, 180, 130, "#14161c", 30) + R(690, 660, 180, 30, "#d4293d", 4, 6)
    b += bob(P("M560 1180 Q440 1240 470 1360 Q510 1440 620 1420 Q720 1390 690 1290 Q660 1190 560 1180 Z", "#a9772f") + L("M540 1190 q20 -40 60 -10", 14) + num(580, 1360, "$", 120, "#8ce0b0"), 8, -12, .4, (580, 1190))
    return svg(b, "#1d1438")


def r2s3():  # a paywall on the worst night
    random.seed(23)
    b = bg("#0b1230", "#3a2318", glow="red", glow_at=(720, 900), lines=False)
    b += bob(E(190, 600, 120, 120, "#fdf8ef", 12) + L("M190 600 L190 520 M190 600 L250 630", 14), 9, -8, .15, (190, 600))
    b += person(330, 1060, 1.0, "#3a4a78", ((-110, -70, 130, 9, .16), (110, -70, 130, 9, .19)), mood="shock", hair="messy", color="#4a2c1d")
    wall = R(540, 640, 470, 660, "#8d98b4", 22, 10) + "".join(L(f"M540 {y} L1010 {y}", 7, "#56627e") for y in range(760, 1300, 110))
    b += M("yank", (0, 420, 0, .1, .7, 775, 1300), wall + lock(775, 900, 1.3) + num(775, 1220, "₪", 150, "#f6c84c"))
    b += R(0, 1430, 1080, 60, "#4a2e20", 0, 10)
    b += "".join(M("swing", (14, 0, -10, .12 + i * .02, x, 760), L(f"M{x} 760 q30 -30 10 -70", 12, "#fff", .8)) for i, x in enumerate((180, 250, 430, 490)))
    return svg(b, "#3a2318")


def table(y=1260, color="#14633f"):
    return E(540, y + 170, 600, 230, "#3a2318", 10) + E(540, y + 130, 560, 190, color, 10) + E(540, y + 130, 440, 130, "none", 6, "#f6c84c")


def wheel(cx, cy, r):
    b = E(cx, cy, r, r, "#3a2318", 10)
    for i in range(16):
        a0, a1 = i / 16 * 2 * math.pi, (i + 1) / 16 * 2 * math.pi
        b += P(f"M{cx} {cy} L{cx + math.cos(a0) * r * .86:.0f} {cy + math.sin(a0) * r * .86:.0f} A{r * .86:.0f} {r * .86:.0f} 0 0 1 {cx + math.cos(a1) * r * .86:.0f} {cy + math.sin(a1) * r * .86:.0f} Z", "#d4293d" if i % 2 else "#10151f", 4)
    b += E(cx, cy, r * .42, r * .42, "#f6c84c", 8) + L(f"M{cx - r * .42:.0f} {cy} L{cx + r * .42:.0f} {cy} M{cx} {cy - r * .42:.0f} L{cx} {cy + r * .42:.0f}", 10)
    return M("swing", (300, 0, 0, 1.6, cx, cy), b)


def chips(x, y, n, color):
    return "".join(E(x, y - i * 22, 54, 18, color, 6) for i in range(n))


def r3s1():  # the casino takes your house
    random.seed(31)
    b = bg("#2a0a24", "#1a0716", glow_at=(540, 560))
    b += "".join(M("throb", (), E(x, 320 + (i % 2) * 40, 22, 22, "#ffd45e", 5)) for i, x in enumerate(range(60, 1080, 96)))
    house = P("M-90 40 L0 -50 L90 40 Z", "#d4293d") + R(-66, 34, 132, 100, "#fdf1c4", 6) + R(-20, 70, 40, 64, "#3a2318", 4)
    b += bob(G(house, 850, 800, 1.15), 12, -60, .7, (850, 850)) + L("M760 900 q-60 10 -100 60 M790 950 q-50 20 -70 70", 10, "#fff", .7)
    b += person(330, 1020, 1.05, "#2f64a8", ((-140, 260, 40, 4, .5), (230, 90, 80, 14, .3)), mood="shock", hair="short")
    b += table()
    b += wheel(780, 1270, 170) + bob(chips(190, 1350, 5, "#d4293d") + chips(310, 1380, 3, "#2f64a8") + chips(450, 1360, 4, "#f6c84c"), 0, -10, .4)
    return svg(b, "#1a0716")


def r3s2():  # holding 76, seeing only 92
    random.seed(32)
    b = bg("#10204a", "#0c1530", glow_at=(720, 660))
    cloud = E(720, 680, 290, 190, "#fdf8ef", 12) + E(560, 760, 100, 80, "#fdf8ef", 0) + E(890, 740, 110, 90, "#fdf8ef", 0) + E(500, 910, 40, 34, "#fdf8ef", 9) + E(455, 985, 22, 18, "#fdf8ef", 8)
    b += bob(cloud + num(720, 752, "92", 210, "#f6c84c"), 3, -26, .8, (720, 700))
    b += "".join(M("throb", (), L(f"M{x} {y - 30} L{x} {y + 30} M{x - 30} {y} L{x + 30} {y}", 12, "#fff3c2")) for x, y in ((470, 560), (970, 580), (980, 850), (560, 470), (880, 450)))
    b += person(330, 1140, 1.1, "#c62839", ((-110, 250, 60, 3, .6), (170, 170, 70, 5, .5)), mood="happy", hair="messy")
    paper = sheet(0, 0, 250, 300, 0, 1) + num(125, 200, "76", 130, "#d4293d", -8)
    b += bob(G(paper, 450, 1190, 1, 7), 4, -8, .7, (500, 1400))
    return svg(b, "#0c1530")


def r3s3():  # the last grade wipes the one before
    random.seed(33)
    b = bg("#2a0a14", "#17060c", glow="red", glow_at=(540, 1000))
    b += d.rays(560, 900, 30, 300, 800, "#ff5a5f", .25, 14)
    b += person(830, 800, .92, "#3d2a63", ((-240, 190, 30, 16, .2), (180, 250, 30, 4, .5)), mood="sly", glasses=True, hair="bald", color="#9aa3b5", stache=True)
    b += wheel(420, 1060, 300)
    b += M("yank", (0, -700, -25, .25, .6, 300, 700), bob(num(300, 800, "61", 240, "#ff5a5f", -10), 8, -14, .25, (300, 720)))
    b += M("burst", (300, 200, 1.0, .8), bob(G(sheet(0, 0, 200, 250, 0) + num(100, 170, "76", 100, "#56627e"), 110, 1280, 1, -24) + L("M90 1300 L330 1500 M320 1290 L100 1520", 26, "#d4293d"), 6, -10, .3, (210, 1400)))
    b += person(770, 1320, .72, "#c62839", ((-150, -30, 110, 10, .14), (150, -30, 110, 10, .17)), mood="shock", hair="messy")
    return svg(b, "#17060c")


def r4s1():  # a grad student stands on the A4
    random.seed(41)
    b = bg("#14224a", "#4a2e20", glow_at=(540, 700), lines=False)
    b += R(90, 380, 900, 480, "#1f4d3a", 18, 14) + L("M160 480 q60 -40 120 0 t120 0 M160 570 L400 570 M720 460 L860 600 M860 460 L720 600", 8, "#e9f5ee", .7)
    b += person(230, 900, .82, "#56627e", ((-150, 270, 40, 3, .7), (250, 40, 30, 14, .28)), mood="shock", hair="bald", color="#cfd6e4", glasses=True, stache=True, legs=True)
    b += P("M330 1420 L960 1420 L1040 1640 L270 1640 Z", "#fdf8ef", 10) + "".join(L(f"M{380 - i * 10} {1460 + i * 40} L{920 + i * 12} {1460 + i * 40}", 8, "#8d98b4") for i in range(5))
    b += M("yank", (0, -620, 0, .15, .6, 700, 1400), person(700, 1010, .8, "#7c4dbb", ((-60, 210, 100, 3, .6), (60, 210, 100, 3, .55)), mood="calm", glasses=True, hair="messy", legs=True)
          + P("M560 720 L700 670 L840 720 L700 770 Z", INK) + L("M820 718 L828 800", 9) + E(828, 814, 16, 20, "#f6c84c", 6))
    return svg(b, "#4a2e20")


def r4s2():  # four hundred formulas, and the clock runs
    random.seed(42)
    b = bg("#1a1030", "#3a2318", glow="red", glow_at=(860, 640), lines=False)
    clock = E(850, 610, 160, 160, "#fdf8ef", 14) + "".join(L(f"M{850 + math.cos(i / 12 * 6.283) * 130:.0f} {610 + math.sin(i / 12 * 6.283) * 130:.0f} l0 1", 14) for i in range(12))
    b += bob(clock + M("swing", (360, 0, 0, 2.2, 850, 610), L("M850 610 L850 500", 16, "#d4293d")) + E(850, 610, 16, 16, INK, 0), 7, -10, .18, (850, 610))
    b += person(350, 960, 1.05, "#3a4a78", ((-170, 340, 30, 3, .4), (230, 180, 60, 9, .5)), mood="worried", hair="long", color="#6b3a20")
    b += sheet(170, 1150, 720, 620, -3, 4, True)
    glass = E(0, 0, 130, 130, "#bfe4f2", 22, o=.55) + E(0, 0, 130, 130, "none", 22) + L("M92 92 L220 220", 46) + L("M92 92 L220 220", 24, "#a9772f")
    b += M("swing", (0, 420, 90, .55, 540, 1300), G(glass, 540, 1290))
    b += "".join(M("drip", (90, .8 + i * .1), P(f"M{x} {y} q-24 36 0 50 q24 -14 0 -50 Z", "#9fd4ff", 6)) for i, (x, y) in enumerate(((210, 720), (500, 700))))
    return svg(b, "#3a2318")


def r4s3():  # three columns, the rest goes to the bin
    random.seed(43)
    b = bg("#0c2a2a", "#08181a", glow_at=(470, 850))
    b += bob(sheet(150, 470, 580, 830, -3, 3), 2, -18, .9, (440, 900))
    b += person(850, 1020, .8, "#2f7d4f", ((-240, 90, 60, 10, .4), (130, 240, 40, 4, .6)), mood="happy", hair="long", color="#2a1b17")
    bin_ = P("M760 1350 L1000 1350 L975 1600 L785 1600 Z", "#56627e") + "".join(L(f"M{x} 1380 L{x + 4} 1570", 10) for x in (825, 880, 935)) + R(740, 1320, 280, 40, "#8d98b4", 14)
    for i in range(4):
        x, y = 300 + i * 130, 1400 - i * 40
        ball = P(f"M{x} {y - 46} L{x + 40} {y - 22} L{x + 48} {y + 24} L{x + 6} {y + 46} L{x - 40} {y + 26} L{x - 46} {y - 20} Z", "#e9eefb", 8) + L(f"M{x - 20} {y - 14} L{x + 10} {y + 4} L{x - 6} {y + 26}", 5)
        b += M("drip", (170, round(.8 + i * .15, 2)), M("swing", (60, 60 + i * 10, -90, .4, x, y), ball))
    b += bob(bin_, 5, 0, .25, (880, 1600))
    return svg(b, "#08181a")


def r5s1():  # works four times faster, someone sits and stares
    random.seed(51)
    b = bg("#10204a", "#3a2318", glow_at=(360, 800), lines=False)
    b += "".join(M("drip", (1, .25 + i * .03), L(f"M{40 + i * 8} {760 + i * 80} l{130 - i * 6} 0", 14, "#9fd4ff", .9)) for i in range(7))
    b += person(370, 930, 1.0, "#2f64a8", ((-60, 300, 80, 22, .09), (170, 300, 80, 22, .11)), mood="shock", hair="messy")
    b += person(830, 960, .95, "#56627e", ((-90, 300, 50, 0, 1), (90, 300, 50, 0, 1)), mood="calm", hair="long", color="#1a1a22", tilt=0)
    b += R(0, 1330, 1080, 60, "#6b4330", 0, 10) + R(0, 1390, 1080, 530, "#3a2318", 0, 0)
    b += P("M230 1190 L540 1190 L570 1330 L200 1330 Z", "#c4cde0", 10) + E(385, 1260, 24, 24, "#f4f1e8", 6)
    b += "".join(M("burst", (385 - x, 1190 - y, .1 * i, .5), bob(sheet(x - 40, y - 50, 80, 100, random.randint(-25, 25)), 14, -30, .3 + i * .04, (x, y))) for i, (x, y) in enumerate(((90, 620), (270, 500), (480, 560), (600, 700))))
    return svg(b, "#3a2318")


def alpaca(x, y, s=1):
    wool = "#f6e9d2"
    b = R(-46, -40, 92, 170, wool, 40) + E(0, -80, 84, 76, wool) + E(-52, -168, 22, 52, wool) + E(52, -168, 22, 52, wool)
    b += E(0, -152, 46, 30, wool, 0) + E(-28, -90, 11, 14, INK, 0) + E(28, -90, 11, 14, INK, 0) + E(0, -52, 38, 30, "#e9c9a4", 7) + L("M-10 -58 L0 -48 L10 -58 M0 -48 L0 -36", 6) + E(-54, -60, 14, 10, "#ff9da8", 0) + E(54, -60, 14, 10, "#ff9da8", 0)
    return G(b, x, y, s)


def r5s2():  # alone, fourteen seconds later: alpaca prices
    random.seed(52)
    b = bg("#1b1145", "#141c3c", glow_at=(720, 800))
    b += bob(phone(500, 450, 500, 800, "#cfe8ff", 4) + alpaca(750, 900, 1.45) + R(620, 1120, 260, 90, "#f6c84c", 30, 8) + num(750, 1192, "₪ ?", 76, "#fff"), 3, -20, .7, (750, 850))
    b += "".join(M("throb", (), P(f"M{x} {y} c-30 -40 -80 6 0 56 c80 -50 30 -96 0 -56 Z", "#ff5a5f", 6)) for x, y in ((470, 560), (1010, 520), (990, 1100)))
    b += person(270, 1220, 1.0, "#c62839", ((-60, 270, 60, 3, .6), (250, 30, 90, 8, .35)), mood="happy", hair="messy")
    b += bob(E(190, 640, 110, 110, "#fdf8ef", 12) + num(190, 680, "14", 110, "#d4293d"), 10, -14, .3, (190, 640))
    return svg(b, "#141c3c")


def r5s3():  # two on one timer, locked in
    random.seed(53)
    b = bg("#0c2a3a", "#3a2318", glow_at=(540, 600), lines=False)
    tomato = E(540, 600, 180, 165, "#e8483f", 12) + P("M540 440 L480 400 L530 410 L540 360 L560 412 L616 398 L566 444 Z", "#2f7d4f") + E(540, 610, 112, 112, "#fdf8ef", 8)
    b += bob(tomato + M("swing", (360, 0, 0, 3.5, 540, 610), L("M540 610 L540 525", 16, "#d4293d")) + E(540, 610, 14, 14, INK, 0), 3, -12, .8, (540, 600))
    b += person(280, 1000, .98, "#2f64a8", ((-90, 310, 60, 5, .25), (130, 310, 60, 5, .3)), mood="calm", glasses=True, hair="short")
    b += person(800, 1000, .98, "#7c4dbb", ((-130, 310, 60, 5, .28), (90, 310, 60, 5, .22)), mood="calm", hair="long", color="#6b3a20")
    b += R(0, 1380, 1080, 60, "#6b4330", 0, 10) + R(0, 1440, 1080, 480, "#3a2318", 0, 0)
    for x in (280, 800):
        b += P(f"M{x - 140} 1260 L{x + 140} 1260 L{x + 165} 1380 L{x - 165} 1380 Z", "#c4cde0", 10) + E(x, 1318, 20, 20, "#f4f1e8", 5)
    b += M("yank", (0, 300, 0, .2, .5, 540, 1500), lock(540, 1500, .8))
    return svg(b, "#3a2318")


SCENES = {"reel-02": (r2s1, r2s2, r2s3), "reel-03": (r3s1, r3s2, r3s3), "reel-04": (r4s1, r4s2, r4s3), "reel-05": (r5s1, r5s2, r5s3)}

# name: (id, title, caption, track, archetype, hook, payoff title, hashtags, clip, [(cue, visual, words said, fx, what the picture shows, what moves)])
REELS = {
 "reel-02": ("reel-02-flashlight", "התרמית של [[אפליקציית הפנס]]", "כשמשהו חינם, שווה לשאול מי משלם. בחברותא אין שרת: מה שאתם מכניסים נשאר בדפדפן שלכם.\n\nחינם, בקישור בביו.", "track_community_privacy", "student_survival", "paradox_question", "בלי שרת, [[בדפדפן שלכם]]", ["#סטודנטים", "#פרטיות", "#לימודים", "#אוניברסיטה", "#חברותא"], "clip_share_link", [
  ("", "scene_1", "פעם, אפליקציית פנס פשוטה באייפון עשתה מיליוני דולרים. מפנס! איך לעזאזל?", [], "A surprised student in a dark room holds a glowing phone flashlight while gold coins rain down", "The student looks at the phone in disbelief, coins keep falling, the light beam flickers"),
  ("כי היא שאבה", "scene_2", "כי היא שאבה את המיקום של המשתמשים ומכרה אותו למפרסמים. ככה עובד כמעט כל חינם באינטרנט:", ["shake@ומכרה"], "A sly man in a black hat and coat pulls red map pins out of a phone into a money sack", "Map pins fly out of the phone into the sack, the man grins and rubs his hands"),
  ("יש שרתים שעולים", "scene_3", "יש שרתים שעולים הון, אז או שמוכרים אותך, או שתוקעים חומת תשלום ברגע הכי לחוץ.", ["pulse@חומת", "shake@לחוץ"], "A stressed student at night grabs his head as a tall wall with a golden padlock rises from the desk", "The wall with the padlock slams up, the student panics, the clock shakes"),
  ("כשהקמתי את חברותא", "clip", "כשהקמתי את חברותא, עקפתי את המשחק. אין לנו שרת. הכול יושב מקומית בדפדפן שלך, ואפילו כשמשתפים קוויז בוואטסאפ, השאלות מקופלות בתוך הלינק. אפס שרתים שווה אפס סיבה לגבות ממך שקל, ואין לי אפילו דרך לראות שנכשלת בחדו״א. חינם בביו.", [], "", "")]),
 "reel-03": ("reel-03-casino", "הטריק של [[הקזינו]]", "לפני שניגשים למועד ב׳, שווה לחשב מה נפילה תעשה לממוצע. בחברותא יש סימולטור „מה אם”.\n\nחינם, בקישור בביו.", "track_grades", "math_mythbuster", "paradox_question", "חשבו לפני [[מועד ב׳]]", ["#סטודנטים", "#מועדב", "#ממוצע", "#מבחנים", "#חברותא"], "clip_what_if", [
  ("", "scene_1", "בקזינו בלאס וגאס יש טריק פסיכולוגי שגורם לאנשים להפסיד בית שלם, וזה בדיוק מה שקורה לך במועד ב׳.", ["shake@בית"], "A casino with a spinning roulette wheel and chips, a shocked player watches a small house fly away", "The roulette spins, the house floats away, the player waves his arms"),
  ("קוראים לזה אשליית", "scene_2", "קוראים לזה אשליית המהמר. כשאתה מחזיק 76 ביד, המוח שלך לא מחשב את הסיכון, הוא רואה רק את ה-92 הדמיוני.", ["glow"], "A happy student holds an exam paper with a red 76 while dreaming of a golden 92 in a big thought bubble", "The thought bubble grows and sparkles, the student smiles dreamily"),
  ("הבעיה שבאוניברסיטה", "scene_3", "הבעיה שבאוניברסיטה הקזינו עוד יותר אכזרי, כי הציון האחרון מוחק את הקודם. שאלה אחת מהגיהנום וירדת ל-61. מהמרים מקצועיים לא יושבים לשולחן בלי לחשב נזק מראש.", ["pulse@מוחק", "shake@ירדת"], "A grinning professor spins a huge roulette wheel, a red 61 drops down and the student sinks in panic", "The wheel spins, the number 61 slams down, the student panics"),
  ("לפני שאתה מהמר", "clip", "לפני שאתה מהמר על הממוצע שלך, תבדוק בחמש שניות בסימולטור של חברותא כמה נפילה תעלה לך. חינם בביו.", [], "", "")]),
 "reel-04": ("reel-04-a4", "אגדת [[דף ה-A4]] במבחן", "דף נוסחאות טוב לא נכתב בפונט שלוש. בחברותא יש בונה דף נוסחאות להדפסה, בשתיים עד ארבע עמודות.\n\nחינם, בקישור בביו.", "track_study_tools", "comedy_explainer", "absurd_problem", "דף נוסחאות [[בלי וורד]]", ["#סטודנטים", "#מבחנים", "#דףנוסחאות", "#אוניברסיטה", "#חברותא"], "clip_cheat_sheet", [
  ("", "scene_1", "יש אגדת אינטרנט על מרצה שאמר לסטודנטים: תביאו למבחן כל מה שנכנס על דף A4. אז אחד מהם מביא סטודנט גאון מתואר שני, והעמיד אותו פיזית על הדף.", ["shake@והעמיד"], "A lecture hall, a surprised old professor points at a grad student who stands proudly on a giant sheet of paper", "The grad student drops onto the paper, the professor jumps in surprise"),
  ("רובנו לא כאלה", "scene_2", "רובנו לא כאלה חוצפנים, ואנחנו פשוט דוחסים 400 נוסחאות בפונט שלוש בוורד, ואז במבחן משחקים איפה אפי עם נוסחה אחת בזמן שהשעון נגמר.", ["pulse@נגמר"], "A worried student searches a paper crammed with tiny lines with a big magnifying glass, a clock is ticking", "The magnifying glass moves back and forth, the clock hand races, sweat drops fall"),
  ("הטריק של המצטיינים", "scene_3", "הטריק של המצטיינים: שלוש עמודות קבועות לפי סוג שאלה, וכל נוסחה שלא הופיעה בשלושת המבחנים האחרונים עפה לפח.", ["shake@לפח"], "A tidy sheet with three colored columns, crumpled paper balls fly into a bin, a smiling student points", "Paper balls fly into the bin, the student points and nods"),
  ("ובמקום להילחם", "clip", "ובמקום להילחם עם וורד שמתפרק מכל רווח, יש בונה דף נוסחאות מוכן להדפסה בחברותא. חינם בביו.", [], "", "")]),
 "reel-05": ("reel-05-silent", "הבאג של [[מי שבוהה בך]] בשקט", "לפעמים כל מה שצריך כדי לשבת ללמוד זה עוד מישהו על אותו טיימר. בחברותא יש חדרי לימוד עם טיימר ולוח משותף.\n\nבקישור בביו.", "track_community_privacy", "brain_science", "paradox_question", "לומדים [[ביחד]], בשקט", ["#סטודנטים", "#לימודים", "#פומודורו", "#ריכוז", "#חברותא"], "clip_study_room", [
  ("", "scene_1", "יש באג הזוי במוח האנושי שגורם לך לעבוד פי ארבע יותר מהר, רק אם מישהו יושב לידך ושותק. קוראים לזה אפקט הות׳ורן.", [], "A student types furiously at a laptop while a calm person sits beside and silently stares", "The hands type very fast, pages fly, the other person only blinks"),
  ("כשאתה לבד", "scene_2", "כשאתה לבד מול מסך, המוח שלך הוא ילד בלי השגחה: פותח מצגת, ותוך ארבע עשרה שניות בודק כמה עולה אלפקה ביד שתיים.", ["glow"], "A dreamy student stares at a giant phone showing a cute fluffy alpaca, little hearts around", "The alpaca bobs and hearts pulse, the student smiles"),
  ("ברגע שיש עוד", "scene_3", "ברגע שיש עוד בן אדם על אותו טיימר, הבושה השקטה נועלת אותך על המשימה, בלי שהוא אפילו ידבר איתך.", ["shake@נועלת"], "Two students study quietly side by side under a big tomato timer, a padlock below", "The timer hand turns, both type calmly, the padlock clicks into place"),
  ("בגלל זה בניתי", "clip", "בגלל זה בניתי בחברותא חדרי למידה שקטים בדפדפן, עם טיימר ולוח משותף. קישור אחד, זורקים לחבר, ונכנסים למצב מכונה. בביו.", [], "", "")]),
}

if __name__ == "__main__":
    for name, scenes in SCENES.items():
        out = ROOT / name
        out.mkdir(exist_ok=True)
        for n, f in enumerate(scenes, 1):
            (out / f"scene_{n}.svg").write_text(f(), encoding="utf-8")
        rid, title, caption, track, arch, hook, pay, tags, clip, chapters = REELS[name]
        ch = []
        for i, (cue, visual, text, fx, prompt, motion) in enumerate(chapters):
            c = {"visual": visual, "text": text}
            if i:
                c["cue_phrase"] = cue
            if fx:
                c["fx"] = fx
            if visual == "clip":
                c["clip_id"] = clip
            else:
                c.update(scene_prompt=prompt, motion=motion)
            ch.append(c)
        meta = {"id": rid, "title": title, "caption": caption, "alt_text": caption.split("\n")[0], "hashtags": tags, "topics": [track[6:]], "chapters": ch,
                "payoff": {"title": pay, "clip": clip, "badge": "חינם בביו"},
                "dna": {"source": "voice_story", "generation": 1, "track": track, "reel_archetype": arch, "hook_formula": hook, "visual_style": "ai_comic_3plus1",
                        "product_tie_in": "last_4s_punchline", "cta_trigger": "bio_tool", "theme_skin": "havruta_midnight", "audio_bed": "bed_clean_groove"}}
        if name == "reel-05":
            meta["claims_ok"] = ["no time promises: תוך 14 שניות"]  # Dor, 30.12: part of the story
        (out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
