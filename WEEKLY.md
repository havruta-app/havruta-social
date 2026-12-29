# Weekly refill (Sunday 09:07, Israel time)

Goal: at least 14 days queued. Work only in this repository; the app repository is read-only.

**Read first:** Dor wants existing finished pieces used up before anything new is made. New versions are made only as the generation rules below allow.

1. `git pull`. If `queue.json` is `paused` or there is an open issue: change nothing, say what happened, stop.
2. Clone the app's `main` (read-only) into a temporary folder. Finished pieces are in `public/news` (videos `v*.mp4`, `vs*.mp4`; carousels `ps*-N.webp`, `p*-N.webp`) and in `docs/instagram`.
3. Run `python bot/score.py`, then choose by **Generations** and the calendar below. No reel twice within 6 weeks (mutations excepted). Skip what `README.md` lists as "Do not use".
4. Check each new piece fully: a sheet of frames every 1.5 s, every carousel image, and the spoken words. If speech recognition is unavailable, read the burned-in captions in the frames. Check every claim against the live `main`. Drop it if it has a QR code, Google Calendar, a university where the connection was not tested, a time promise, a user number, "coming soon", real personal data, or "מוודל". Cutting a bad part off the start or end is fine.
5. Convert. Video: `ffmpeg -i IN.mp4 -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 30 -g 60 -flags +cgop -c:a aac -b:a 128k -ar 48000 -use_editlist 0 -movflags +faststart new/ID.mp4` (`new` is a temporary folder outside git), and a good cover frame `new/ID.jpg` for every reel. Images: JPEG, quality 93. Stories: at most 60 s, no caption.
6. Add to `queue.json` (Israel offset: +02:00, and +03:00 in summer time) with new captions: Hebrew, plural, short, a little humour, one action ("הקישור בביו"), at most one emoji, at most 5 hashtags. Every item has `origin` (source file) and a full `dna` (see any item); `concept` names the core promise.
7. `python tools/publish_media.py new`, wait until the files answer 200 on GitHub Pages. Never commit media to `main`. Then `python bot/check_queue.py && python tests/test_publish.py`, update the source lists in `README.md`, commit, push to `main`.
8. Update the hand-written part of `learnings.md`: winners, losers, hook and topic patterns, and concrete hypotheses. Say how many items each claim rests on.
9. Write Dor a 5-line summary in Hebrew: generation number, last week's top item (or "not enough data yet"), the new hypotheses, what was queued, the preview link. Never touch PUBLISH_ENABLED, the token, comments or messages.

## Generations
- **Generation 0** is every existing piece, after the checks. Each one gets published at least once.
- `score.py` says whether there is enough data. **While it says no: Generation 0 only.** Do not name winners from a handful of views.
- When it says yes, a new batch is Generation N+1:
  - about 60% mutations of the top 1 or 2 items: 3 or 4 versions with the same promise, each changing 1 or 2 things (first 2 seconds, pace or cut, angle, caption hook, or another format). `source: mutation`, `parent_id` = the winner.
  - about 20% unused Generation 0 pieces, while there are any.
  - about 20% wildcards: 1 or 2 new hooks, every claim checked on the live `main`. `source: wildcard`.
- A mutation must look and read differently: another opening frame, another hook text, another cut. A re-encode or a new caption alone is not a mutation. It passes the same checks as everything else.
- Never two items of one concept on the same day or on neighbouring days (`check_queue.py` enforces it). At most one reel a day.
- More reels: after 2 weeks with no failure and with numbers coming in, `daily_reels: true` in `config.json` opens Monday and Wednesday (5 a week). Tell Dor when you do it. During exams the calendar's 2 a week still holds.
- Trial Reels stay off (`trial_reels: false`) until Dor says the option appears in the Instagram app.

## Slots
Reels Sun, Tue, Thu 19:07. Carousel Wed 13:07. Stories Mon, Wed 20:07 and Thu 13:07. Nothing from Friday 14:00 to Saturday 20:00 or on memorial days.

## Themes
- Until 28 Jan 2027: classes (what changed, grades, privacy).
- 28 Jan to 25 Feb 2027, exams A: flashcards and exam prep (v09), the grade calculator page. Two reels a week: Sunday and Thursday (Dor's calendar).
- 3 to 26 Mar 2027, exams B; from 14 Mar start of semester (syllabus, timetable, connecting).
- Now and then: reserve duty, rooms, feed, AI (say it needs the student's own key), staff tools.
