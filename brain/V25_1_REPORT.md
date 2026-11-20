# FlyBox X v25.1 — runtime repair + conservative transfer

Built from the real Chrome diagnostic captured on 2026-09-29.

## Fixed

- Vercel Jev 403 `customer_verification_required` is now treated as a provider gate, not a repeated runtime failure. After the first verification error FlyBox stops hammering Vercel for six hours and keeps the local meta-controller active.
- Meta UI explicitly says `VERCEL · НУЖНА КАРТА` when free AI Gateway credits are locked behind account/card verification.
- Rubik: Three.js r63 shadow shaders generated zero-sized GLSL arrays in modern Chrome. Shadows are disabled (cosmetic only), preserving the real cube renderer and learning API.
- ClassiCube: embedded autonomous mode suppresses browser pointer-lock requests that Chrome rejects without a human gesture. Native keyboard/pointer/camera bridges remain the control path.
- Transfer candidates are now mode-compatible; Rhythm `timing` can no longer leak into DOOM/Minecraft/HexGL simply because it has high confidence.
- A small transfer prior (max 0.12 × skill confidence) can bias ambiguous/unseen movement states. Learned Q authority still wins once real evidence separates actions.

## Diagnostic findings

- REAL MaleCNS was healthy: 211,577 neurons / 25,568,639 edges.
- Rhythm was strongest; Trading and Hexapod were competent.
- Minecraft/ClassiCube had 0 successful outcomes in the captured run and repeated browser pointer-lock rejections.
- Rubik failed before adapter start due to old Three.js shader compilation.
- Jev key was configured correctly; Vercel itself returned account verification/card-required 403.

## Safety of learning state

The existing `data/learning-v24.3.json` and IndexedDB namespace are retained, so v25.1 does not intentionally reset accumulated Q-learning or skill memory.
