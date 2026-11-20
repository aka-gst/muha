# FlyBox X v24.3 — gameplay rebuild

This build keeps the v24.3 learning core and REAL MaleCNS bundle, but replaces/reworks the gameplay layers requested after the field test.

## Major gameplay rebuilds

### Rhythm 4K — YOU vs FLY
- Two simultaneous 4-lane note highways.
- Both sides use the same beatmap and song timing.
- Human controls: D / F / J / K.
- The fly chooses lanes through FlyBox learning and is judged against the same notes.
- The fly's visible in-game skill begins at 0% for a fresh run and matures from actual judged notes.
- Combo, accuracy, score and hit feedback are shown separately for both competitors.

### Flight — real 3D race
- Replaced the old Audiosurf-like lane mode with a shared 3D course.
- Gates/checkpoints, obstacles, pickups, height, inertia and speed.
- Human and fly race on the same course at the same time.
- Human controls: WASD or arrow keys.
- The fly learns steering / vertical control / boost from checkpoint and collision rewards.
- Race simulation and fly learning do not start behind the start overlay; they begin when the game is activated.

### Doom — split-screen 1v1 deathmatch
- New shared arena with two live first-person viewports.
- Left: human player. Right: fly agent.
- Shared HP, positions, line of sight, hits, deaths and frag count.
- Human controls: WASD, arrows to turn, Space to shoot.
- The fly learns movement, turning, strafing and firing.
- Its displayed skill starts at 0% and matures from real movement/aim outcomes.
- The previous GZDoom/FreeDM files are preserved as source/runtime material, but the default mode is now the two-view FlyBox deathmatch.

## Other requested improvements

### 3D room
- Smoothed visual interpolation between learning decisions so the fly no longer visually teleports from action to action.
- Added more room geometry/furniture to make the space less empty.
- Existing model selector remains available; changing the visual model does not reset the learned state.

### Minecraft
- Added a real waypoint route based on the native player position.
- The agent receives progress reward for getting closer to the next checkpoint and a larger reward for reaching it.
- Added visible route/checkpoint status.
- Discouraged pointless block breaking when movement is the current useful behavior.

### Racing
- Added stuck detection and a recovery maneuver: reverse + steer toward the clearer side instead of repeatedly driving into the same wall.

### Trading
- Reworded the actions as `BUY — price will rise` and `SELL — price will fall`.
- Simplified the outcome text to profit/loss language.
- Technical side panels are collapsed by default and the normal learning panel is kept compact without its own scroll column.

### Robot
- Existing mode already contains a grid map, food, enemies, health/energy, attack and multiple levels; those mechanics are retained.

### Brain + Tetris
- Slower default agent speed (95 ms instead of the old very fast start).
- New `intelligence` control: lower values deliberately choose among weaker candidate placements; 100% chooses the best evaluated placement.
- Autopilot wording explicitly explains: ON = fly plays, OFF = human plays.

## Validation

- `npm test` — PASS
- `npm run preflight` — PASS
- `npm run test:cns` — PASS
- REAL MaleCNS — 211,577 neurons / 25,568,639 edges
- HTTP release checks — main UI, room, Rhythm, Flight, Doom, Minecraft adapter and new game scripts all return HTTP 200.
- Project path handling remains compatible with directories containing spaces.

## Environment limitation

A separate headless Chromium visual capture could not be used in this execution environment because localhost browser navigation is administratively blocked. Runtime/source checks, server HTTP checks, Node tests, preflight and REAL MaleCNS verification were run instead.
