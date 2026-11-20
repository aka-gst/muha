# v45 Self-Contained FlyBrain

- Bundles ClassiCube/Minecraft runtime and `static/default.zip` from the provided BrainOnly donor.
- Keeps only the environment/adapter; BrainOnly MaleCNS/Q decision machinery is not imported.
- ClassiCube is app-owned and overwritten by this release, so an older symlink cannot replace it.
- HexGL car racing is retired: not in canonical modes, not imported from legacy, and removed from the FlyBox install path on launch.
- ONE FlyBrain remains the only action learner.
- Browser storage uses a stable namespace and migrates the prior v44 ONE-FlyBrain state.
- Existing Jev/Lava/Core Agent Platform (AGO/EIE/CapaTrail) remains intact.
