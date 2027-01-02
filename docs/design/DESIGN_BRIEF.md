# Astra brief — Hrushevka full-apartment design

## Goal

Create a coherent renovation design for the **whole existing apartment**, including a dimensionally aligned 3D model and presentation renders. This is a separate proposed design, not a replacement for the measured/as-built plan.

## Source of truth and project files

1. Measured reference: `docs/model-data.json`.
2. Latest editable OpenPlan3D backup: `Plan_Measure/plan_21Dec_9pm43min.json`.
3. Electrical photo references: `Electric/`.
4. Project constraints and unresolved measurements: `Renovation_DB/PROJECT.md` and `Renovation_DB/AI_WORKFLOW.md`.

The current working model has all 30 wall heights temporarily normalized to **235 cm** at the user's request. This is a provisional modelling height, not a verified ceiling survey. Earlier notes mentioned about 250 cm; room-by-room confirmation is pending.

The eight named model rooms currently total 44.44 m² including the 2.82 m² loggia. This is a derived working model total, not a verified BTI area.

## Preserve / flag

- Keep the measured/as-built files unchanged when creating the design. Work in this folder only.
- Keep the existing exterior envelope, window positions, loggia outline and fixed building services as the reference unless the user specifically approves a design change.
- Do not assume that a 12 cm wall is structurally safe to alter, or that other wall thicknesses prove a wall is non-structural.
- The gas equipment and visible gas route must not be relocated in the design. Do not design a new gas connection or infer safe clearances; flag the location for a licensed gas specialist.
- Keep water/sewer risers and ventilation penetrations in their measured positions. Their exact elevations/routes are incomplete; mark unknown geometry clearly rather than inventing it.
- Electrical points in the source plan are incomplete: 5 outlets and 4 switch markers are modelled; the electrician brief mentions 6 outlets, 4 ordinary switches and 1 triple switch. Photo examples show the old switch appearance, not confirmed positions or circuit assignments.
- Distinguish existing facts from proposed partitions, joinery, finishes, furniture and lighting. List every proposed wall/door change in a short change log and flag any change that needs professional approval.

## Coordinate and scale contract for `scene.glb`

The website loads the design scene in the same coordinates as the existing apartment model:

- Standard glTF / GLB units: **metres** (the website converts metres to its internal millimetres).
- glTF vertical axis: **+Y is up**.
- **X is east**.
- **Z follows the OpenPlan3D plan Y coordinate**; the north/top side of the current plan is toward **negative Z**.
- Origin `(0, 0, 0)` must remain the existing OpenPlan3D plan origin at floor level. Do not centre the apartment around the Blender cursor or move the origin.
- Convert a source plan point to GLB metres as: `X = plan_x_cm / 100`, `Z = plan_y_cm / 100`; vertical heights are metres above the floor.
- Use a floor reference of Y=0. A nominal 2.35 m wall height may be used for this preliminary design, but label it provisional.

The existing coordinate bounds are approximately X = -6.10…+2.00 m and Z = -2.49…+3.00 m. The final model should align to these bounds unless a clearly documented design change requires otherwise.

## Required model

Create a **whole-apartment** scene, not a single-room hero image:
- floor, walls, ceilings, openings and door swings;
- kitchen modules, fronts, countertop, sink, gas stove, refrigerator and clear work zones. The existing refrigerator is LG GA-B379SEQL, with manufacturer envelope W 0.595 × D 0.643 × H 1.737 m; adjustable leveling feet are present, but their numeric range is not published;
- bathroom and toilet fixtures;
- bedroom and living-room furniture, wardrobes and storage;
- radiators, visible pipe routes, ventilation grilles, risers and service enclosures where known;
- any proposed niches, built-ins and wall cladding;
- realistic materials, lighting and restrained decoration.

Use exact source geometry for fixed constraints; don't infer dimensions from generated perspective images. Any missing dimension must be shown as an assumption and kept easy to revise.

## Browser viewer compatibility

Save the complete scene as:

`docs/design/scene.glb`

