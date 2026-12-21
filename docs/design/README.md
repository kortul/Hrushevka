# Hrushevka — Design variant

This folder contains the **separate proposed design**, never the measured/as-built source.

## Viewer

The main viewer has two modes:
- `?mode=asbuilt` — measured reference from `../model-data.json`.
- `?mode=design` — loads `scene.glb` from this folder.

The design tab is intentionally empty until Astra's complete apartment scene is approved and committed here.

## Expected deliverables

- `scene.glb` — complete static apartment design scene used by the website.
- `source.blend` — optional editable Blender source, if available.
- `renders/` — optional still renders from Astra / Blender.
- `DESIGN_BRIEF.md` — authoring instructions and dimensional contract.

Do not overwrite `../model-data.json` or the archived OpenPlan3D plan when preparing the design.
