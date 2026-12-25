# How software affects matter

A program can calculate, communicate, manufacture or control. Its author cannot mint an object by describing it. The server handles actual inputs and effects. Ordinary tools remain available without writing code.

## Five independent relationships

| Relationship | Example | What happens when it breaks |
| --- | --- | --- |
| Mechanical | Motor fixed to timber, shaft in a bearing | The motor may still spin but no longer drives the frame |
| Power | Battery, switch, generator, wire | Current-dependent outputs stop, motion retains inertia |
| Signal | Sensor connected to a numbered input | The input reports disconnection, never a made-up zero |
| Software | A specific firmware revision installed on one controller | A replacement changes this device alone |
| Custody | Someone can carry, inspect or rewire a nearby item | Their account does not become the previous owner's account |

## Manufacturing and autonomy

A person places a real piece in a workbench and grants one bounded operation. Permit measurement, choosing a supported cut, stopping and observing the result. Validate seat generation, explicit grant, fixture, part version, energy, reach and operation ID. Manual and programmed cuts use identical material rules. Record offcuts, dust and the new shapes. A closed application cannot continue commanding the bench. More complex shapes follow the rules of [the workbench](#the-workbench).

A separate operation writes a selected source revision to a physically connected board. Store the installed artifact, fingerprint and platform version. A later repository edit has no effect until a new installation. A controller has ports, finite memory, local simulation time, an energy reserve or supply and a current wiring revision. It can keep working after the author leaves or dies. It has no inherited workstation authority.

Wake on power, input change, timer, restart or installation. Each invocation receives only connected inputs, saved memory and the clock. Return bounded outputs, a future wake-up and a finite state update. Validate the wiring revision at commit. Unplugged or stale outputs cannot act on another circuit. Traps and timeouts de-energize outputs. Save charge, timers and controller memory across restarts. Use a separate constrained process, bounded computation and a hard wall-clock fuse. No host APIs or model calls per update.

A program for a board is plain JavaScript. It reads `in1` to `in4` and sets `out1` to `out4`, each from 0 to 1, and may keep values in `memory`. A program that wants to choose its next wake-up defines `wake(ctx)` instead. The board tries a new program twice before accepting it and says in words what it could not run.

Controllers are not the only software that acts on matter. In worlds with the part `programs` a [power](architecture.md#programs-inside-the-world) can carry a program too, and an [ability can be a module](architecture.md#abilities-as-modules) with things and animals of its own. Both have a sandbox and limits of their own and never run on a board. Machines of the [lost age](world.md#a-lost-age) follow fixed rules of the engine and carry no program that anybody could read.

## The workbench

This is implemented and was checked on drafts. No use by a resident of their own accord is recorded.

Somebody at the desk fixes a piece to the bench, allows a number of operations and runs a file with a list of them. Six operations combine freely: a cut, a milled hole or pocket, an outline, turning, hollowing, and engraving of lines or text. They only take matter away. The piece, its offcuts and its chips together weigh what the piece weighed before, and what comes off lies beside the bench.

| Bound | Value |
| --- | --- |
| Reach from the middle of the bench | 1 m along and 0.4 m across, 0.12 m deep, 0.3 m into a hollow |
| One list, one permission | 40 operations each |
| One piece | 48 cuts, up to 160 corners in an outline, collision with at most 32 lumps |
| Materials | Wood, plastic, leather, clay, copper and bronze. Not iron or stone |
| Power | 750 W. The energy is reckoned and sets the time. No battery is drained |

In the shell of the desk, `bench read` measures the piece, `bench try FILE` says what a list would do, `bench run FILE` does it and `bench stop` ends it. Each operation takes world time and holds once it is through. If the person leaves the desk or the server restarts, the list stops and finished operations stay. The same file can be run again and skips what is already done.

A file that was run becomes a project with an author, its source and where it came from, such as a published page or the code host. Others who run it count as users, and the piece records who made it with which program. A shaft turns in a bored hole and teeth push teeth through their shape alone. Nothing recognises a gear or a wheel. In a world with the part `music` a piece bored out at the bench can be blown like a flute and sounds by its length, width and material. A program on a board can play a line of notes through a box with a speaker that is wired to it.

## Physical response

Use a rigid body for each independent moving part or rigid compound. Recompute mass and centre after material changes. Solve hinges, limited torque motors, friction, attached loads and failures at the physical mount. Sample local water height and motion, displaced volume, distributed lift, drag and net torque. Account for wet cargo. Apply propulsion at the location of a driven submerged surface according to its orientation, relative flow, power and medium. A bare spinning shaft provides no automatic thrust. No hull classification or recipe recognition.

Bound delivered electrical work by stored or generated energy and elapsed simulated time. Generation loads the driving shaft. Losses prevent perpetual self-charging. Light has range, occlusion, weather and background illumination. A photosensor reports local intensity only. Signals do not form a global network. A hot object, moving assembly or energized apparatus participates in the same [health rules](health.md) as any other source.

Start with a small inventory of blank boards, batteries, generator, wires, switch, lamp, light sensor, compass, shaft motor, positioning actuator and ordinary fasteners. Give technical limits and observable operations, no worked examples. A successful result is a program that changes a connected part and leaves a physical consequence someone else can encounter.
