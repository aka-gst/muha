# FlyBox X v24.3 — animated room model switch

Added to the 3D room:

- model switch controls in the top-right corner (`◀`, `▶`, and keyboard `M`)
- model selection persisted in localStorage
- visual model changes do **not** reset room position, episode, goals, CNS/Q-learning state, or controller memory
- `Animated Bee` from the supplied `Bee.glb`
- `Bee Fly` from the supplied `bee fly.glb`
- `Fly 2` from the supplied animated FBX plus textures
- the previous procedural fly remains as a safe fallback
- GLTF/FBX animation clips are started through Three.js AnimationMixer
- automatic scale normalization keeps very differently-sized source models usable in the room
- legacy procedural renderer remains available if the modern browser loader cannot initialize

Not converted in this pass:

- `dragon-flying`: supplied source is Alembic `.abc`
- `syrphus-ribesii`: supplied source is Blender `.blend`

Those two need to be baked/exported to `.glb` first. The selector architecture is already in place; after conversion they can be added as normal GLTF entries.

Current animated-model loading uses Three.js r160 modules from `esm.sh` in the browser. The room falls back to Procedural Fly if that loader cannot be reached.

Validation performed:

- `npm test` — PASS
- `npm run preflight` — PASS
- local HTTP checks for room page, two GLBs, FBX and FBX texture — all HTTP 200
- REAL MaleCNS and controller E2E tests — PASS as part of `npm test`
