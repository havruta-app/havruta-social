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
