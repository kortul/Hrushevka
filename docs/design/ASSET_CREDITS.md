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

The models are loaded with the local Three.js r169 GLTF loader. For GitHub Pages, the deployment workflow downloads the seven GLB files into the published site and validates their glTF binary headers before upload. The viewer loads these same-origin files first; the public asset host is only a fallback for local/raw previews. Original textures and PBR materials are retained.

The assets are game-ready low-poly models, not photorealistic manufacturer product scans. Their original metre dimensions are fitted to the current estimated furniture envelopes in the room preview. The fit scaling does not make the furniture dimensions verified, nor does the source identify a specific retail product.


## Published asset delivery

For the GitHub Pages build, the seven GLB files are downloaded into `docs/design/assets/` and validated by the deployment workflow before upload. The interactive viewer loads these same-origin copies first. The public model host remains only as a development-preview fallback.
