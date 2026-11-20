# FlyBox gameplay repair v24.5

This build is based on the last gameplay rebuild, with the user's 07:23 feedback applied.

## Repaired now

- DOOM: removed the temporary custom two-window brown arena from the active mode and restored the real local GZDoom/WebAssembly + FreeDM runtime and the working FlyBox GZDoom adapter.
- Rhythm 4K: player controls are A / S / D / F; the fly indicator is rendered only on the fly's right-side highway; both sides still read the same note chart.
- 3D room: agent visual motion is frame-interpolated; chase camera tests candidate points against room objects and clamps below the ceiling / inside the walls instead of blindly following through geometry.
- Flight: explicitly explains the objective — pass all 18 cyan gates in order. Yellow spheres are optional bonuses; red obstacles are penalties. Exactly two participants are used and their visual styles are randomized independently at start.
- Minecraft: restored the previously working ClassiCube adapter instead of keeping the experimental patch that broke progression.
- Rubik: outward stickers use cube colours and non-sticker/internal faces are dark, improving 3D readability.
- Racing: added recovery steering plus a forced episode restart after prolonged stuck detection.
- Trading: BUY/SELL descriptions are explicit; human trades immediately change the game state and temporarily defer the fly so its next trade cannot overwrite the user's feedback.
- Robot: retains the expanded map loop with food/energy, enemies, key, exit requirements, attack, health and level progression.

## Important DOOM scope

This repair deliberately restores the real GZDoom/FreeDM game first. The experimental fake split-screen replacement is not used. A true two-player GZDoom deathmatch requires a proper multiplayer/network integration and is not claimed as completed in this build.

## Verification

- `npm test` — PASS
- `node scripts/preflight.mjs` — PASS
- `node scripts/test-cns.mjs` — PASS
- REAL MaleCNS — 211,577 neurons / 25,568,639 edges
- GZDoom wasm + FreeDM WAD hashes verified by preflight
