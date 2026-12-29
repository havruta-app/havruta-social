# Refill: Sunday and Wednesday, 09:07 Israel time

**Reels are Dor's Voice Stories first** (`inbox/`, made by code, never your job). The brief offers reel slots only for the next days and only when none of Dor's is waiting; write carousels and stories as always. Dor approves nothing in advance. The model only writes texts, in one JSON file; code does the rest. No pictures are looked at, no HTML, CSS or code is changed.

1. `bash scripts/refill_start.sh`. If HEALTH says `paused`, shows an open issue, or a run that failed: change nothing, tell Dor in plain Hebrew what happened and the one thing to do, stop. If SLOTS says none: go to step 5.
2. Read **only** `algo/next_batch_brief.txt`, `algo/hook_cheatsheet.md`, `config/product_truth.json` and `batch_spec.schema.json`. Never media, screenshots, the full `metrics.json`, templates or git logs. (`algo/format_swipefile.md` only for an `explore` slot with no idea.)
3. Write `batch_spec.json` from scratch: `generation` from the brief, one item for every free slot. The slot says `track/mode`: keep the `track`, take the topic from its list in TOPICS (or a new one in that spirit), and use the mode:
   - **exploit**: a winner with another script, other numbers, a sharper opening. `mutation`, `parent_id` = the winner.
   - **crossover**: a winner's topic in another template, another skin or with another call to action. `mutation`.
   - **explore**: a gene with 0 tries, or a new angle. `wildcard`, `parent_id` null.
   - A piece from BACKLOG whose track fits the slot is as good as a new one: copy it and add `at`.
   - Prefer a `clip` to a `screen`. Spread the skins and the beds: neighbours in the calendar look different.
   - **TIMELY** (if the brief has that block): 1 or 2 slots whose track fits get a piece about one moment or trend, and that item gets `moment` (the id, or the exact words of the trend). The product facts stay exactly as in `product_truth.json`, and the 30% per track stays. Never a memorial day as material, never politics, and never anyone else's words, names or brands. "campus pages talk about" only helps to choose a topic.
   - `learned`: up to 4 lines, each with the number of items it rests on.
4. `node scripts/render_batch.mjs`, in the background, and look at its log every minute or so (about one minute for each reel). It checks, films, uploads, queues, runs the self test and pushes. If it stops, fix only the lines it names in `batch_spec.json` and run it again. After two failed fixes of one item, write another item in its place.
5. `node scripts/self_test.mjs`. Commit and push `algo/`, `batch_spec.schema.json` and `learnings.md` if step 4 did not. Then 4 or 5 short Hebrew lines to Dor from REPORT NUMBERS: views of the last 7 days (total, median, top reel, shares, saves) with ↑ or ↓, the winner, what was killed, what is tested next.

**Only when PLATEAU_SHOCK is ON**: also write one new template: a folder `generators/<name>/` with `index.cjs` and `spec.json` (look at `generators/notification_panic/` for the shape, everything it needs is in `generators/shared/kit.cjs`) and a line in `generators/registry.json`. Then `node scripts/build_schema.mjs`, run with `--no-publish --sheets DIR`, and look at its sheet once.

Never touch PUBLISH_ENABLED, the token, comments, messages, `config/`, the app repository or the site. Never commit media to `main`.

## Truth
- What may be shown and said is `allowed_features` in `config/product_truth.json`. `status: dev` is not on the site yet: say `next_version_line`. Every sum must be right.
- Never: what is in `banned_claims`, university or Moodle logos, real people's data, QR codes, tokens, user numbers, ratings, testimonials, time promises, "official".
- Chats and alerts are sketches: made-up first names, and nobody in them recommends Havruta.
- Rules differ between institutions (moed B, minimum grade, reserve duty): say "תבדקו בתקנון".
- Captions: Hebrew, plural, the first line is a hook that was never used, one action, "בביו". מודל with one ו. No emoji inside pictures.
