"""Dor's voice note: clean it, cut the dead air, hear it, and find where each chapter starts. No model is paid for.

python voice/audio.py FOLDER OUT_DIR     FOLDER has voice.* and meta.json. Writes OUT_DIR/voice.wav and timeline.json.
Hearing = faster-whisper with a free Hebrew model (config/voice.json). Without it (not installed, no model) the times are
estimated from the length of the texts, and timeline.json says so.
"""
import difflib
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = json.loads((Path(os.environ.get("HAVRUTA_CONFIG") or ROOT) / "config/voice.json").read_text(encoding="utf-8"))
FINAL = str.maketrans("ךםןףץ", "כמנפצ")


def plain(s):
    """One spelling of a word, so that what was written and what was heard can be compared."""
    s = re.sub(r"[\u0591-\u05C7]", "", str(s)).translate(FINAL).lower()
    return re.sub(r"[^0-9a-zא-ת]", "", s)


def words_of(text):
    return [w for w in re.sub(r"\[\[|\]\]", "", str(text or "")).split() if plain(w)]


def ffmpeg(*a):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-y", *a], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"ffmpeg: {r.stderr.strip()[-400:]}")
    return r.stderr


def seconds(f):
    with wave.open(str(f)) as w:
        return w.getnframes() / w.getframerate()


