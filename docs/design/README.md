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

- Hide the old partition segment and its 800 mm swing door in Design mode only.
- Set the proposed passage and sliding leaf to **1540 mm (154 cm)** wide × 2100 mm high, following the user's confirmed design dimension (not the older 1475 mm source segment length). Show a frosted-glass sliding panel on a ceiling-mounted rail, on the living-room side of the former wall line.
- Tap/click the panel to animate between closed and open positions. The open leaf parks along the living-room side of the opening.
- This is a visual layout proposal only. The wall is 100 mm thick; thickness alone does not establish whether demolition is structurally permissible. Obtain an on-site structural assessment and required approvals before removing any real wall.


## Coordinate correction — corridor / living room slider

The procedural preview places the sliding door at the actual rendered corridor/living-room wall using the same coordinate system as the wall meshes and `scene.glb`: scene X follows plan X and scene Z follows plan Y (no Z mirroring). The panel is offset to the living-room side; opening travel runs along the wall line toward the living room. A negative-Z mirror would put it at the loggia.


## Living-room layout preview — revised 2026-12-26

The procedural Design preview follows the user's sketch: the sliding door and sofa appear on the left side of the initial view, with a 250 mm gap behind the sofa for the sliding panel; two angled lounge chairs sit in the far/top part of the room; an oval coffee table and rug form the central seating group. A 140 × 65 cm work desk is placed directly below the actual living-room window, with two full-height wardrobes (approx. 50 × 60 × 220 cm and 70 × 60 × 220 cm) in the two corners of that window wall. The initial Design 3D and Plan 2D views are rotated 180° to match the sketch orientation. The previous speculative TV / sideboard layout is removed. All furniture sizes remain estimates; the As-built model-data is untouched.
