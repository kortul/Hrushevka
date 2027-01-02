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

The Design preview follows the user's latest corrections: the sofa is aligned lengthwise with the sliding-door wall, with its back facing the wall and a 250–300 mm estimated clearance for the sliding panel; the oval/rounded coffee table is centred on the sofa; both lounge chairs are individually aimed at the table and shifted closer. A low sideboard with a flat-screen TV remains opposite the sofa. The 50 × 60 × 220 cm unit nearest the desk is open shelving turned toward the desktop; the 70 × 60 × 220 cm wardrobe is pushed into the end corner opposite the corridor/living-room entrance. The 140 × 65 cm desk remains centred below the actual living-room window. The initial Design 3D and Plan 2D views remain rotated 180° to match the sketch orientation. The viewer now loads dimension-fitted GLB assets for the sofa, two armchairs, coffee table, desk, office chair, open bookshelf and wardrobe; a procedural fallback remains if the asset host is unavailable. The actual GLB proportions are adapted to the requested estimated furniture envelopes, not treated as verified product dimensions. The As-built model-data is untouched.


## Bathroom layout preview — 2027-01-02

- The procedural Design preview now shows an **800 × 800 mm corner shower** in the far-left corner when viewed from the bathroom entrance. Its corner is derived from the measured room boundary and the existing bathroom door position.
- The existing bathtub is hidden in Design mode because its footprint conflicts with the requested shower in this 2.23 m² room. The existing basin is retained but moved into the clear south-west area of the room.
- This is a proposed layout only. The basin's new position, door clearance, shower enclosure dimensions, water supply, drainage, waterproofing and ventilation need on-site and specialist verification.
- The As-built model-data.json geometry and furniture remain unchanged. The separate GLB scene is still the future full-design deliverable; include this bathroom arrangement when authoring scene.glb.


## Design preview correction — 2027-01-02

- Corrected the left/right calculation in the bathroom to use the plan's south-positive Y axis. The shower now occupies the far-left corner from the viewpoint of a person entering the bathroom, not the opposite far corner.
- Corrected the enclosure's glass sides and opening to face the room from that corner.
- Restored the basin to its exact source coordinates and rotation. It is intentionally not moved to force a fit.
- Hide the as-built living-room furniture layer in Design mode so only the separate proposed living-room furniture arrangement is visible.
- The As-built model remains unchanged.


## Viewer UI cleanup — 2027-01-02

Removed the persistent Design-change overlay from the 3D viewport. The sliding door remains interactive by clicking/tapping the glass panel; its open/closed state is shown by the panel position, without a text overlay obscuring the apartment.
