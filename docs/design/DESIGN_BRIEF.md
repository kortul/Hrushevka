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
