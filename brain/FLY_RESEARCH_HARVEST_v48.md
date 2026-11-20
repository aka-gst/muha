# Fly research harvest v48

This release studied the user-provided source archives as design references. No external connectome policy or pretrained control weights are used by ONE FlyBrain.

## FlyGym / NeuroMechFly v2

Observed in the supplied source:

- Apache-2.0 project;
- biomechanical fly model;
- compound-eye vision;
- olfaction;
- mechanosensory feedback;
- locomotion over complex terrain;
- hierarchical brain/VNC control interfaces;
- browser WebAssembly slalom application exists, but its generated assets/vendor bundle are not fully stored in the git archive.

v48 does **not** bundle FlyGym or MuJoCo. Instead it adds a lightweight app-owned `Sensorium` task that exposes the modalities useful to our ONE FlyBrain: visual obstacle rays, left/right odor, contact, terrain difficulty and energy.

## fly-connectome-learning

Observed in the supplied source:

- MIT code; connectome data credited CC BY 4.0;
- a controlled odor-conditioning experiment;
- reward-dependent change in odor choice;
- explicit negative/control conditions;
- the README also explains why a whole-brain LIF attempt did not give separable odor representations in that experiment.

v48 does **not** copy its connectome learner. We use the experimental idea as a benchmark: `Odor Conditioning` gives ONE FlyBrain two odor identities, one punished by the environment, and checks whether behavior changes from reward alone.

## fly-brain-minecraft

Observed in the supplied source:

- MIT code, CC BY 4.0 connectome data;
- detailed separation between emergent readouts and hand-built reflex/state-machine scaffolding.

We do not import those motor/readout policies. This is used as a design lesson: UI/evidence must say what is learned versus what is environment scaffolding.

## fly-main / Fly64

The supplied archive demonstrates a Mario 64 experiment whose README explicitly states that its neural-to-control mapping is engineered and that it is not a trained Mario player.

We do not bundle Mario assets or its connectome controller. v48 instead improves the local HTML-folder adapter so a user-owned/legal browser platformer or Mario-like game can be connected to ONE FlyBrain through the same environment contract.

## New app-owned tasks in v48

- **Sensorium** — vision + olfaction + contact + rough terrain + energy.
- **Odor Conditioning** — reward-driven avoidance benchmark.
- **Two Fly Competition** — our fly competes with an environment-controlled rival for food.

All three expose primitive actions and outcomes only. Strategy is ONE FlyBrain.
