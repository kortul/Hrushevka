# 3D workflow for the Hrushevka renovation

## Recommended division of work

### OpenPlan3D — quick plan and room layout

Keep using OpenPlan3D for the editable 2D apartment plan, wall/door/window geometry, room labels, dimensions and quick furniture placement. It can also import static custom GLB objects as placed furniture. The documented custom-model workflow is useful for visual objects such as a radiator, cabinet, boiler casing or a fixed pipe assembly, but these are placed meshes rather than a connected parametric engineering network.

### FreeCAD BIM — dimensionally accurate building and engineering geometry

Use FreeCAD BIM / Part / PartDesign when exact dimensions and later revisions matter:
- route pipes from measured centreline paths and set diameter / profile;
- create elbows, branches and connectors as separate exact solids;
- build radiator bodies using exact external dimensions, or import a manufacturer model after verifying its dimensions;
- construct wall niches, recesses, service boxes and penetrations with explicit depth, width and height;
- keep walls and openings as editable building geometry and create 2D drawings when needed.

FreeCAD's BIM documentation describes parametric walls, beams, windows, pipes and furniture, IFC support and 2D drawing output. The Pipe tool can be built from an open wire; a Connector tool is available for pipe joints. Verify fit, dimensions and manufacturer's details before using these as construction information.

### Blender / Astra — design presentation and visualisation

Use Blender for the separate proposed interior: materials, lighting, kitchen fronts, furniture, decorative details and camera views. Astra can generate or refine the visual design, but the geometry should follow the measured plan and the agreed coordinate contract in `docs/design/DESIGN_BRIEF.md`.

Keep the editable `.blend` source and export a static `.glb` for the website's Design tab.

## Master-data rules

- `docs/model-data.json` remains the current measured/as-built rendering data.
- `Plan_Measure/` preserves dated OpenPlan3D exports.
- `docs/design/scene.glb` is a separate proposal and never overwrites the as-built model.
- Exact engineering geometry made in FreeCAD should be retained in its native `.FCStd` file and exported for coordination; don't rely on AI renders for pipe routes or mounting dimensions.
- Blender/Maya/AI visuals may clarify appearance but are not construction approvals or engineering calculations.


## Wall-side area selection

The agreed product behavior for selecting a wall, highlighting the selected face, measuring net area after door/window deductions, and keeping shared-wall room totals separate is documented in [wall-area-selection.md](wall-area-selection.md). Read that decision record before changing the 3D viewer's wall picking or room-area panel. One proposed detail—merging adjacent collinear wall segments into one selectable continuous wall—remains pending explicit user confirmation.
