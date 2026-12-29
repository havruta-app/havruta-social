# Weekly refill (Sunday 09:07, Israel time)

Goal: at least 14 days queued. Work only in this repository; the app repository is read-only.

1. `git pull`. If `queue.json` is `paused` or there is an open issue: change nothing, say what happened, stop.
2. Clone the app's `main` (read-only) into a temporary folder. Take **finished** pieces only, from `public/news`: videos `v*.mp4` and `vs*.mp4`, carousels `ps*-N.webp` and `p*-N.webp`. Do not render or design new ones; if nothing suitable is left, say so and ask Dor.
3. Choose by the calendar below. No reel twice within 6 weeks. Skip what `README.md` lists as "Do not use".
4. Check each new piece fully: a sheet of frames every 1.5 s, every carousel image, and the spoken words. If speech recognition is unavailable, read the burned-in captions in the frames. Check every claim against the live `main`. Drop it if it has a QR code, Google Calendar, a university where the connection was not tested, a time promise, a user number, "coming soon", real personal data, or "מוודל". Cutting a bad part off the start or end is fine.
5. Convert. Video: `ffmpeg -i IN.mp4 -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 30 -g 60 -flags +cgop -c:a aac -b:a 128k -ar 48000 -use_editlist 0 -movflags +faststart media/ID.mp4`, and a cover frame `media/ID.jpg` for reels. Images: JPEG, quality 93. Stories: at most 60 s, no caption.
6. Add to `queue.json` (Israel offset: +02:00, and +03:00 in summer time) with new captions: Hebrew, plural, short, a little humour, one action ("הקישור בביו"), at most one emoji, 3 to 6 hashtags.
7. `python bot/check_queue.py && python tests/test_publish.py`, update the source lists in `README.md`, commit, push to `main`. Then check that the new files answer 200 on GitHub Pages.
8. Write Dor a 5-line summary in Hebrew with the preview link. Never touch PUBLISH_ENABLED, the token, comments or messages.

## Slots
Reels Sun, Tue, Thu 19:07. Carousel Wed 13:07. Stories Mon, Wed 20:07 and Thu 13:07. Nothing from Friday 14:00 to Saturday 20:00 or on memorial days.

## Themes
- Until 28 Jan: classes (what changed, grades, privacy).
- 28 Jan to 25 Feb, exams A: flashcards and exam prep (v09), the grade calculator page. Two reels a week: Sunday and Thursday.
- 3 to 26 Mar, exams B; from 14 Mar start of semester (syllabus, timetable, connecting).
- Now and then: reserve duty, rooms, feed, AI (say it needs the student's own key), staff tools.
