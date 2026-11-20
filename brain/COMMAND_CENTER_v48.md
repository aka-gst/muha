# Command Center v48

Project Brain is the control plane, not a second agent brain.

Flow:

1. User gives a goal.
2. Brain stores task state, constraints and evidence requirements.
3. Jev selects an executor or abstains.
4. AGO enforces the bounded task graph and approvals.
5. Executor acts: FlyBox, Lava, Coding Agent or Human.
6. QA/EIE verify the result.
7. Only verified facts are stored in Brain memory.

## How FlyBox fits

Example goal: `Teach the fly this HTML game.`

Brain -> Jev -> FlyBox executor -> folder auto-discovery -> ONE FlyBrain training -> ZERO/LEARNED evaluation -> EIE evidence -> verified skill memory.

FlyBox is therefore not separate from the Command Center. It is one executor with a measurable learning lifecycle.
