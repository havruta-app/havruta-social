"""Technical gate. python generators/shared/qa.py OUT [SHEETS_DIR]    With SHEETS_DIR: contact sheets too, for looking at a new template.

Size, codecs, length, loudness, peak, frozen picture, empty frames. The limits are in config/studio.json (video, audio).
"""
import json, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw
cfg = json.loads((Path(__file__).resolve().parents[2] / "config/studio.json").read_text()); V, A = cfg["video"], cfg["audio"]
out, look = Path(sys.argv[1]), len(sys.argv) > 2; sheets = Path(sys.argv[2] if look else tempfile.mkdtemp()); sheets.mkdir(parents=True, exist_ok=True)
def run(*a): return subprocess.run(a, capture_output=True, text=True)
def reel(f):
    s = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(f)).stdout); st = {x["codec_type"]: x for x in s["streams"]}; v, a = st.get("video", {}), st.get("audio", {}); d = float(s["format"]["duration"])
    err = [n for n, ok in {"size": (v.get("width"), v.get("height")) == (1080, 1920), "h264": v.get("codec_name") == "h264", "yuv420p": v.get("pix_fmt") == "yuv420p", "fps": v.get("r_frame_rate") == f"{V['fps']}/1", "aac": a.get("codec_name") == "aac", "length": V["min_seconds"] <= d <= V["max_seconds"]}.items() if not ok]
    raw = f.read_bytes(); err += [] if 0 < raw.find(b"moov") < raw.find(b"mdat") else ["faststart"]
    log = run("ffmpeg", "-hide_banner", "-i", str(f), "-filter_complex", f"[0:a]loudnorm=print_format=summary[a];[0:v]scale=270:-1,freezedetect=n=0.0003:d={V['longest_still_seconds']}[v]", "-map", "[a]", "-map", "[v]", "-f", "null", "-").stderr
    loud, peak = (float(re.search(rf"Input {k}:\s+(\S+)", log)[1]) for k in ("Integrated", "True Peak"))
    if abs(loud - A["target_lufs"]) > 1.2: err.append(f"loudness {loud} LUFS")
    if peak > A["true_peak_db"] + .8: err.append(f"peak {peak} dB")
    a0, a1 = (re.findall(rf"freeze_{k}: (\S+)", log) for k in ("start", "end")); err += [f"static {x}-{(a1 + ['end'])[k]}s" for k, x in enumerate(a0)]  # a freeze up to the last frame has no end
    ims = []
    for k in range(6):
        p = sheets / f"{f.stem}-{k}.png"; run("ffmpeg", "-v", "error", "-y", "-ss", f"{0 if k == 0 else d * (k + .5) / 6:.2f}", "-i", str(f), "-frames:v", "1", "-vf", "scale=270:-1", str(p)); ims.append(Image.open(p).convert("RGB")); p.unlink()
        if max(hi - lo for lo, hi in ims[-1].getextrema()) < 60: err.append(f"empty frame {k + 1}")
    c = Image.open(out / f"{f.stem}.jpg"); ims.append(c.crop((0, 420, 1080, 1500)).resize((270, 270)))
    return f"{'FAIL' if err else 'ok  '} {f.stem} {d:.1f}s {len(raw) / 1e6:.1f}MB {loud} LUFS {' '.join(err)}", bool(err), (f.stem, ims)
with ThreadPoolExecutor(4) as ex: got = list(ex.map(reel, sorted(out.glob("*.mp4"))))
bad = any(b for _, b, _ in got); print("\n".join(l for l, _, _ in got)); rows = [r for _, _, r in got]
for n in range(0, len(rows), 3):
    s = Image.new("RGB", (270 * 7, 500 * len(rows[n:n + 3])), "gray")
    for y, (name, ims) in enumerate(rows[n:n + 3]):
        ImageDraw.Draw(s).text((4, y * 500 + 2), name, fill="white"); [s.paste(i, (x * 270, y * 500 + 16)) for x, i in enumerate(ims)]
    if look: s.save(sheets / f"reels-{n // 3 + 1}.jpg", quality=88)
vids = {f.stem for f in out.glob("*.mp4")}; st = [f for f in sorted(out.glob("*.jpg")) if f.stem not in vids]
for kind, sel in (("carousel", [f for f in st if re.search(r"-\d$", f.stem)]), ("story", [f for f in st if not re.search(r"-\d$", f.stem)])):
    if not sel: continue
    w, h, per = (310, 388, 6) if kind == "carousel" else (270, 480, 7); s = Image.new("RGB", (w * per, h * -(-len(sel) // per)), "gray")
    for k, f in enumerate(sel):
        i = Image.open(f); want = (1080, 1350) if kind == "carousel" else (1080, 1920)
        if i.size != want or i.format != "JPEG" or f.stat().st_size > 8e6: bad = True; print("FAIL", f.stem, i.size, i.format, f.stat().st_size)
        s.paste(i.resize((w - 6, h - 4)), (k % per * w, k // per * h))
    if look: s.save(sheets / f"{kind}.jpg", quality=88)
sys.exit(bad)
