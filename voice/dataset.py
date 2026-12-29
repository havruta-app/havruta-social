"""Keeps what a voice Reel teaches, on the home computer only. dataset.py ID WORK_DIR META.json

1. How far the raw Whisper text is from what was really said (WER), into algo/whisper_bench.json. No words are stored there.
2. Clean 4 to 8 second samples of the voice with their exact text, into training/dor_voice_dataset/ (never in git),
   in the "audiofolder" form (metadata.jsonl) that fine-tuning tools read.
"""
import datetime as dt
import json
import re
import sys
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audio import plain, words_of

ROOT = Path(__file__).resolve().parent.parent
SHORT, LONG = 4.0, 8.0


def wer(said, heard):
    """Word error rate, punctuation and niqqud aside."""
    a, b = [plain(w) for w in said if plain(w)], [plain(w) for w in heard if plain(w)]
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (x != y))
    return round(row[-1] / max(1, len(a)), 4)


def segments(words):
    """[(start, end, text)] of 4 to 8 seconds, ending at the end of a sentence where one is in reach."""
    out, cur = [], []
    def close():
        if cur and cur[-1][2] - cur[0][1] >= SHORT:
            out.append((cur[0][1], cur[-1][2], " ".join(w for w, _, _ in cur)))
        cur.clear()
    for w in words:
        if cur and w[2] - cur[0][1] > LONG:
            # go back to the last stop inside the window, if what stays is long enough
            cut = next((i for i in range(len(cur) - 1, -1, -1) if re.search(r"[.?!,:—]\"?$", cur[i][0]) and cur[i][2] - cur[0][1] >= SHORT), None)
            rest = cur[cut + 1:] if cut is not None else []
            del cur[len(cur) - len(rest):]
            close()
            cur.extend(rest)
        cur.append(w)
        if re.search(r"[.?!]\"?$", w[0]) and w[2] - cur[0][1] >= SHORT:
            close()
    close()
    return out


def write(folder, reel, voice, parts):
    """The samples of one reel, replacing its older ones. Returns how many."""
    folder.mkdir(parents=True, exist_ok=True)
    manifest = folder / "metadata.jsonl"
    rows = [json.loads(x) for x in manifest.read_text(encoding="utf-8").splitlines() if x] if manifest.is_file() else []
    rows = [r for r in rows if r["reel"] != reel]
    for old in folder.glob(f"{reel}_[0-9][0-9].wav"):
        old.unlink()
    with wave.open(str(voice)) as src:
        rate = src.getframerate()
        for n, (a, b, text) in enumerate(parts, 1):
            name = f"{reel}_{n:02d}.wav"
            start = max(0, int((a - 0.08) * rate))
            src.setpos(start)
            with wave.open(str(folder / name), "wb") as dst:
                dst.setparams(src.getparams())
                dst.writeframes(src.readframes(int((b + 0.12) * rate) - start))
            rows.append({"file_name": name, "text": text, "reel": reel, "seconds": round(b - a, 2)})
    manifest.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
    return len(parts)


def keep(reel, work, meta, root=ROOT):
    t = json.loads((work / "timeline.json").read_text(encoding="utf-8"))
    said = [w for c in meta["chapters"] for w in words_of(c.get("text"))]
    if not (t.get("heard") and t.get("script") and all(c.get("text") for c in meta["chapters"])):
        return "no voice samples: they need Whisper and the exact text in every chapter"
    words = [w for s in t["subtitles"] for w in s["words"]]
    score = wer(said, t["raw"].split())
    log = root / "algo/whisper_bench.json"
    bench = json.loads(log.read_text(encoding="utf-8")) if log.is_file() else {"items": []}
    bench["items"] = [i for i in bench["items"] if i["id"] != reel] + [dict(id=reel, date=dt.date.today().isoformat(), words=len(said), wer=score, device=t.get("device"))]
    log.write_text(json.dumps(bench, indent=1) + "\n", encoding="utf-8")
    n = write(root / "training/dor_voice_dataset", reel, work / "voice.wav", segments(words))
    return f"Whisper WER {score:.1%} on {t.get('device')}, {n} voice samples kept in training/"


if __name__ == "__main__":
    reel, work, meta = sys.argv[1], Path(sys.argv[2]), json.loads(Path(sys.argv[3]).read_text(encoding="utf-8-sig"))
    print(keep(reel, work, meta))
