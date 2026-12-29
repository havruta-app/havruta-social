"""Puts media on the gh-pages branch as ONE commit that replaces the previous one, so old video never piles up in history.

Usage: python tools/publish_media.py NEW_DIR     (files are added as media/<name>)
Keeps what the queue still needs and deletes the rest (config/studio.json, storage). Touches gh-pages only.
"""
import datetime as dt
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def git(*a, cwd=ROOT, ok=False):
    r = subprocess.run(["git", *a], cwd=cwd, capture_output=True, text=True)
    if r.returncode and not ok:
        sys.exit(f"git {a[0]}: {r.stderr.strip()[-300:]}")
    return r.stdout.strip()


remote = git("remote", "get-url", "origin")
work = Path(tempfile.mkdtemp())
if git("ls-remote", "--heads", "origin", "gh-pages"):
    git("clone", "-q", "--depth", "1", "-b", "gh-pages", remote, str(work))
    base = git("rev-parse", "HEAD", cwd=work)
else:
    git("init", "-q", str(work)); git("remote", "add", "origin", remote, cwd=work)
    base = ""
(work / "media").mkdir(exist_ok=True)
queue, ledger = (json.loads((ROOT / f).read_text())["items"] for f in ("queue.json", "published.json"))
STORE = json.loads((ROOT / "config/studio.json").read_text())["storage"]
waiting = json.loads((ROOT / "voice_ready.json").read_text())["items"] if (ROOT / "voice_ready.json").is_file() else []  # Voice Stories without a slot yet
drafts = json.loads((ROOT / "drafts.json").read_text())["items"] if (ROOT / "drafts.json").is_file() else []  # previews on the page: never published
gone = {p["id"] for p in ledger if dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(p["published_at"]) > dt.timedelta(days=STORE["delete_media_after_days"])}
# Only what the queue still needs stays. Instagram keeps its own copy of what was published.
need = {f for i in queue + waiting + drafts if i["id"] not in gone and i.get("status") != "skipped_late" for f in i["media"] + ([i["cover"]] if i.get("cover") else [])}
for f in (work / "media").iterdir():
    if f"media/{f.name}" not in need: f.unlink()
for f in Path(sys.argv[1]).iterdir():
    if f.suffix in (".mp4", ".jpg"):
        shutil.copy(f, work / "media" / f.name)
shutil.copy(ROOT / "index.html", work); (work / ".nojekyll").touch()
size = sum(f.stat().st_size for f in (work / "media").iterdir()) / 1e6
if size > STORE["max_pages_mb"]:
    sys.exit(f"{size:.0f} MB is too close to the 1 GB limit of GitHub Pages")
git("checkout", "-q", "--orphan", "fresh", cwd=work); git("add", "-A", cwd=work)
git("-c", "user.name=Claude", "-c", "user.email=noreply@anthropic.com", "commit", "-qm", "Media and preview page", cwd=work)
git("push", "-q", f"--force-with-lease=gh-pages:{base}", "origin", "fresh:gh-pages", cwd=work)
print(f"gh-pages: {len(list((work / 'media').iterdir()))} files, {size:.0f} MB")