def clean(src, out, tempo=1.0):
    """Light noise removal, even loudness, and every pause longer than 0.18s cut to 0.12s."""
    stop, keep, db = CFG["cut_pauses_longer_than"], CFG["leave_pause"], CFG["silence_db"]
    tmp = str(out) + ".raw.wav"
    ffmpeg("-i", str(src), "-vn", "-ac", "1", "-ar", "48000", "-af", "highpass=f=80,afftdn=nr=10:nf=-30,acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=2,loudnorm=I=-16:TP=-2:LRA=11", "-ar", "48000", tmp)
    ffmpeg("-i", tmp, "-af", f"silenceremove=start_periods=1:start_threshold={db}dB:start_silence=0.05:stop_periods=-1:stop_duration={stop}:stop_threshold={db}dB:stop_silence={keep}" + (f",atempo={tempo}" if tempo != 1 else ""),
           "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(out))
    os.remove(tmp)


def gpu():
    """True when CTranslate2 (under faster-whisper) sees an NVIDIA card."""
    if os.environ.get("HAVRUTA_CPU"):
        return False
    try:
        if sys.platform == "win32":  # cuBLAS and cuDNN from pip sit in folders Windows does not search
            import sysconfig
            for d in Path(sysconfig.get_paths()["purelib"]).glob("nvidia/*/bin"):
                os.add_dll_directory(str(d))
                os.environ["PATH"] = f"{d}{os.pathsep}{os.environ['PATH']}"
        import ctranslate2
        return ctranslate2.get_cuda_device_count() > 0
    except Exception:
        return False


def hear(wav, info=None):
    """[(word, start, end)] as heard, or None when there is nothing to hear with."""
    if os.environ.get("HAVRUTA_NO_WHISPER"):
        return None
    try:
        os.environ.setdefault("HF_HUB_DISABLE_XET", "1")  # plain HTTPS; the other way of downloading stalls behind some proxies
        from faster_whisper import WhisperModel
        import numpy as np
        # ffmpeg does the decoding: the library's own decoder breaks with newer versions of PyAV.
        pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
        # The prompt is only the channel's own words, never the script: what is measured stays honest.
        for device, kind in ([("cuda", "float16")] if gpu() else []) + [("cpu", "int8")]:
            try:
                m = WhisperModel(CFG["whisper_model"], device=device, compute_type=kind, cpu_threads=os.cpu_count() or 4)
                segs, _ = m.transcribe(np.frombuffer(pcm, np.float32), language="he", word_timestamps=True, beam_size=5, condition_on_previous_text=False, initial_prompt=CFG["initial_prompt"])
                words = [(w.word.strip(), round(w.start, 2), round(w.end, 2)) for s in segs for w in (s.words or []) if plain(w.word)]
                if info is not None:
                    info.update(device=device, raw=" ".join(w for w, _, _ in words))
                return words or None
            except Exception as e:  # missing CUDA libraries show up only here
                if device == "cpu":
                    raise
                print(f"::warning::the graphics card did not run Whisper ({str(e)[:160]}), using the processor")
    except Exception as e:  # no package, no model, no memory: the estimate takes over
        print(f"::warning::Whisper did not run, times are estimated: {type(e).__name__}: {str(e)[:200]}")
        return None


def spread(words, a, b):
    """Times by length of the words."""
    total = sum(len(plain(w)) + 1 for w in words) or 1
    t, out = a, []
    for w in words:
        d = (b - a) * (len(plain(w)) + 1) / total
        out.append((w, round(t, 2), round(t + d, 2)))
        t += d
    return out


def timed_script(script, heard, dur):
    """The written words with the heard times. Words that were heard differently get the time between their neighbours."""
    if not heard:
        return spread(script, 0, dur)
    m = difflib.SequenceMatcher(None, [plain(w) for w in script], [plain(w) for w, _, _ in heard], autojunk=False)
    at = {}
    for a, b, n in m.get_matching_blocks():
        for k in range(n):
            at[a + k] = heard[b + k][1:]
    out, i = [], 0
    while i < len(script):
        if i in at:
            out.append((script[i], *at[i]))
            i += 1
            continue
        j = i
        while j < len(script) and j not in at:
            j += 1
        a = out[-1][2] if out else 0
        b = at[j][0] if j < len(script) else dur
        out += spread(script[i:j], a, max(a + 0.05 * (j - i), b))
        i = j
    return out


def find(cue, words, after):
    """(index, how sure) of the best place for a cue of 2 to 4 words, at or after word `after`."""
    want = "".join(plain(w) for w in words_of(cue))
    n = len(words_of(cue))
    best = (None, 0.0)
    for i in range(after, len(words)):
        for k in (n, n + 1, n - 1):
            if k < 1:
                continue
            got = "".join(plain(w) for w, _, _ in words[i:i + k])
            r = difflib.SequenceMatcher(None, want, got, autojunk=False).ratio()
            if r > best[1] + 1e-9:
                best = (i, r)
    return best


def chapters(chs, words, dur):
    """Start and end of every chapter. A cue that is not found (or no hearing at all) gets an estimate by the text lengths."""
    size = [max(1, len(words_of(c.get("text"))) or 0) for c in chs]
    if not any(c.get("text") for c in chs):
        size = [1] * len(chs)
    starts, sure, after = [0.0], [1.0], 1
    for i in range(1, len(chs)):
        j, r = find(chs[i]["cue_phrase"], words, after) if words else (None, 0.0)
        if j is not None and r >= 0.6 and words[j][1] > starts[-1] + 0.8:
            starts.append(round(max(0, words[j][1] - 0.06), 2))
            sure.append(round(r, 2))
            after = j + 1
        else:
            guess = dur * sum(size[:i]) / sum(size)
            guess = min(max(guess, starts[-1] + 1.0), dur - (len(chs) - i) * 1.0)
            if words:  # snap to the nearest word start
                near = min((w[1] for w in words if w[1] > starts[-1] + 0.8), key=lambda t: abs(t - guess), default=guess)
                guess = near if abs(near - guess) < 2.5 else guess
            starts.append(round(guess, 2))
            sure.append(0.0)
    ends = starts[1:] + [round(dur, 2)]
    return [{"start": a, "end": b, "sure": s} for a, b, s in zip(starts, ends, sure)]


def chunks(words, cuts):
    """Subtitles of 3 to 4 words that never cross a chapter, a long pause or the end of a sentence."""
    out, cur = [], []
    def close():
        if cur:
            out.append({"start": cur[0][1], "end": cur[-1][2], "words": [list(w) for w in cur]})
            cur.clear()
    for i, w in enumerate(words):
        if cur and (any(cur[0][1] < c <= w[1] + 0.02 for c in cuts) or w[1] - cur[-1][2] > 0.45 or sum(len(x[0]) + 1 for x in cur) + len(w[0]) > 22):
            close()
        cur.append(w)
        if len(cur) >= 4 or len(cur) >= 3 and re.search(r"[.?!,:]$", w[0]):
            close()
    close()
    for a, b in zip(out, out[1:]):  # no flicker between two lines, and no overlap
        a["end"] = b["start"] if b["start"] - a["end"] < 0.3 else a["end"]
    return out


def spelled(words):
    """What was heard, written the way we write: מודל, and "ב-2009" as one word."""
    out = []
    for w, a, b in words or []:
        w = re.sub(r"מוו?ד[לן](?![א-ת])", "מודל", w)
        if out and re.match(r"^-\d", w):
            out[-1] = (out[-1][0] + w, out[-1][1], b)
        else:
            out.append((w, a, b))
    return out if words is not None else None


def timeline(meta, heard, dur):
    heard = spelled(heard)
    script = [w for c in meta["chapters"] for w in words_of(c.get("text"))]
    every = all(c.get("text") for c in meta["chapters"])
    words = timed_script(script, heard, dur) if every else [tuple(w) for w in (heard or [])]
    ch = chapters(meta["chapters"], words, dur)
    if not heard:  # found among estimated words is still an estimate
        for c in ch[1:]:
            c["sure"] = 0.0
    if every and not heard:  # each text into its own chapter
        words = [w for c, t in zip(meta["chapters"], ch) for w in spread(words_of(c["text"]), t["start"], t["end"])]
    return {"seconds": round(dur, 2), "heard": bool(heard), "script": every, "chapters": ch, "subtitles": chunks(words, [c["start"] for c in ch[1:]]),
            "transcript": " ".join(w for w, _, _ in (heard or []))}


def voice_file(folder):
    found = sorted(p for p in Path(folder).iterdir() if p.stem.lower() == "voice" and p.suffix.lower() in (".m4a", ".mp3", ".wav", ".ogg", ".aac", ".opus", ".mp4"))
    if not found:
        raise SystemExit("no voice.m4a / mp3 / wav / ogg in the folder")
    return found[0]


if __name__ == "__main__":
    folder, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    meta = json.loads((folder / "meta.json").read_text(encoding="utf-8-sig"))
    clean(voice_file(folder), out / "voice.wav", float(meta.get("tempo", 1)))
    dur = seconds(out / "voice.wav")
    if not CFG["min_seconds"] <= dur <= CFG["max_seconds"]:
        raise SystemExit(f"the voice is {dur:.0f} seconds after cutting the pauses; allowed {CFG['min_seconds']} to {CFG['max_seconds']}")
    info = {}
    t = timeline(meta, hear(out / "voice.wav", info), dur)
    t.update(info)
    (out / "timeline.json").write_text(json.dumps(t, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"voice {dur:.1f}s, {'heard' if t['heard'] else 'ESTIMATED'}, chapters " + " ".join(f"{c['start']}({c['sure']})" for c in t["chapters"]))
