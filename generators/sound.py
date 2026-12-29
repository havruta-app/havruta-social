"""Sound effects made from scratch (no samples, no licences). sound.py SPEC.json OUT.wav"""
import json, sys, wave
import numpy as np
SR = 48000; R = np.random.default_rng(7)
def t(d): return np.arange(int(d * SR)) / SR
def env(x, a=.004, d=.1): n = np.arange(len(x)) / SR; return x * np.minimum(1, n / a) * np.exp(-n / d)
def sweep(f0, f1, d): x = t(d); return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (x / d)) / SR)
def noise(d, lo, hi):
    n = int(d * SR); f = np.fft.rfft(R.standard_normal(n)); q = np.fft.rfftfreq(n, 1 / SR); f[(q < lo) | (q > hi)] = 0
    x = np.fft.irfft(f, n); return x / np.abs(x).max()
def tone(f, d, k=(1, .3, .1)): x = t(d); return sum(a * np.sin(2 * np.pi * f * (i + 1) * x) for i, a in enumerate(k))
def join(*p):
    n = max(int(s * SR) + len(x) for s, x in p); o = np.zeros(n)
    for s, x in p: o[int(s * SR):int(s * SR) + len(x)] += x
    return o
FX = {
 "pop": lambda: .5 * env(sweep(420, 980, .09), .002, .035),
 "send": lambda: .4 * env(sweep(900, 520, .08), .002, .03),
 "ping": lambda: .38 * join((0, env(tone(1318, .5), .003, .13)), (.11, env(tone(1760, .7), .003, .18))),
 "buzz": lambda: .3 * join(*[(s, np.sign(tone(160, .16, (1,))) * .5 * np.hanning(int(.16 * SR))) for s in (0, .22)]),
 "wrong": lambda: .3 * join((0, env(np.sign(tone(196, .2, (1,))), .004, .12)), (.18, env(np.sign(tone(139, .35, (1,))), .004, .16))),
 "whoosh": lambda: .5 * noise(.42, 300, 5200) * np.hanning(int(.42 * SR)) ** 1.5,
 "tick": lambda: .22 * env(noise(.03, 2500, 9000), .001, .008),
 "hit": lambda: .85 * join((0, env(sweep(150, 46, .4), .002, .12)), (0, .35 * env(noise(.08, 800, 6000), .001, .02))),
 "heart": lambda: .7 * join((0, env(sweep(85, 45, .2), .004, .06)), (.2, .7 * env(sweep(75, 40, .2), .004, .06))),
 "chime": lambda: .3 * join(*[(i * .08, env(tone(f, 1.0), .003, .3)) for i, f in enumerate((784, 988, 1175, 1568))]),
 "key": lambda: .16 * env(noise(.025, 1200, 5000), .001, .006),
}
spec = json.load(open(sys.argv[1])); n = int(spec["dur"] * SR); mix = np.zeros(n + 3 * SR)
for at, name in spec["sfx"]:
    x = FX[name](); i = int(at * SR); mix[i:i + len(x)] += x[: len(mix) - i]
if spec.get("bed"):  # a quiet beat under everything: kick, hat and a low note
    bpm, root = spec["bed"]; step = 60 / bpm / 2
    for k in range(int(spec["dur"] / step)):
        i = int(k * step * SR); parts = [(.05, FX["tick"]() * 1.2)] + ([(.17, env(sweep(120, 45, .25), .002, .08))] if k % 4 == 0 else []) + ([(.10, env(tone(root * [1, 1, 1.189, .891][k // 8 % 4], .45), .01, .2))] if k % 4 == 2 or k % 8 == 5 else [])
        for g, x in parts: mix[i:i + len(x)] += g * x
mix = np.tanh(mix[:n] * 1.25) * .85; f = int(.12 * SR); mix[-f:] *= np.linspace(1, 0, f)
s = (mix / max(np.abs(mix).max(), 1e-6) * .8 * 32767).astype("<i2")
with wave.open(sys.argv[2], "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(s[:, None], 2, 1).tobytes())
