# Hrushevka — Design variant

This folder contains the **separate proposed design**, never the measured/as-built source.

## Viewer

The main viewer has two modes:
- `?mode=asbuilt` — measured reference from `../model-data.json`.
- `?mode=design` — loads `scene.glb` from this folder.

The design tab loads `scene.glb` when present. Until a full Astra scene is committed, it shows a procedural design preview based on the measured apartment geometry. The preview includes a design-only demolition of the short partition segment and its swing door between the corridor and living room, plus a ceiling-track sliding glass panel on the living-room side. Tapping the panel animates it open/closed. The as-built plan remains unchanged.

## Expected deliverables

- `scene.glb` — complete static apartment design scene used by the website.
- `source.blend` — optional editable Blender source, if available.
- `renders/` — optional still renders from Astra / Blender.
- `DESIGN_BRIEF.md` — authoring instructions and dimensional contract.

Do not overwrite `../model-data.json` or the archived OpenPlan3D plan when preparing the design.

## Current design change — corridor / living room (2026-12-25)

- Hide the measured 1475 mm partition segment and its 800 mm swing door in Design mode only.
- Show a single approximately 1555 mm wide × 2100 mm high frosted-glass sliding panel on a ceiling-mounted rail, on the living-room side of the former wall line.
- Tap/click the panel to animate between closed and open positions. The open leaf parks along the living-room side of the opening.
- This is a visual layout proposal only. The wall is 100 mm thick; thickness alone does not establish whether demolition is structurally permissible. Obtain an on-site structural assessment and required approvals before removing any real wall.
