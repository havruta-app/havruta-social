# Refill: Sunday and Wednesday, 09:07 Israel time

Dor approves nothing in advance: render, check, queue, publish. Work only in this repository; the app repository is read-only. Stop only for a dead token, an API failure or rejected media.

1. `git pull`. If `queue.json` is `paused` or an issue is open: change nothing, say what happened in plain Hebrew, stop.
2. Check that the last scheduled Publish and Insights runs are green, and look for `skipped_late` items.
3. `python algo/analyze.py --cycle`. It scores everything, updates `algo/state.json` and the tables in `learnings.md`.
4. Choose the next items so that the queue covers **7 to 10 days** (about 25 a week; make only what is missing). Follow `mix` in `state.json`:
   - **exploit**: new versions of `winners` (another script, other numbers, a sharper first 1.5 s). `source: mutation`, `parent_id` = the winner.
   - **crossover**: a winning topic in another template or with another call to action. Also `mutation`.
   - **explore**: values with the highest `ucb`, new angles, 7 to 9 second loops. `source: wildcard`.
   - Nothing `deprecated`. When `mutation_shock` is true: write at least one new template in `generators/templates/`, use 7 to 10 second pieces, and log the turn in `learnings.md`.
5. Write a batch file in `generators/batches/` (copy the shape of the last one), with the sums in comments. `node generators/capture.cjs` first, so that every screen is today's live site; look at the pictures it made.
6. `node generators/build.cjs BATCH OUT`, then `python generators/qa.py OUT SHEETS`. **Look at every sheet**, cover crop included. Two tries to fix a piece, then replace it.
7. `node generators/build.cjs BATCH OUT --queue GENERATION`, `python tools/publish_media.py OUT`, wait for 200 on Pages, `python bot/check_queue.py && python tests/test_publish.py`, commit, push to `main`. Never commit media to `main`.
8. Write the hand-written part of `learnings.md`: what won and why, what was dropped, what is tested next, and on how many items each claim rests.
9. Tell Dor in 4 or 5 short Hebrew lines: views in the last 7 days (total, median, top reel, shares, saves) with ↑ or ↓, the winner and what was killed, what the next generation tests.

Never touch PUBLISH_ENABLED, the token, comments, messages, the app repository or the site.

## Slots (Israel time)
| | Reels | Carousel | Story |
|---|---|---|---|
| Sun, Mon, Wed, Thu | 12:37, 19:37 | 16:07 | 21:07 |
| Tue | 12:37, 19:37 | | 21:07 |
| Fri | 11:07 | | 12:37 |
| Sat | 20:37 | | 21:37 |

Nothing from Friday 14:00 to Saturday 20:00, or on memorial days (`BLOCKED_DAYS`). Two reels on one day: at least 6 hours apart, another template and another topic. One `concept` comes back after 3 days at the earliest, with another opening, cut and text. The same file never comes back within 6 weeks. `check_queue.py` enforces all of it.

## Truth
- Every product fact must be live on the app's `main`. Every sum must be right.
- Never: Google Calendar, university or Moodle logos, real people's data, QR codes, tokens, user numbers, ratings, testimonials, time promises, "coming soon", "official".
- Chats and alerts are sketches: made-up first names, and nobody in them recommends Havruta.
- Moodle connection: checked at the Technion and the University of Haifa. AI needs the student's own key; say so.
- Rules differ between institutions (moed B, minimum grade, reserve duty): say "check your rules".
- Captions: Hebrew, plural, first line is the hook and is never reused, at most 1 emoji and 5 hashtags, "בביו" somewhere. מודל with one ו. No system emoji inside pictures.
- No voice-over. Sound comes from `generators/sound.py`.
- Trial Reels stay off until the option appears in the Instagram app of the account.
