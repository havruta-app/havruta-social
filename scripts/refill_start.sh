#!/usr/bin/env bash
# First command of a refill: updates, checks health, scores, writes algo/next_batch_brief.txt and prints it.
set -euo pipefail; cd "$(dirname "$0")/.."
git pull -q --rebase origin main
[ -d node_modules/hyperframes ] || npm ci --ignore-scripts --no-audit --no-fund --silent
python3 -c "import numpy, PIL" 2>/dev/null || pip install -q numpy pillow
command -v ffmpeg >/dev/null || { apt-get update -qq; apt-get install -y -qq ffmpeg >/dev/null; }
R=repos/havruta-app/havruta-social
python3 - <<'P'
import json; q = json.load(open("queue.json")); late = [i["id"] for i in q["items"] if i["status"] == "skipped_late"]
print("HEALTH queue:", q["status"], "| skipped late:", ", ".join(late[-5:]) or "none")
P
echo "HEALTH open issues: $(gh api "$R/issues?state=open&per_page=5" --jq '[.[]|.title]|join("; ")' || echo unknown)"
for w in publish insights; do echo "HEALTH $w: $(gh api "$R/actions/workflows/$w.yml/runs?per_page=1&event=schedule" --jq 'if .total_count==0 then "never ran on schedule" else .workflow_runs[0]|"\(.created_at) \(.conclusion)" end' || echo unknown)"; done
node scripts/build_schema.mjs >/dev/null
python3 algo/analyze.py --cycle
cat algo/next_batch_brief.txt
