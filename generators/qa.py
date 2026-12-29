"""Technical gate. python generators/qa.py OUT [SHEETS_DIR]    With SHEETS_DIR: contact sheets too, for looking at a new template."""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw
import tempfile
out, look = Path(sys.argv[1]), len(sys.argv) > 2; sheets = Path(sys.argv[2] if look else tempfile.mkdtemp()); sheets.mkdir(parents=True, exist_ok=True); bad = 0
def run(*a): return subprocess.run(a, capture_output=True, text=True)
rows = []
for f in sorted(out.glob("*.mp4")):
    s = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(f)).stdout); st = {x["codec_type"]: x for x in s["streams"]}; v, a = st.get("video", {}), st.get("audio", {}); d = float(s["format"]["duration"])
    err = [n for n, ok in {"size": (v.get("width"), v.get("height")) == (1080, 1920), "h264": v.get("codec_name") == "h264", "yuv420p": v.get("pix_fmt") == "yuv420p", "aac": a.get("codec_name") == "aac", "length": 5 <= d <= 22}.items() if not ok]
    raw = f.read_bytes(); err += [] if 0 < raw.find(b"moov") < raw.find(b"mdat") else ["faststart"]
    vol = run("ffmpeg", "-i", str(f), "-af", "volumedetect", "-f", "null", "-").stderr; mean = float(re.search(r"mean_volume: (\S+)", vol)[1]); err += ["silent"] if mean < -45 else []
    fz = run("ffmpeg", "-i", str(f), "-vf", "scale=270:-1,freezedetect=n=0.0003:d=1.6", "-an", "-f", "null", "-").stderr
    a0, a1 = (re.findall(rf"freeze_{k}: (\S+)", fz) for k in ("start", "end")); err += [f"static {x}-{(a1 + ['end'])[k]}s" for k, x in enumerate(a0)]  # a freeze up to the last frame has no end
    ims = []
    for k in range(6):
        p = sheets / "x.png"; run("ffmpeg", "-v", "error", "-y", "-ss", f"{d * (k + .5) / 6:.2f}", "-i", str(f), "-frames:v", "1", "-vf", "scale=270:-1", str(p)); ims.append(Image.open(p).convert("RGB"))
        if max(hi - lo for lo, hi in ims[-1].getextrema()) < 60: err.append(f"empty frame {k + 1}")
    print("ok  " if not err else "FAIL", f.stem, f"{d:.1f}s {len(raw) / 1e6:.1f}MB {mean}dB", *err); bad |= bool(err)
    c = Image.open(out / f"{f.stem}.jpg"); ims.append(c.crop((0, 420, 1080, 1500)).resize((270, 270))); rows.append((f.stem, ims))
for n in range(0, len(rows), 3):
    s = Image.new("RGB", (270 * 7, 500 * len(rows[n:n + 3])), "gray")
    for y, (name, ims) in enumerate(rows[n:n + 3]):
        ImageDraw.Draw(s).text((4, y * 500 + 2), name, fill="white"); [s.paste(i, (x * 270, y * 500 + 16)) for x, i in enumerate(ims)]
    s.save(sheets / f"reels-{n // 3 + 1}.jpg", quality=88)
vids = {f.stem for f in out.glob("*.mp4")}; st = [f for f in sorted(out.glob("*.jpg")) if f.stem not in vids]
for kind, sel in (("carousel", [f for f in st if re.search(r"-\d$", f.stem)]), ("story", [f for f in st if not re.search(r"-\d$", f.stem)])):
    if not sel: continue
    w = 310 if kind == "carousel" else 270; h = 388 if kind == "carousel" else 480; per = 6 if kind == "carousel" else 7; s = Image.new("RGB", (w * per, h * -(-len(sel) // per)), "gray")
    for k, f in enumerate(sel):
        i = Image.open(f); want = (1080, 1350) if kind == "carousel" else (1080, 1920)
        if i.size != want or i.format != "JPEG": bad = 1; print("FAIL", f.stem, i.size, i.format)
        s.paste(i.resize((w - 6, h - 4)), (k % per * w, k // per * h))
    s.save(sheets / f"{kind}.jpg", quality=88)
sys.exit(bad)
