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

## Story reels (`engine/`, `stories/`, `insights/`)
- One story = `stories/<slug>/` with `voice.m4a` (never committed) and `story.json`, or a `script.md` from which `engine/director.mjs` builds it by rules. No AI calls and no tokens per reel.
- `story.json`: `chapters` (cue_phrase + text, for hearing), `scenes` (`on` = the spoken word it starts on, `type` = a file in `engine/scenes/`, its parameters), `tempo`, `palette` (default / sunset / ocean), `caption`, `tags` (max 5), `alt`. Own pictures or clips go in `media/` with the `dropin-media-3d` scene.
- Commands: `npm run stories:fetch` (the recordings into `stories/`), `npm run reel:render -- <slug>` (`--check` = layout only), `npm run reel:batch`, `npm run clips:record`, `npm run insights:log -- <slug> --views=..`, `npm run reels:learn`.
- A new scene: a file in `engine/scenes/` with `{mood, sfx, draw(params, start, length, n, clips)}`, its name in `index.cjs`. Content between y 220 and 1180, every text with `data-t`, movement only through `tw()` (the film must be the same on every run), no emoji.
- Look: coloured mood sky per scene, solid plates, tilted phone with a demo clip, yellow end card with the two of Havruta. Words at the bottom safe band. No chapter labels.
- Read `insights/LEARNINGS.md` before changing how stories are built.
