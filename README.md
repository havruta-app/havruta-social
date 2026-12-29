# havruta-social

Makes and publishes the posts of [@havrutaapp](https://www.instagram.com/havrutaapp/). Everything here is public.

**To change something: [CONTROL_PANEL.md](CONTROL_PANEL.md)** (Hebrew). What is going out: [preview](https://havruta-app.github.io/havruta-social/).

| | |
|---|---|
| `config/` | every setting: calendar, what may be claimed, tracks, colours, scores. `schema.json` says what each may hold |
| `batch_spec.json` | the only thing written for a new batch: texts and choices. Its form, `batch_spec.schema.json`, is made by `scripts/build_schema.mjs` |
| `scripts/render_batch.mjs` | checks the texts, films, checks the files, uploads, queues, pushes |
| `generators/<template>/` | one folder for each template (`index.cjs`, `spec.json`), listed in `generators/registry.json`. Shared motion, phone, sound and checks are in `generators/shared/` |
| `assets/clips`, `assets/audio` | recordings of the live site (`tools/record_clips.cjs`) and our own music and sounds (`tools/make_audio.py`) |
| `config/calendar_moments.json` | when nothing may go out, holidays and student moments, trends written by hand |
| `config/radar.json`, `radar_replies.json`, `scripts/radar.mjs` | campus pages read through `business_discovery` into `radar_feed.json`, twice a day; comment ideas for a person to post. Nothing is written to Instagram |
| `voice/`, `generators/voice_story/`, `scripts/ingest_voice_reels.mjs` | Dor's Voice Story reels: folders uploaded to `inbox/` on the branch `inbox` are cleaned, heard (free Hebrew Whisper on the runner), filmed and scheduled by `.github/workflows/voice.yml`. `config/voice.json`. Waiting ones: `voice_ready.json`. Report: `algo/weekly_reels_report.md` |
| `queue.json`, `published.json` | what goes out and when, what went out |
| `metrics.json`, `algo/`, `learnings.md` | numbers from Instagram, the score, what to try next |
| `bot/` | the publisher and the collector that GitHub Actions runs |
| `scripts/self_test.mjs` | everything that can break, in one command. `--fast` leaves out the filmed sample; it runs on every push |

- **Publishing** (`publish.yml`, every 30 minutes): at most one item a run, and only when the repository variable `PUBLISH_ENABLED` is `true`. If Instagram is busy the item waits for the next run; a real failure sets the queue to `paused` and opens an issue. A run that was cut off looks at Instagram first, so nothing goes out twice.
- **Numbers** (`insights.yml`, every 2 hours): stories at 20 hours, reels and carousels at 24 hours, 72 hours and 7 days.
- **Refill** (Sunday and Wednesday): `WEEKLY.md`.
- **Size**: media is on the `gh-pages` branch, always one commit that replaces the last. Files are deleted 21 days after publishing (`storage` in `config/studio.json`). GitHub Pages must serve the branch `gh-pages`, folder `/`: Settings, Pages.
- **If GitHub's timer stops**: `docs/EXTERNAL_CRON_FALLBACK.md`.

## Licences
Rubik and IBM Plex Sans Hebrew: SIL Open Font License 1.1 (`generators/shared/fonts/`). HyperFrames: Apache-2.0. GSAP: its standard no-charge licence. Music and sounds are made in code here. Ideas for the hook rules: Jakeschincariol/instagram-agent-skill and blader/humanizer (MIT).
