# havruta-social

## Guardrails: the home computer (RTX 3060 12GB), set by the owner
1. No automatic downloads of models, checkpoints, motion packs or archives (Z-Image Turbo, Wan 2.2, or anything over 2GB).
2. No double-click `.bat` / `.ps1` launchers, and no changes to ComfyUI's startup scripts, without explicit approval.
3. Before any download, show one table `file | size | target folder | why needed for RTX 3060 12GB` and wait for an explicit `YES`.
4. Use only the existing local setup (`http://127.0.0.1:8188` and the models already there). If something is missing, list the exact manual steps only.

## Always
- This repository is public: no secrets, nothing private. Never edit the app repository.
- Settings are in `config/`, explained in `CONTROL_PANEL.md`. Run `node scripts/self_test.mjs` before a commit.

## Approved (30.12.2026)
The owner gave full approval for this setup: the files in `config/models.json` (Z-Image Turbo and Wan 2.2 5B, about 39GB) and the launchers `TEST-ONE.bat` / `MAKE-REEL.bat`. Anything else falls under the guardrails above.

## Story reels: the autopilot (`engine/`, `stories/`, `insights/`)
No AI calls and no tokens per reel. A batch is three commands:

```
npm run reels:status                       # counts, the next batch
npm run reels:next -- 5                    # learn, pick, film, pack into outbox/ (--dry-run shows the picks only)
npm run insights:log -- <slug> --views=.. --hold3s=.. --avgWatch=.. --saves=.. --shares=..
```
After scheduling a batch by hand: `npm run reels:mark -- <slug> [<slug>...] queued` (or `published`, `skipped`, `waiting`). The exact line is at the end of its `SCHEDULE.md`.

- `stories/queue.json` (in git): `waiting` → `rendered` → `queued` → `published`, or `skipped`. New folders are added by themselves; `02` beside `02-flashlight` is the same reel and is skipped. What is in `queue.json` / `published.json` of the publisher moves on by itself. Commit it (and `insights/`) after a batch.
- `reels:next` (`engine/autopilot.mjs`): fetches new recordings, learns (`insights/weights.json`), takes waiting stories by number; never the same clip or style twice in a row. 7 of 10 reels use what did best, 3 of 10 try the least used (style, tempo, opening, mascot). A layout that fails is tried plainer, then in another style; a story that still fails stays `waiting` and is named in `SCHEDULE.md`.
- `outbox/batch-YYYY-MM-DD/` (not in git): a folder per reel with `reel.mp4`, `cover.png`, `caption.txt`, `alt.txt`, and `SCHEDULE.md`: one reel every two days, 19:30-20:30 Israel time, never on Shabbat, a holiday or a day that has a reel (`engine/schedule.mjs`). Nothing is published by itself.
- Read the notes in `SCHEDULE.md`: claims to check before scheduling.
- The app screen of every story is in `stories/clip-map.json` (`feature`, `clip_id`, optional `also` for a second app scene), and only there. A new story needs a line, or it fails loudly. `npm run clips:verify` checks all of them and every video (ffprobe). A screen with no recording: add it to `CLIPS` in `tools/record_clips.cjs` (end it with words that must be on screen), give it `tone` in `assets/clips/index.json` and a feature in `config/product_truth.json`, then `npm run clips:record -- <name>`; `SAY=1` prints the words it shows.
- One story = `stories/<slug>/` with `voice.m4a` (never committed) and `story.json`, or a `script.md` from which `engine/director.mjs` builds it. Numbered folders are fetched (`npm run stories:fetch`) and not in git. Own pictures or clips go in `media/` with the `dropin-media-3d` scene.
- One reel by hand: `npm run reel:render -- <slug>` (`--check` = layout only, no filming). Word times need faster-whisper; without it they are estimated.

### Layout (1080x1920), checked by `generators/shared/film.cjs` before every filming
- Stage: y 220 to 1050 (every scene, its texts and every picture marked `data-stage`).
- Mascot band: below the stage, at a side, at most 220px wide; its bubble opens inwards there.
- Subtitles: 400 to 435px from the bottom. No two texts on each other, no mascot on a text, never the text of two scenes at once.
- Drawings: `engine/visuals/` has 100 animated line drawings (`dictionary.json`: id, `tabler:<icon>` or `custom:<our illustration>`, motion preset, Hebrew and English words). `matcher.mjs` gives every beat of a `script.md` story the one its words name, never the same twice in a reel and never the same motion twice in a row; `director.mjs` writes it to the scene (`visual`, `motion`), `AnimatedLineArt.mjs` draws it in the style pack's colours (`lw`, `echo`, `ex`). Better matches: add words to the dictionary. `npm run visuals:verify -- 07` checks all 100 and shows a story's picks. Needs Node 22.12+. Hand-made stories keep their own drawings.
- A new scene: a file in `engine/scenes/` with `{mood, sfx, draw(params, start, length, n, clips)}`, its name in `index.cjs`. Every text with `data-t`, movement only through `tw()` (the film must be the same on every run), no emoji.
- Look: coloured mood sky per scene, solid plates, tilted phone with a demo clip, yellow end card with the two of Havruta. No chapter labels. Read `insights/LEARNINGS.md` before changing how stories are built.
