# v48 · Folder Auto-Adapt + Fly Sensorium

## Purpose

v48 advances two goals without adding a second brain:

1. A local HTML game folder should be connectable with minimal manual work.
2. ONE FlyBrain must remain the only default decision/learning policy.

## Folder → game → ONE FlyBrain

When the user selects a folder, Brain now:

- finds likely entrypoints (`index.html`, `play*.html`, `game*.html`, etc.);
- scans a bounded amount of local HTML/JS/TS source;
- infers common keyboard actions;
- detects measurable outcome hints such as score/points/lines/lives/health/level/progress;
- flags obvious autoplay/solver-like source markers for review;
- creates an auto-adapter profile with confidence and `learningReady`;
- injects the local adapter when the game is served through FlyBox.

If a reliable reward signal is not found, the UI says `REWARD NOT PROVEN`; the generic adapter does not train ONE FlyBrain from mere screen motion.

Games can become first-class environments by defining `window.FlyBoxBridge` (`actions`, `observe`, `act`, `evaluate`, `reset`). The bridge may expose the world but never selects the action for FlyBrain.

## New app-owned tasks

### Sensorium

A lightweight fly environment inspired by useful sensory modalities in the supplied FlyGym source:

- 7 visual obstacle rays;
- left/right/center olfaction;
- contact signal;
- rough-terrain signal;
- energy;
- primitive locomotion actions.

Food coordinates are not exposed in the observation.

### Odor Conditioning

A controlled learning benchmark inspired by the supplied connectome-learning experiment. One odor identity is punished by the environment; ONE FlyBrain is not told the answer. A release test trains a fresh FlyBrain and requires the frozen learned policy to choose the safe odor substantially above chance.

### Two Fly Competition

The ONE FlyBrain agent competes with a noisy environment-controlled rival for food. The rival is part of the environment, not a second policy controlling our fly.

## Command Center

The first tab now explains its purpose with concrete executor examples:

- FlyBox: teach the fly a game, then prove ZERO vs LEARNED;
- Lava: approved external action with verification;
- Coding: task contract → code evidence → verified memory.

Project Brain remains the control plane. Jev routes. AGO gates. Executors act. QA/EIE verify. Memory stores verified results.

## Research harvest boundary

The supplied FlyGym, fly-connectome-learning, fly-brain-minecraft and Fly64 sources were studied as references. v48 does not import their connectome policy, reflex controller, pretrained weights, Mario assets, or Minecraft neural readout. ONE FlyBrain remains the default strategy learner.

See `FLY_RESEARCH_HARVEST_v48.md`.

## Verification

Required release gates include:

- folder auto-discovery parser;
- actual HTTP register-path → injected auto-adapter flow;
- new environment contract tests;
- ONE FlyBrain odor-conditioning learning proof;
- existing FlyBrain persistence/evaluation tests;
- AGO/EIE/CapaTrail upstream suites;
- Workbench and HTTP core gates;
- release sanitation.
