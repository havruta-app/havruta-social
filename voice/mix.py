"""Dor's voice on top, our own quiet bed and small sounds under it, one loudness. mix.py SPEC.json OUT.wav"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "generators/shared"))
import sound as S

s = json.load(open(sys.argv[1]))
n, m = int(s["dur"] * S.SR), s["mix"]
db = lambda v: 10 ** (v / 20)
voice = np.zeros(n)
x = S.load(s["voice"][:-4])  # the loader adds .wav
voice[: min(n, len(x))] = x[:n]
voice /= max(1e-6, np.abs(voice).max()) / 0.9
under = np.zeros(n + 4 * S.SR)
if s.get("bed"):
    under += np.resize(S.load(s["bed"]), len(under)) * db(m["bed_db"])
for at, name in s["sfx"]:
    y, i = S.load(name), int(at * S.SR)
    under[i: i + len(y)] += y[: len(under) - i] * db(m["sfx_db"])
out = voice + under[:n]
f = int(0.03 * S.SR)
out[-f:] *= np.linspace(1, 0, f)
for _ in range(3):
    S.save(out / max(1, np.abs(out).max()), sys.argv[2])
    i, _tp = S.loudness(sys.argv[2])
    out = S.limit(out / max(1, np.abs(out).max()) * db(m["target_lufs"] - i), db(m["true_peak_db"] - 0.3))
S.save(out, sys.argv[2])