The current site viewer uses the Three.js r169 GLTF loader. For reliable loading:
- static glTF 2.0 binary GLB;
- embed all textures in the file;
- use ordinary PBR materials and PNG/JPEG/WebP textures;
- do not use Draco, Meshopt, KTX2/Basis, external buffers/textures, animation, skinning or cameras;
- keep a reasonably optimized file (preferably below 50 MB);
- ensure the model is visible with the included scene lights.

The editable authoring source may be saved separately as `docs/design/source.blend`. Add presentation stills in `docs/design/renders/`.

## Presentation outputs

Provide:
1. One clean bird's-eye / axonometric view of the entire apartment.
2. One view per main room.
3. One kitchen view that shows the actual window, gas location and all clearances.
4. One bathroom/WC view showing equipment footprints and service access.
5. A short change log explaining layout decisions and any assumptions.

The GLB is for visual review and coordination. AI-generated geometry and renders are not construction drawings, installation details, structural assessments or permission to move gas/water/electrical services.

## Design change log — corridor to living room (2026-12-25)

**Proposal:** remove the short existing partition segment containing the swing door between corridor and living room, and replace the doorway treatment with a ceiling-track sliding glass door mounted on the living-room side of the former wall line.

- Source wall: `626BE8D5-9403-4ACF-8DD6-3393E9F8583E`, original OpenPlan3D segment 1475 mm long, thickness 100 mm.
- User-confirmed design passage width: **1540 mm (154 cm)**. This explicit dimension overrides the older source segment length in the Design proposal; do not revert the design opening to 1475 mm.
- Existing swing door to suppress in Design mode: `24EBB996-F2C6-4C07-922C-49513D2CD1AD`, nominal opening 800 × 2000 mm.
- Proposed sliding leaf: **1540 × 2100 mm**, with a slim dark metal frame and translucent/frosted glass; ceiling-mounted track extends along the living-room side so the panel can slide clear of the 1540 mm passage.
- Interaction in the website preview: tap/click the leaf to animate open/closed. The open position parks the leaf along the living-room side of the opening.
- Scope: preview only; the `docs/model-data.json` as-built geometry is not changed. The procedural fallback is shown only in `?mode=design` while `scene.glb` is absent.

**Structural/approval hold:** the source wall is 100 mm thick. Do not infer that it is safe to demolish from thickness or the visual model. Before any real demolition, verify its construction and load-bearing/diaphragm role on site with a qualified structural professional, and obtain any required permissions. Sliding-door fixing/track support must also be checked against the actual ceiling construction.


### Viewer implementation correction — 2026-12-25

The procedural fallback now places the proposed sliding door in the same scene coordinates as the rendered apartment walls: `scene X = plan X × 10`, `scene Z = plan Y × 10` (millimetres). Do not mirror the wall's Z coordinate; the previous negative-Z transform placed the door at the loggia side instead of the corridor/living-room partition. The door is positioned from the exact wall segment ID above, offset toward the living-room side, and its opening travel follows the wall line toward the living room.


## Living-room furniture layout from user sketch — revised 2026-12-26

The Design-tab procedural preview follows the orientation and furniture zones in the user's hand sketch. The drawing is interpreted in the opposite orientation to the apartment's north-up reference, so the initial Design 3D and Plan 2D views are rotated 180° for visual correspondence.

- Sliding door and sofa are on the **left side of the shown plan**. The sofa is approx. **230 × 95 cm**, with its back toward the slider wall. Keep a **250 mm setback from the room-side wall face to the sofa back** so the panel can pass behind it.
- Two angled lounge chairs, approx. **90 × 90 cm** each, sit in the far/top part of the room, closer to the coffee table and individually turned toward it.
- Oval coffee table: approx. **120 × 75 cm**, aligned to the midpoint of the sofa and placed directly in front of it.
- A low **180 × 42 × 48 cm** sideboard with a flat-screen TV is centred opposite the sofa, facing the seating area.
- Area rug: approx. **280 × 250 cm**.
- A work desk is placed directly below the measured living-room window, centred on its 150 cm opening: approx. **140 × 65 × 75 cm**.
- The **50 × 60 × 220 cm** unit nearest the computer desk is an open shelving unit, turned so its shelves face the desktop.
- The second **70 × 60 × 220 cm** wardrobe is pushed into the nearest end corner of the wall opposite the corridor/living-room entrance, facing into the room; it is no longer at the window.

