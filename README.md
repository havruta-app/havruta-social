# havruta-social

Publishes finished posts to Instagram (@havrutaapp) at fixed times. Everything here is public.

- `queue.json` what goes out and when · `published.json` what went out · media is on the `gh-pages` branch (one commit, replaced each time)
- Preview of the queue: https://havruta-app.github.io/havruta-social/
- `.github/workflows/publish.yml` runs every 30 minutes, at most one item per run. It only publishes when the repository variable `PUBLISH_ENABLED` is `true`; otherwise it is a dry run.
- `.github/workflows/insights.yml` collects numbers into `metrics.json`; `algo/analyze.py` scores them and writes `algo/state.json` and the tables in `learnings.md`. How a new batch is made: `WEEKLY.md`.
- `batch_spec.json` is the only thing written for a new batch (its form: `batch_spec.schema.json`). `node scripts/render_batch.mjs` checks the texts, films, checks the files and queues them.
- `generators/` holds the templates. They are filmed by HyperFrames (Apache-2.0) with GSAP, screens are captured from the live site at that moment, and sound is made in code.
- `algo/` scores what was published, picks what to try next (`next_batch_brief.txt`) and refuses weak or untrue texts (`lint_copy.mjs`).
- Any failure sets the queue to `paused` and opens an issue. More than 12 hours late: skipped and reported.
- Before adding content: `python bot/check_queue.py && python tests/test_publish.py`

## Content rules
Only claims that are true on the live site. Demo data only, no QR codes, no Google Calendar, no universities where the connection was not tested, no time promises, no user numbers. One emoji at most, at most 5 hashtags. No file twice within 6 weeks.

## Fonts
Rubik, SIL Open Font License 1.1 (`generators/fonts/LICENSE`).
