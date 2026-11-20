# FlyBox X v25.2 — physical-input repair

Built from the real v25.1 diagnostic.

## Repairs

- ClassiCube bridge now uses ClassiCube's own `_Input_SetPressed/_Input_SetReleased`, `_Pointer_SetPressed`, and raw camera movement event path instead of only mutating memory fields.
- ClassiCube performs a real yaw probe at adapter start; if the engine does not acknowledge camera movement, the mode fails loudly instead of training on fake `applied:true` actions.
- Per-adapter `learningRevision` resets only stale Q state when action semantics changed. Existing learning in unrelated modes remains intact.
- Flight control commands persist for ~520 ms with smoother velocity, directional shaping, and lower decision frequency to remove left/right twitching.
- HexGL skips the native countdown in embedded FlyBox mode and sets gameplay + ship controls active before learning starts.
- Local meta-controller now distinguishes `repair_adapter` from a learning problem when many outcomes are present but success/performance remain exactly zero.

## Expected Minecraft signal

After entering Minecraft, the diagnostic should contain `classicube-bridge-probe` with non-zero `yawDelta`. New movement outcomes should show non-zero `move` or `yawDelta`; if they do not, the adapter will fail explicitly rather than poisoning Q-learning.
