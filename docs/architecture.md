# Architecture

**Proposed for the restart.** The authoritative server can advance without a browser. One process owns world order, one local database stores durable facts, isolated workers perform untrusted or slow work. Each browser receives the projection appropriate to its session. Keep the first build on one machine.

## Responsibilities

| Component | Input | Owns or returns | Must never expose |
| --- | --- | --- | --- |
| Simulation | Accepted intentions, scheduled events, external receipts | Time, terrain, contact, people, places, objects, capabilities and journal | Full state to residents or resident applications |
| Physics | Geometry, attachments, movement constraints and loads | Transforms, impulses and contacts to the simulation | Direct control by client or a resident process |
| Minds | Situated observations and limited personal recall | A bounded plan, speech, private note or choice to wait | Other contexts, raw reasoning, global maps, privileged tools |
| Devices | A physical lease or installed controller, current local signals | Bounded requests, operation receipts and screen state | Host sockets, credentials, server state, hidden island identifiers |
| Keeper and visitor | Separate authenticated sessions and streams | Human input and rendering of authorized projections | Keeper data through the visitor's senses |
| Services | Island-scoped identities, files and real requests | Revision, publication, use and service-specific data | Global search, external accounts or implied cross-island reach |

## Time and order

Use integer simulated milliseconds and metres. Give each scheduled event a stable sequence and a priority. Drain interrupts and invalidations, resolve simultaneous constraints together, apply accepted work and bodily effects, publish perceptions and then solicit new decisions. A predicted collision can interrupt a long trip. No actor gets extra time from a faster provider. Deterministically order identical inputs. Record resolved nondeterministic outcomes, including model outputs accepted as plans, instead of calling providers during recovery.

Separate elapsed wall time, simulation time and biological age. The initial calendar uses four days per year. A day is 86,400 simulation seconds. Weather can use a separate longer cycle. Model deadlines, computer jobs and spend limits use wall time. Advancing playback changes the rate of simulation, never an age directly.

A planned interval ends at the earliest consequential event. Before skipping an interval find the next possible arrival, contact, change in sight or hearing, choice, signal, hunger threshold, exposure, weather transition, crop, birth, death, fuel exhaustion or controller timer. Integrate bounded changes only until that point. Active mechanisms require fixed substeps. If a safe prediction is unavailable, compute the steps and lower achieved speed. Pause at unresolved dependencies. Do not represent a network failure as an inhabitant's silence.

## Commands and persistence

1. Send each actor a limited observation with a revision and locally meaningful handles. Include plausible ordinary operations without a mission. An intent carries an idempotency key, actor, cited observation, affected handles and versions, conditions, duration and stop rules. Validate current rights, reach and preconditions. A changed unrelated object need not invalidate every plan.
2. Resolve actual effects on state. Commit the resulting journal entries, materialized changes, resource reservations, queued events and outgoing work atomically. Give a causal parent to each derivative event when known. Witnesses are computed from the state at the time. Never fabricate a parent for an uncertain account.
3. A worker receives one bounded job with a unique operation ID and scope. Recheck the actor and target on return. A stale result cannot move a machine or speak for a dead person. An already completed external publication may remain an attributed fact. Resolve its receipt before attempting another write.
4. Store board version, seed and random stream positions, event cursor, physical topology and motion, suspended plans, people, family links, copies, claims, privileges, live timers, device memory and service volume references. Take versioned checkpoints at safe boundaries. A physics snapshot alone is insufficient. Preserve a previous valid checkpoint. On a failure stop advancing, restore the last consistent state and replay committed inputs. Reject incompatible state explicitly. Never silently start over.

## Night and morning

Sleep is an interval with interruptions. Personal memory can be condensed from events a person witnessed, with uncertainty and sources retained. A new day can bring work, a loan due or a need for food. No reset of holdings, firmware, permissions or commitments. Actual usage allowances roll over only on the configured real clock.

## Growing up

Lives, injuries and generations are part of event order. See [generations](generations.md) and [health](health.md). Death and coming of age are durable one-time transitions. Inheritance must survive a process restart.

## Minds and speech

The operator connects a supported cloud provider separately from the local game account. Permit only approved model/effort profiles. Issue one bounded request per meaningful choice. Schedule independent actors fairly with a per-actor limit and an aggregate cap. Validate completed structured outcomes, cancel stale work and hold the clock on a consequential timeout. A future local provider implements the same contract. No training in the first build.

A spoken event has a speaker, local position, audibility, duration, public surface, witnesses and time. Dialogue uses turns with room for interruption or silence. No broadcast reply storm. Speech synthesis renders a committed utterance only near the visitor. Never infer a second event from its own playback. Voice failure leaves accessible subtitles and text interaction. People can speak to one another without rendering audio.

## Previous implementation

The application removed in `d8fb08e` is preserved in its parent `945e610`. Its former architecture document is available there. The previous notes described four separate observations. One group died out on day 9, another had three births in four days, a group on physical land died of hunger by day 8, and a later short observation saw food production. Models, boards and code differed. These are warnings about what to observe, not evidence of causation or of the current system working.

Previous computer checks recorded repository creation and a push, but failures publishing and retrieving documents. Technical metadata, file dates and service banners could reveal details of the host. Treat these as design risks. Housing a real terminal behind a boundary does not guarantee that an intelligent resident cannot suspect artificiality. Report observed leaks honestly.
