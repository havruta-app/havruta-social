"""Mixes ready sounds (assets/audio, made by tools/make_audio.py) and brings them to one loudness. sound.py SPEC.json OUT.wav"""
import json, re, subprocess, sys, wave
from pathlib import Path
import numpy as np
SR, A = 48000, Path(__file__).resolve().parents[2] / "assets/audio"
def load(name):
    with wave.open(str(A / f"{name}.wav")) as w: return np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32768
def save(x, f):
    with wave.open(f, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat((np.clip(x, -1, 1) * 32767).astype("<i2")[:, None], 2, 1).tobytes())
def loudness(f):
    t = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr; return float(re.search(r'"input_i"\s*:\s*"(\S+?)"', t)[1]), float(re.search(r'"input_tp"\s*:\s*"(\S+?)"', t)[1])
def limit(x, peak):
    """Turns down the 6 ms around every peak above the ceiling: no crackle, no pumping."""
    k = int(.003 * SR); over = np.maximum(np.abs(x) / peak, 1); w = np.lib.stride_tricks.sliding_window_view(np.pad(over, k, mode="edge"), 2 * k + 1)[:, ::8].max(1); g = 1 / np.maximum(w, over); s = np.ones(k) / k
    return np.clip(x * np.minimum(np.convolve(np.pad(g, k, mode="edge"), s, "same")[k:-k], g + .02), -peak, peak)
if __name__ == "__main__":
    s = json.load(open(sys.argv[1])); m = s["mix"]; n = int(s["dur"] * SR); fx, duck = np.zeros(n + 4 * SR), np.ones(n + 4 * SR); db = lambda v: 10 ** (v / 20)
    for at, name in s["sfx"]:
        x = load(name); i = int(at * SR); fx[i:i + len(x)] += x[: len(fx) - i]; k = min(len(x), int(.3 * SR)); duck[i:i + k] = np.minimum(duck[i:i + k], 1 - .55 * np.linspace(1, 0, k))
    bed = np.zeros(n + 4 * SR)
    if s.get("bed"): b = load(s["bed"]); bed = np.resize(b, n + 4 * SR) * duck
    x = (fx * db(m["sfx_db"]) + bed * db(m["bed_db"]))[:n]; f = int(.03 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)  # short edges: the film runs in a circle
    for _ in range(3): save(x / max(1, np.abs(x).max()), sys.argv[2]); i, tp = loudness(sys.argv[2]); x = limit(x / max(1, np.abs(x).max()) * db(m["target_lufs"] - i), db(m["true_peak_db"] - .3))
    save(x, sys.argv[2])
