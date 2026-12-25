# Architecture

**Implemented and watched in short local runs and drafts.** Sections below state the design. [What exists](#what-exists) lists the code, what has been observed and the known gaps. The authoritative server can advance without a browser. One process owns world order, one local database stores durable facts, isolated workers perform untrusted or slow work. Each browser receives the projection appropriate to its session. Keep the first build on one machine.

## Responsibilities

| Component | Input | Owns or returns | Must never expose |
| --- | --- | --- | --- |
| Simulation | Accepted intentions, scheduled events, external receipts | Time, terrain, contact, people, places, objects, capabilities and journal | Full state to residents or resident applications |
| Physics | Geometry, attachments, movement constraints and loads | Transforms, impulses and contacts to the simulation | Direct control by client or a resident process |
| Minds | Situated observations and limited personal recall | A bounded plan, speech, private note or choice to wait | Other contexts, raw reasoning, global maps, privileged tools |
| Devices | A physical lease or installed controller, current local signals | Bounded requests, operation receipts and screen state | Host sockets, credentials, server state, hidden island identifiers |
| Keeper and visitor | Separate authenticated sessions and streams | Human input and rendering of authorized projections | Keeper data through the visitor's senses |
| Other players | Their own accounts at a port of their own | The same as a visitor, and what the owner allowed them | The owner's sign-in, provider account, keys, files and limits |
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

The operator connects a supported cloud provider separately from the local game account. Permit only approved model/effort profiles. Issue one bounded request per meaningful choice. Schedule independent actors fairly with a per-actor limit and an aggregate cap. Validate completed structured outcomes and cancel stale work. The clock does not wait for a mind, see [decision 48](decisions.md#48-habits-carry-the-day-minds-decide-what-matters). Local models implement the same contract as the cloud. In a world without the part `wits`, moments that matter go to an approved cloud model first, see [decision 57](decisions.md#57-the-better-mind-takes-the-moments-that-matter). With it everybody thinks with the mind they were born with, see [decision 100](decisions.md#100-a-mind-is-given-at-birth). No training.

A spoken event has a speaker, local position, audibility, duration, public surface, witnesses and time. Dialogue uses turns with room for interruption or silence. No broadcast reply storm. Speech synthesis renders a committed utterance only near the visitor. Never infer a second event from its own playback. Voice failure leaves accessible subtitles and text interaction. People can speak to one another without rendering audio.

## Parts and closed forms

Larger parts of the engine have names, listed under [founding a world](operations.md#founding-a-world). A world keeps the parts it was founded with in its own record. [Eight parts](operations.md#parts-that-can-join-later) that lay nothing out can also be named in `later` and join a world with a history. They are read from its `config.json` at every start and not written into that record. Code asks for a part before it acts, so a world without it lives as before. The environment variables that also switch a part on are for trials only.

Land, old history, what lies under the ground and the countries of the dead are computed from the seed each time. Only changes are stored: a cut tree, a dug field, an opened chest, a broken door. Wild plants near people are lent to the world and given back some hours after everybody has left. The formula of each generator is closed under a number that is kept with the world. At every opening the height and water at the homes are compared with what was noted at founding. If they differ, or the number is unknown, the world refuses to open. The scripts that print the [fingerprints](operations.md#updating-a-world) belong to this rule.

## Programs inside the world

A wish that fixed effects cannot meet can be answered by a small program, written by an approved cloud mind. It is tried on a copy of the world in a process of its own before it is kept. It then runs in a sandbox without files or network, and only through a fixed list of calls. A run has 1.5 seconds of real time and bounds on calls, deeds, waiting tasks and things made. It cannot harm or turn anybody under thirteen, make households or children, or set thoughts and feelings. Removing a power ends what it had ahead. What has happened stays.

The same path serves [abilities given at sixteen](world.md#the-giving-at-sixteen) and small wishes of [God](world.md#what-god-gives). Without a cloud account a stock of ready ones is used.

## Abilities as modules

With the part `modules` an ability can be more than one program. It is data in a fixed form with an optional program of rules.

| Piece | What it holds |
| --- | --- |
| Being | Numbers of the body, hungers, what wounds it, sleep, ageing and what ends it |
| Acts | What somebody can do on purpose or out of habit, with reach, time, price and effect |
| Way of life, followers | Where and when such people live and sleep, and kinds that can come from them |
| Makes | Things, animals and plants of its own |
| Lore, quest, cures | Signs, tales, a way to find something, and what helps against it |
| Semblance | Body, own skeleton, movements, effects and sounds as data |
| Rules | Code that runs in the sandbox. One that hangs, throws or floods stops only itself |

**One generator.** Every source ends in the same form and the same way of being held, passed on and lost: God's words, the altar, a page, a thing, a dream, a teacher, a thief, somebody dying or chance. Small ones are written ahead by an approved cloud mind, or put together from ideas and prices without any model. Eight made by chance lie ready. Each was tried on a copy of the world first.

**The way of a wish.** A design of 12 to 24 lines, then five parts written one after another: body, acts, looks, world and rules. A trial follows of five days on a copy beside some two dozen people, with up to four rounds of mending and 40 minutes in all. The work goes on while the page is closed, one wish at a time for each owner. Design and draft outlast a restart.

**The semblance** is never run as code. The server checks it, a page asks for it by key and builds it. A faulty or missing piece is left out and shows the plain body. The person under it stays the same record with the same memories.

**The bounds** are checked in one place for every module, whatever it says: nobody under thirteen, nobody with child, and no visitor or player without their own yes.

## Other players

`server/players.ts` keeps accounts, rights and reports apart from the owner's sign-in, and `server/door.ts` listens on a port of its own with a short list of addresses. Listening beyond this computer needs an https address and a certificate or a tunnel, and is chosen in the terminal only. A player's voice is passed on to those within hearing and not kept. See [decision 97](decisions.md#97-other-people-may-come-in-person).

## What exists

| Part | Code | Notes |
| --- | --- | --- |
| Contracts | `shared/` | Units, scene, Keeper API, minds, languages and devices. Both sides import these types |
| World | `server/` | `sim.ts` orders time, `verbs.ts` and `craft.ts` hold every possible action, `routine.ts` the habits of an ordinary day, `ties.ts` how people feel about one another, `soul.ts` temper, longing and moods, `tongues.ts` how languages are learned, `crossing.ts` journeys over the water, `powers.ts` and `wish.ts` what a visitor's body can do, `company.ts` games and shared moments, `nature.ts` weather, growth, fire and the old guardians, `animals.ts` the animals, `life.ts` bodies and families, `physics.ts` the Jolt world, `state.ts` the SQLite store |
| Workbench | `shared/cuts.ts`, `shared/strokes.ts`, `server/cutting.ts`, `server/cutting-worker.ts`, `server/shaping.ts` | Shapes that programs cut out of real pieces. A list is reckoned in a worker beside the world and then applied step by step |
| Endless land | `shared/wide.ts`, `server/land.ts`, `server/far.ts`, `server/roam.ts` | The formula, its stored mark, and travel over distance. `server/board/peoples.ts` places the homes and `server/realm.ts` a realm |
| Peoples and minds at birth | `shared/races.ts`, `server/peoples.ts`, `shared/wits.ts`, `server/wits.ts`, `server/thinking.ts` | Tendencies, the kind of mind and care, and the count of what thoughts cost |
| Old age and places below | `server/oldage.ts`, `server/oldtimes.ts`, `shared/deeps.ts`, `server/deeps.ts`, `shared/beasts.ts`, `server/monsters.ts` | History and finds, levels and gates, creatures |
| Society | `server/estate.ts`, `server/bonds.ts`, `server/crown.ts`, `server/rank.ts`, `server/rights.ts`, `server/seats.ts` | Property, service, rule and laws |
| Skill and building | `server/mastery.ts`, `server/forms.ts`, `server/knights.ts`, `server/plans.ts`, `server/works.ts` | Depth of skill, techniques, orders, great works |
| Digging | `shared/delve.ts`, `server/delve.ts`, `server/under.ts` | Cellars, mines and passages in the space below |
| Buildings by own plans | `shared/house.ts`, `shared/drafting.ts`, `server/rooms.ts` | From words to rooms, and what becomes of them |
| Exchange | `shared/money.ts`, `server/worth.ts`, `server/goods.ts`, `server/barter.ts`, `server/mint.ts` | What a thing is worth to one person, bargains, struck pieces |
| Memory | `server/fading.ts`, `server/remember.ts`, `server/kith.ts`, `server/memory.ts` | Strength, the night, people met. See [memory](memory.md) |
| Looks | `shared/looks.ts`, `server/looks.ts` | What an eye can tell, and who is taken for whom |
| Music and sounds | `shared/music.ts`, `server/music.ts`, `client/src/audio/` | Tunes of the world, and every sound of the page |
| Powers | `server/programs.ts`, `server/sandbox.ts`, `server/rehearsal.ts`, `server/rite.ts`, `server/boons.ts` | Powers with a program and the giving at sixteen |
| Strange bodies and finds | `shared/strange.ts`, `server/natures.ts`, `server/nature-ways.ts`, `server/finds.ts`, `server/unthought.ts`, `server/shelf.ts` | Changed bodies, the ways an ability comes, what lies ready |
| Modules and God's gifts | `shared/module.ts`, `shared/semblance.ts`, `shared/grant.ts`, `server/generator.ts`, `server/modules.ts`, `server/module-*.ts`, `server/grant.ts`, `server/grant-ask.ts` | The form, writing, trial and life of a module, and the shelf |
| God and the dead | `server/divine.ts`, `server/prayers.ts`, `server/beyond.ts`, `server/weigh.ts` | Both only in worlds founded with those parts |
| Other players | `server/players.ts`, `server/comings.ts`, `server/door.ts`, `server/voices.ts` | Accounts, coming and leaving, the second port, voices passed on |
| Projections | `server/keeper.ts`, `server/stream.ts`, `server/perception.ts` | Separate views for the Keeper, the visitor and each resident |
| Minds | `minds/` | Prompt assembly, recall, the local route through Ollama in `local/`, provider sign-in, language engine, local voices, dictation in `listen/`, the optional paid live voice in `live/` (tried only against a local stand-in) |
| Devices | `devices/` | Four container images, the desk session, code host, applications and controller programs. See its [README](../devices/README.md) |
| Page | `client/` | Babylon.js scene, sounds and the panels of the Keeper and of God. `src/people/preview.ts` is the stage for an appearance that nobody has yet |
| Commands | `ops/` | Start, stop, status and several worlds in `centoria.ts`, the door, the realm, the comparison the four fingerprint scripts, and a check that a trial knows every part |

Resident requests contain that person's own observation, memories and possible actions. The provider layer asks for a structured reply and turns off provider-side storage.

Known gaps:

- Physics covers loose objects, joints, motors and floating assemblies. People move along planned routes and are not rigid bodies.
- Water, heat and wind use coarse rules. There is no fluid simulation.
- A loose worked piece in a heap collides as one plain hull. A fastened one follows its cut shape within a limit of 32 lumps.
- Replaying the journal from the beginning is not possible. Recovery uses the last commit and the kept checkpoints.
- Spoken input needs macOS and, for each language, a dictation model that the system may still have to download. Google Chrome's own recognition (`client/src/audio/chrome.ts`) needs neither, but sends each spoken sentence to Google, so only a click in that window turns it on. Typing always works.
- Small local models misread a crowded moment, repeat themselves and rarely write a working program. A person at a computer borrows the largest local model.
- With 160 to 220 people the fastest pace fell to roughly one to three days a minute on the computer it was tried on.
- Phones and tablets were tried at the door for players only in simulated Safari, and Firefox only in a test browser. A real second device and a real microphone have not been tried.
- The picture with more than a hundred people in one view has not been measured.
- Strong cloud minds have written a few whole modules. Part of what they plan is not carried out by their code. It is struck and shown to the owner.
- Sounds were measured and not judged by ear.
- When time runs fast there are few decisions per life. Habits fill the rest, and most plans of a year at the fastest pace are ordinary ones.

### Observed in short runs

On 2026-12-23, on one computer with 18 cores and 64 GB of memory, in scratch worlds with thirty people. These are checks of the machinery, not results about societies.

| Run | What happened |
| --- | --- |
| Sixty days by habit alone at the fastest pace, wishes for children granted by the test | About 17,000 times normal speed. Food lasted, animals bred and died, children grew up. One child died of thirst behind a locked door, which was a fault and is fixed |
| Fifty-nine days after that fix | Five births, one death of old age and a burial by the neighbours the same evening |
| Nine days at a day per minute with two local models | About 0.4 decisions per second. People set themselves aims of their own |
| Normal pace with a visitor | A question in Russian was answered in the tongue of the island. After the visitor had left and come back, somebody repeated what the visitor had promised |
| Offers of a child put to six people by the test | Those who wished for one themselves often agreed, the others refused or put it off |
| Single steps given to people by the test, with no mind deciding | An agreed child was expected, born and named. A private group was founded, a second person joined, and a third did not know of it. Gifts of air, heat, bond and echo worked. An application was published and opened by somebody else. Firmware installed on a board lit a lamp |
| Somebody set down on the empty forest land by the test | The first settler died of thirst beside a spring they did not look for, which was a fault and is fixed. After that one stayed alive for six days by habit, raised a hut there over six days and had it as a home |
| Three seeds of the two-village board, sixty years each, habit alone without a model | 23 to 57 trips to empty land, two or three of the three lands settled by two to six people, homes built there, only deaths of old age on them. No children lived there in year sixty, in earlier versions some did |
| Fifty-two years at the fastest pace with two local models, two villages of nineteen, 2026-12-24 | Everybody died. Habit counted spoiled food as a full larder, so nobody gathered any, and with a thought per person every few weeks nobody was born. Both were faults, see [decision 62](decisions.md#62-feelings-act-when-there-is-no-time-to-think) |
| Seventy-one years at the fastest pace with two local models, two villages of nineteen, 2026-12-24 | After the rules of decisions 62 and 63 nobody starved, and children outnumbered the dead. Almost every offer was made and answered by feeling, one by a mind. No person was struck or shot by another, only animals. Logs being sawed leaped up to three metres and hurt people about once a day, one died. That was a fault and is fixed |
| An aim given to one person at a real desk by the test, every step chosen by a local model, 2026-12-24 | Before decision 64 the aim was ignored in sixteen of sixteen choices. After it, within minutes each, one person wrote and sent a letter, one asked a question in the square, one wrote and published a page, and one wrote a program for a board and put it there after several refused attempts. Another attempt at the board was given up. The test gave the aim, so this shows ability and not inclination |
| Waving at a resident at normal pace with two local models | They waved back at once. Repeated waves used to cancel their thought each time, which is fixed. A question in Russian was answered in about 14 seconds |

Later on 2026-12-24 the named parts were tried on drafts: copies and newly founded worlds in scratch directories, mostly by habit and without cloud minds. They show that the machinery works and what habit does with it.

| Draft | What happened |
| --- | --- |
| Worlds on endless land with all parts, for some years at the fastest pace | People died of old age, illness, creatures and weapons, and children were born. Earlier versions also killed people by thirst or hunger behind rivers, in gullies, walled in by a building or far from home as children. These were faults and were corrected |
| Great works by habit | One people began a small castle by themselves and finished it in about eighteen days |
| The countries of the dead | Followed for up to 21.5 years |
| Powers with programs | Tried with programs written in place of the cloud mind |
| Pieces shaped by program at the workbench | Cut, tried and stopped on drafts. No use by a resident of their own accord is recorded |
| Other players | Several browsers on one computer |
| Minds at birth | Tried against a stand-in for the provider, without a cloud request |

On 2026-12-25 the parts that can join later were tried in the same way.

| Draft | What happened |
| --- | --- |
| Digging | Proven by steps and in a small world |
| Buildings by own plans | A free run of 42 years |
| Exchange | Sixty years in a reduced driver. In some places one kind of thing came to be taken by nearly everybody. Single steps on the full engine |
| Memory, looks, music | Checked on copies of a world with a history |
| Abilities at the altar | Three worlds of 27 to 32 years, before the generator served the altar |
| Changed bodies | Followed over sixty years on copies |
| Places below and creatures | Two worlds of sixty years |
| Modules | Lived for days on copies. The altar was tried with 21 rites and 72 people |

### Observed in a living world

A world on endless land with all parts has been running with cloud minds of all four kinds. What can be said so far without looking into anybody's life:

- Answers came from all four kinds of mind, and the allowance was spent evenly.
- All eight parts that can join later were switched on one after another, and life went on.
- A real cloud mind wrote programs for wishes of God. They were given and took effect.
- Computers were used little. People opened pages and wrote posts. No program, application or programmed machine of a resident's own accord had appeared when this was written.

This covers a short real time. It says nothing about generations.

The rows about single steps, somebody set down and waving show that the machinery works. They do not show that anybody chose it. Since then residents of their own accord have offered and agreed to share a household, sat down at computers and founded a group. On drafts with local minds letters, posts and pages also arose by themselves. No vessel and no installed program of a resident's own accord has been observed so far. Settlements arose from habit in test runs, not yet from a decision of a mind.

## Previous implementation

The application removed in `d8fb08e` is preserved in its parent `945e610`. Its former architecture document is available there. The previous notes described four separate observations. One group died out on day 9, another had three births in four days, a group on physical land died of hunger by day 8, and a later short observation saw food production. Models, boards and code differed. These are warnings about what to observe, not evidence of causation or of the current system working.

Previous computer checks recorded repository creation and a push, but failures publishing and retrieving documents. Technical metadata, file dates and service banners could reveal details of the host. Treat these as design risks. Housing a real terminal behind a boundary does not guarantee that an intelligent resident cannot suspect artificiality. Report observed leaks honestly.
