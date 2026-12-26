# Living-room 3D furniture asset credits

The Design-tab viewer uses the following real GLB furniture models:

- Three-Seat Sofa — `sofa.glb`
- Armchair — `armchair.glb` (instanced twice)
- Coffee Table — `coffee-table.glb`
- Office Desk — `office-desk.glb`
- Office Chair — `office-chair.glb`
- Bookshelf — `bookshelf.glb`
- Wardrobe — `wardrobe.glb`

**Creator:** vinish.dev  
**Source and model descriptions:** https://vinish.dev/free-3d-models/furniture  
**Asset delivery:** https://models.vinish.dev/furniture/  
**License:** Creative Commons Attribution 4.0 International (CC BY 4.0)  
**Required attribution:** “Furniture 3D models by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0.”

The models are loaded as GLB at runtime with the local Three.js r169 GLTF loader. Their original real-metre proportions are fitted to the current estimated design envelopes in the room preview. Materials and included textures are retained. The source models are not manufacturer-specific products, and the fit scaling does not make the furniture dimensions verified.

The viewer keeps the existing procedural blockouts as a fallback when a model request fails (for example, because of network or cross-origin restrictions). The external GLB host must remain reachable and allow cross-origin loading from the published Hrushevka page for the detailed models to appear.


## Published asset delivery

For the GitHub Pages build, the seven GLB files are downloaded into `docs/design/assets/` and validated by the deployment workflow before upload. The interactive viewer loads these same-origin copies first. The public model host remains only as a development-preview fallback.