The room's measured window wall is resolved from window record `C5602074-A71F-4152-9D70-0EBA35C9DD0B` on wall `91A50BA8-2BEF-44D9-839C-667ECBD8B060`. The desk is centred from that window record rather than a guessed room edge. The corridor opening and loggia access remain clear. The sofa is pulled farther away from the corridor opening while preserving clearance for the sliding panel.

All furniture dimensions and placements are `estimate`; revise after choosing actual products and checking clearances on site. Nothing in `docs/model-data.json` or the As-built view is changed.


## Living-room 3D refinement — real furniture assets and layout correction (2026-12-26)

The Design preview now replaces its main box-built furniture with detailed GLB models while preserving the approved furniture positions and target envelopes: three-seat sofa (approx. 230 × 96 × 95 cm), two lounge chairs (approx. 90 × 90 × 91 cm), coffee table (approx. 120 × 75 × 47 cm), desk (140 × 65 × 75 cm), office chair, open bookshelf (50 × 60 × 220 cm) and wardrobe (70 × 60 × 220 cm). The sofa's long side follows the sliding-door wall; its back faces the wall and its seat faces the TV cabinet. Its current wall clearance is an estimated fit, not a verified installation clearance. Both lounge chairs are shifted 350 mm closer to the coffee table and individually aimed at it. The rug's long axis now follows the seating group, and the initial camera looks toward the sofa/TV composition.

The source assets are by vinish.dev and are licensed CC BY 4.0. The viewer fits each model to the target envelope and keeps the existing procedural furniture as a fallback if remote model loading fails. The asset source, credit text and licence are recorded in `ASSET_CREDITS.md`. This remains a 3D layout preview: furniture dimensions and clearances are `estimate` until exact products and on-site dimensions are checked. The as-built file `docs/model-data.json` is unchanged.


## Living-room / bedroom visual fixes — 2026-12-27

- The TV is now seated on the existing sideboard using two visible support feet. The feet rest on the top surface; the display is pulled back over the cabinet so its support footprint remains on the sideboard.
- The two lounge chairs are moved apart: their centres are now 1750 mm apart (previously 900 mm). Both remain individually aimed toward the coffee table.
- The bedroom window gets the same sill board, fascia, side overhang, wall setback, reveal and height parameters as the verified kitchen window, using the existing `bedroomWindowSillRadiatorNiche` feature. No apartment as-built measurements are altered.


## Bathroom layout proposal — 2027-01-02

The Design-tab procedural preview must contain a corner shower enclosure measuring **800 × 800 mm**, placed in the far-left corner as seen when entering the bathroom. Determine the corner from the bathroom polygon and existing entrance-door position in docs/model-data.json; do not alter the measured source geometry.

For the current 2.23 m² room, this proposal replaces the existing bathtub rather than attempting to fit both fixtures. Retain the basin at its exact original model-data.json coordinates and rotation, even if it visually overlaps or crowds the shower. Do not move it to force a fit; show the conflict for review.

Keep the shower as a visual planning object, not a construction specification. Confirm water supply, drain location and fall, waterproofing, ventilation, electrical zones and all installation clearances with appropriate specialists before construction. The As-built model remains unchanged.


## Design preview correction — 2027-01-02

The bathroom's "left when entering" direction must be derived in the OpenPlan3D coordinate convention, where plan Y increases south/down. The shower enclosure must occupy the far-left corner from the entrant's viewpoint, with glass panels and entry facing back into the room. Keep the existing basin at its original source coordinates and rotation even if the two footprints conflict; the user wants to review the actual fit rather than conceal the clash by relocating the basin.

In Design mode hide the source/as-built living-room furniture objects before adding the separate proposed living-room furniture arrangement. Do not change the As-built view or source data.
