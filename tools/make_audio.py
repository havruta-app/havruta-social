"""Makes every sound of the channel from scratch: no samples, no licences. python tools/make_audio.py   -> assets/audio/*.wav (48 kHz, mono)"""
import wave
from pathlib import Path
import numpy as np
SR, OUT = 48000, Path(__file__).resolve().parent.parent / "assets/audio"; R = np.random.default_rng(7); OUT.mkdir(parents=True, exist_ok=True)
t = lambda d: np.arange(int(d * SR)) / SR
def env(x, a=.004, d=.1): n = np.arange(len(x)) / SR; return x * np.minimum(1, n / a) * np.exp(-n / d)
def sweep(f0, f1, d): x = t(d); return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (x / d)) / SR)
def noise(d, lo, hi):
    n = int(d * SR); f = np.fft.rfft(R.standard_normal(n)); q = np.fft.rfftfreq(n, 1 / SR); f *= 1 / (1 + (lo / np.maximum(q, 1)) ** 4) / (1 + (q / hi) ** 4); x = np.fft.irfft(f, n); return x / np.abs(x).max()
def tone(f, d, k=(1, .3, .1)): x = t(d); return sum(a * np.sin(2 * np.pi * f * (i + 1) * x) for i, a in enumerate(k))
def join(*p):
    n = max(int(s * SR) + len(x) for s, x in p); o = np.zeros(n)
    for s, x in p: o[int(s * SR):int(s * SR) + len(x)] += x
    return o
def room(x, size=.35, wet=.22):
    h = noise(size * 3, 300, 7000) * np.exp(-t(size * 3) / size * 3); n = len(x) + len(h); y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n); return np.pad(x, (0, n - len(x))) + y / max(np.abs(y).max(), 1e-9) * np.abs(x).max() * wet
def mallet(f, d=.5): return env(tone(f, d, (1, 0, .12, .22)), .002, d * .28)
def pluck(f, d=.8): return env(tone(f, d, (1, .5, .25, .12, .06)) , .003, d * .3)
kick = lambda: env(sweep(135, 46, .28), .002, .09)
FX = {"wa_pop": (.6, lambda: join((0, env(sweep(430, 1050, .085), .002, .032)), (0, .25 * env(noise(.03, 1500, 6000), .001, .006)))), "send": (.5, lambda: env(sweep(980, 560, .08), .002, .03)),
 "ios_ping": (.55, lambda: room(join((0, mallet(1318, .6)), (.1, mallet(1760, .8)), (.1, .4 * mallet(2637, .5))))), "whoosh": (.6, lambda: noise(.5, 260, 4200) * np.hanning(int(.5 * SR)) ** 2 * (1 + .4 * sweep(3, 9, .5))),
 "click": (.35, lambda: join((0, env(noise(.03, 1800, 9000), .001, .005)), (0, .5 * env(sweep(900, 500, .03), .001, .008)))), "buzzer_soft": (.42, lambda: join(*[(s, env(tone(f, .3, (1, .5, .33, .2)), .01, .13)) for s, f in ((0, 208), (.17, 156))])),
 "chime": (.5, lambda: room(join(*[(i * .07, mallet(f, 1.1)) for i, f in enumerate((784, 988, 1175, 1568))]), .5, .3)), "hit": (.85, lambda: room(join((0, env(sweep(150, 44, .45), .002, .13)), (0, .3 * env(noise(.09, 700, 6000), .001, .02))), .3, .18)),
 "heart": (.7, lambda: join((0, env(sweep(88, 45, .2), .004, .06)), (.21, .7 * env(sweep(78, 40, .2), .004, .06)))), "tick": (.3, lambda: env(noise(.03, 2500, 9000), .001, .007)), "riser": (.4, lambda: noise(.9, 500, 7000) * np.linspace(0, 1, int(.9 * SR)) ** 2.5), "key": (.22, lambda: env(noise(.03, 1100, 5000), .001, .006))}
def bed(bpm, bars, parts):
    """A loop that ends where it starts: what rings after the last bar is folded onto the first."""
    b = 60 / bpm; n = int(bars * 4 * b * SR); o = np.zeros(n)
    for beat, x, g in parts: i = int(beat * b * SR); idx = (i + np.arange(len(x))) % n; np.add.at(o, idx, g * x)
    return o
N = lambda k: 440 * 2 ** ((k - 69) / 12)
def chill():  # soft plucks over four calm chords
    p = []
    for bar, c in enumerate(((57, 60, 64, 67), (53, 57, 60, 64), (48, 55, 60, 64), (55, 59, 62, 66))):
        p += [(bar * 4, env(tone(N(c[0] - 12), 2.2, (1, .25)), .02, .8), .5)]
        for k, i in enumerate((0, 2, 1, 3, 2, 1, 3, 2)): p.append((bar * 4 + k / 2, room(pluck(N(c[i] + 12)), .3, .3), .24 if k % 4 else .32))
        p += [(bar * 4 + k, kick(), .5) for k in (0, 2.5)] + [(bar * 4 + k / 2 + .02, env(noise(.05, 5000, 12000), .002, .012), .1) for k in range(8)] + [(bar * 4 + k, env(noise(.16, 900, 5000), .002, .045), .13) for k in (1, 3)]
    return bed(88, 4, p)
def urgent():  # a clock, a low pulse and one worried note
    p = []
    for bar, r in enumerate((45, 45, 48, 44)):
        p += [(bar * 4 + k / 2, env(noise(.03, 2600, 9000), .001, .008), .3 if k % 2 == 0 else .16) for k in range(8)] + [(bar * 4 + k / 2, env(tone(N(r - 12), .22, (1, .6, .3)), .004, .09), .4) for k in range(8)] + [(bar * 4 + k, kick(), .6) for k in range(4)]
        p += [(bar * 4 + 1.5, room(mallet(N(r + 31), .7), .4, .4), .2), (bar * 4 + 3.5, room(mallet(N(r + 27), .7), .4, .4), .16)]
    return bed(124, 4, p)
def groove():  # kick, clap, a round bass and a marimba line
    p, line = [], ((0, 72), (.75, 76), (1.5, 79), (2.5, 76), (3, 74))
    for bar, r in enumerate((48, 45, 53, 55)):
        p += [(bar * 4 + k, kick(), .75) for k in (0, 1.75, 2)] + [(bar * 4 + k, room(env(noise(.12, 1100, 6500), .001, .035), .15, .2), .3) for k in (1, 3)] + [(bar * 4 + k / 2 + .5 * (k % 2) * .08, env(noise(.04, 6000, 13000), .001, .012), .13) for k in range(8)]
        p += [(bar * 4 + k, env(tone(N(r - 12 + s), .34, (1, .4, .15)), .005, .15), .55) for k, s in ((0, 0), (.75, 0), (1.5, 7), (2.5, 12), (3.25, 7))] + [(bar * 4 + k, room(mallet(N(f + (0, -3, 5, 7)[bar]), .5), .25, .25), .22) for k, f in line]
    return bed(108, 4, p)
def save(name, x, peak):
    x = x / np.abs(x).max() * peak
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    print(name, f"{len(x) / SR:.2f}s")
for k, (g, f) in FX.items(): save(k, f(), g)
for k, f in (("bed_chill_pulse", chill), ("bed_urgent_tick", urgent), ("bed_clean_groove", groove)): save(k, np.tanh((x := f()) / np.abs(x).max() * 1.4), .8)
