# Refill: Sunday and Wednesday, 09:07 Israel time

Dor approves nothing in advance. The model only writes texts; code does the rest.

1. `bash scripts/refill_start.sh`. If HEALTH says `paused`, shows an open issue, or a run that failed: change nothing, tell Dor in plain Hebrew what happened and the one thing to do, stop. If SLOTS says none: go to step 5.
2. Read **only** `algo/next_batch_brief.txt`, `algo/hook_cheatsheet.md` and `batch_spec.schema.json`. Never media, screenshots, the full `metrics.json`, templates or git logs. (`algo/format_swipefile.md` only for an `explore` slot with no idea.)
3. Write `batch_spec.json` from scratch: `generation` from the brief, one item for every free slot. The slot says `track/mode`: keep the `track`, take the topic from its list in TOPICS (or a new topic in that spirit), and use the mode:
   - **exploit**: a winner with another script, other numbers, a sharper opening. `mutation`, `parent_id` = the winner.
   - **crossover**: a winner's topic in another template or with another call to action. `mutation`.
   - **explore**: a gene with 0 tries, or a new angle. `wildcard`, `parent_id` null.
   - A piece from BACKLOG whose track fits the slot is as good as a new one: copy it and add `at`.
   - `learned`: up to 4 lines, each with the number of items it rests on.
4. `node scripts/render_batch.mjs`. It checks, films, uploads, queues and pushes. If it stops, fix only the lines it names in `batch_spec.json` and run it again. After two failed fixes of one item, write another item in its place. Run it in the background and look at its log every minute or so; a full batch takes several minutes.
5. Commit and push `algo/` and `learnings.md` if step 4 did not. Then 4 or 5 short Hebrew lines to Dor from REPORT NUMBERS: views of the last 7 days (total, median, top reel, shares, saves) with ↑ or ↓, the winner, what was killed, what is tested next.

**Only when PLATEAU_SHOCK is ON**: also write one new template in `generators/templates/` (a pure function of `p`, using `engine.cjs`), add it to `batch_spec.schema.json`, `KNOWN` in `algo/analyze.py` and `hookOf` in `algo/lint_copy.mjs`, then run with `--no-publish --sheets DIR` and look at its sheet once.

Never touch PUBLISH_ENABLED, the token, comments, messages, the app repository or the site. Never commit media to `main`.

## Slots (Israel time)
| | Reels | Carousel | Story |
|---|---|---|---|
| Sun, Mon, Wed, Thu | 12:37, 19:37 | 16:07 | 21:07 |
| Tue | 12:37, 19:37 | | 21:07 |
| Fri | 11:07 | | 12:37 |
| Sat | 20:37 | | 21:37 |

Nothing from Friday 14:00 to Saturday 20:00, or on memorial days (`BLOCKED_DAYS`). Two reels on one day: at least 6 hours apart, another template and another topic. One `concept` comes back after 3 days at the earliest, with another opening, cut and text. The same file never comes back within 6 weeks. `check_queue.py` enforces all of it.

## Tracks
Five experiments side by side: `grades`, `moodle_chaos`, `study_tools`, `israeli_student`, `community_privacy`. Even shares until each has 3 reels measured at +72h; after that by result, between 10% and 30% of the week. `check_queue.py` refuses: a track above 30% of any 7 days, more than 4 reels a week, two pieces of one track on one day, or within 36 hours in the same format.

## Truth
- Every product fact must be live on the app's `main`. Every sum must be right.
- Never: Google Calendar, university or Moodle logos, real people's data, QR codes, tokens, user numbers, ratings, testimonials, time promises, "coming soon", "official".
- Chats and alerts are sketches: made-up first names, and nobody in them recommends Havruta.
- The flashcards use SM-2: never write FSRS. The import from Notion does not bring pictures. In the room only people with the invitation get in.
- Moodle connection: checked at the Technion and the University of Haifa. AI needs the student's own key; say so.
- Rules differ between institutions (moed B, minimum grade, reserve duty): say "check your rules".
- Captions: Hebrew, plural, first line is the hook and is never reused, at most 1 emoji and 5 hashtags, "בביו" somewhere. מודל with one ו. No system emoji inside pictures.
- No voice-over. Sound comes from `generators/sound.py`.
- Trial Reels stay off until the option appears in the Instagram app of the account.
