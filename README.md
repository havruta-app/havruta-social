# havruta-social

Publishes finished posts to Instagram (@havrutaapp) at fixed times. Everything here is public.

- `queue.json` what goes out and when · `published.json` what went out · media is on the `gh-pages` branch (one commit, replaced each time)
- Preview of the queue: https://havruta-app.github.io/havruta-social/
- `.github/workflows/publish.yml` runs every 30 minutes, at most one item per run. It only publishes when the repository variable `PUBLISH_ENABLED` is `true`; otherwise it is a dry run.
- `.github/workflows/insights.yml` collects numbers into `metrics.json`; `bot/score.py` turns them into the scores in `learnings.md`. How a new batch is chosen: `WEEKLY.md`.
- Any failure sets the queue to `paused` and opens an issue. More than 12 hours late: skipped and reported.
- Before adding content: `python bot/check_queue.py && python tests/test_publish.py`

## Content rules
Only claims that are true on the live site. Demo data only, no QR codes, no Google Calendar, no universities where the connection was not tested, no time promises, no user numbers. One emoji at most, at most 5 hashtags. No reel twice within 6 weeks.

## Sources (`public/news` in the app repository), checked frame by frame and by ear
Used in the first batch: v01 (first 2.2 s cut), v02 (only the first 14.45 s: the rest shows a QR code), vs01, vs02, vs04, vs09, vs10, vs11, v03, v08, v10, v11; ps06, ps09.
Do not use: v05 and vs12 (Google Calendar), vs13 (map of untested universities), vs03 (QR code), docs/instagram stories and old captions.
Not checked yet: v04, v06, v07, v09, v12, v13, vs05 to vs08 and the other carousels.
