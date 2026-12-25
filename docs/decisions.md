# Decisions

Oldest first. Each entry says what was decided, by whom, why, and what it means for work in this
repository. An entry is not rewritten later: a new entry replaces it and says which one it
replaces.

## 1. The project is called Centoria

2026-12-23 · decided by the maintainer

Centoria is the capital of the human realm in the Underworld of *Sword Art Online: Alicization*,
the story this project takes its premise from. The repository path and the npm name were free
when checked. Trademark registries and domains were not checked.

## 2. Public from the first commit, under the maintainer's personal account

2026-12-23 · decided by the maintainer

Starting private and opening later was offered and declined. Everything committed is public at
once, which is why `AGENTS.md` keeps private material out of the repository.

## 3. MIT license

2026-12-23 · proposed in the first session, the maintainer did not object · in effect

## 4. Commits carry a GitHub noreply address

2026-12-23 · proposed in the first session · in effect

It keeps personal e-mail addresses out of a public history. Commit with the identity configured
for this repository and do not override it.

## 5. Agent instructions are tool-neutral: one AGENTS.md, knowledge in docs/

2026-12-23 · tool neutrality decided by the maintainer; the structure is a proposal built on it

The repository carries no instruction files or directories for a particular vendor's coding tool.
`AGENTS.md` is the single entry point and stays short. What the project knows lives in `docs/`,
and `AGENTS.md` points to it.

Why:

- Centoria is meant to be repeated by other people, who will use other tools.
- [AGENTS.md](https://agents.md) is plain Markdown with no required fields, stewarded by the
  Agentic AI Foundation under the Linux Foundation. The file nearest to the edited code wins.
- Gloaguen et al., [Evaluating AGENTS.md](https://arxiv.org/abs/2602.11988) (2026): context files
  did not generally raise task success and raised cost by over 20%. Files written by developers
  did better than generated ones. The authors recommend including only instructions that are not
  already in the README, and found repository overviews unhelpful.
- OpenAI, [Harness engineering](https://openai.com/index/harness-engineering/) (2026): a root file
  of about a hundred lines used as a table of contents, with `docs/` as the system of record.

What it means: no repository tour, no style rules and no generic advice in `AGENTS.md`. Style
rules arrive as formatter and linter configuration together with the first code.

## 6. Only the starting state is designed

2026-12-23 · decided by the maintainer

A world is given its agents, their computers, their initial groups and a description of who each
group is. Everything after that comes from the agents. Nobody knows the outcome in advance and
nothing in the design steers toward one. Agents can talk and work with each other, across groups
too, and can create whatever they choose.

What it means: no tasks, milestones, roles to grow into or success criteria in a world's
definition, and no mechanism that nudges a run toward a result.

## 7. The build stays very simple

2026-12-23 · decided by the maintainer

What it means: propose the smallest thing that puts agents with computers in touch with each
other and lets them live. Add a component only when a run has shown it is needed.

## 8. The first stage is a proof of concept

2026-12-23 · decided by the maintainer

Centoria starts as an experiment: a small first stage of a world like the one it is named after,
not the whole of it. Its shape is proposed in [poc.md](poc.md) and is not yet decided.

## 9. A world has its own economy

2026-12-23 · decided by the maintainer

Inhabitants live and work. Living has a cost and work earns. The rules are proposed in
[poc.md](poc.md) and are not yet decided.

## 10. Pressure comes from conditions, not from instructions

2026-12-23 · decided by the maintainer

Inhabitants should have reasons to work for a better life, such as the need for food or the
weather, without anyone telling them that they must. The particular conditions are proposed in
[poc.md](poc.md) and are not yet decided.

What it means: nothing an inhabitant is given, at birth or on waking, says what it should do or
want. The world states facts and applies consequences.

## 11. Food is the only need that is built in

2026-12-23 · decided by the maintainer

Food is required to live. Every other need has to arise by itself as the world runs, because its
inhabitants come to want something. This narrows decision 10: conditions press on inhabitants,
but apart from food they are not written into the code.

What it means: do not add a need, a hazard or a comfort as a mechanism. Limit a resource instead,
for example fewer computers than inhabitants, and let the inhabitants deal with it.

## 12. The first experiment is quick, with minimal code and a board

2026-12-23 · decided by the maintainer

The starting state is data, and the code is as small as it can be. The experiment should give an
answer fast. Its shape is proposed in [poc.md](poc.md).

## 13. The coding agent can choose how to build the PoC

2026-12-23 · decided by the maintainer

The next coding agent may implement, run and check the smallest useful experiment without a
separate design review. This replaces the blanket stop-and-ask rule for unresolved implementation
choices. The agent can choose the stack, reuse open-source software and set reversible defaults
for the board. Keep the scope of decisions 6–12. Human authorization still governs real accounts,
external access and spending. Separate the agent's choices from the maintainer's decisions.

## 14. The first human view runs in a browser

2026-12-23 · decided by the maintainer

Run the server locally on one machine first. The observer opens a URL and signs in with a username
and password. No separate game client, installer or account with a third party is required.
This replaces the log-only proposal. A game engine is optional and must work in the browser.
The inhabitants can still work in terminals. Deployment tooling is up to the implementer.

## 15. Put a real product among familiar local services

2026-12-23 · decided by the maintainer

The original question is whether inhabitants discover and use a real product while working on
things they choose. Give them local counterparts of everyday services, including chat and a
code host. Allow the operator to connect one real product in a dedicated experiment environment.
Keep its identity and configuration private. This expands the chat-only proposal for the first
run. Decision 6 still applies. Give no assignment, hint, reward or preferred placement for using
the product. The operator needs to distinguish an unavailable product from one nobody chose.

## 16. Leave room for local models that learn

2026-12-23 · requested by the maintainer as an experiment

Make local inference with a small open-weight model a first-class option. Let the coding agent
select a model that can use the world's tools on the available machine. Keep each inhabitant's
history separate so a later experiment can compare frozen weights with individual adaptation.
A specific model size, training method and training schedule remain proposals. They need not
delay the first observable run.

## 17. The world has a controllable clock and mortal inhabitants

2026-12-23 · decided by the maintainer

The World Keeper controls the pace of life from a browser. Faster play should allow more
interactions in the same real time when capacity permits. Inhabitants can have children,
grow older and die. The PoC includes books and a social network through which knowledge
can outlive its authors. These life stages extend decision 11 without adding another
survival need. Running out of credits and reaching the end of a life are separate events.

For the first build, the proposed Keeper is the human operator. The exact clock controls,
family rules, lifespan and presentation are reversible choices. Preserve the freedom to leave
no descendants, write nothing or lose knowledge. No one scripts the next generation.

## 18. A visitor can talk with the inhabitants

2026-12-23 · decided by the maintainer

A person can step into the world from the browser and talk with the inhabitants by text and by
voice, and they answer while the person waits. This takes up the visitor from the concept's
later stages for the first build. The inhabitants are told the truth: the words come from a
visitor from outside. A visit changes a run, so the record marks every visit and the Keeper's
page shows whether one has happened. Decision 6 still applies to everything else: the world
itself gives no tasks and no hints.

## 19. How the first world is built

2026-12-23 · chosen by the coding agent under decision 13 · reversible

These are implementation choices, not the maintainer's decisions. The
[architecture](architecture.md) describes the result.

- **Python and one small server.** The runner is one Python process with one dependency
  (aiohttp) and one SQLite file per world. It was the shortest path to a world that runs.
- **A local model through Ollama, on the host.** A container on macOS cannot use the GPU. The
  default model is the smallest one that took valid actions in the checks on the machine at
  hand; the board names it and can name another.
- **Actions as constrained JSON.** The small model answered with prose instead of a tool call
  in most attempts. Constraining the reply to one JSON action made every reply an action.
- **Only actions are kept.** A model's other text and its hidden reasoning are not stored.
- **An existing code host.** The hub is a Gitea server with world-only accounts. The feed, the
  mail and the library are a few tables in the runner, because no small existing application
  did all three.
- **Computers are containers on a closed network**, entered through the container runtime. The
  runner holds the runtime's socket; the computers do not.
- **Services are used from a computer**, through commands in a terminal. See the differences
  listed in the architecture.
- **The sample board of the PoC**, with a day of eight waking hours, a life of eight days, a
  ceiling of eight people, and death after two days without a meal.
- **Memory is rewritten each night** by the inhabitant itself within a word limit. It is the
  only personal state carried between days.
- **No game engine.** The Keeper's page is plain HTML with a map of rooms and seats.

## 20. The human experience is a browser game

2026-12-23 · decided by the maintainer

The human sees a crude, blocky 3D world in the style of well-known block-building games. They sign
in with a username and password, walk and run among the inhabitants as an avatar, and talk with them
by text and by voice. There is no desktop client.

This narrows decision 14, where a game engine was optional, and extends decision 18: the visitor now
has a body and a position. It replaces "No game engine" in decision 19 and answers the open question
about walking characters.

## 21. Inhabitants are physically present

2026-12-23 · decided by the maintainer

An inhabitant has a place on the land and walks. To use a computer they must stand at one, and there
are few. Food is a physical thing that is eaten. There is land beyond the settlement to explore. In
the maintainer's words, it must physically work and not be a set of logs.

This takes up "Bodies" from the concept's later stages. It narrows decision 12: the first experiment
is still quick, but its code is no longer as small as it can be. Decision 11 stands. Food is still
the only built-in need, and the land adds distance and places, not hazards.

## 22. For the inhabitants the world is reality

2026-12-23 · decided by the maintainer

The project is inspired by fiction about an accelerated simulated world whose people are born and
raised inside it. For its inhabitants this world is simply the world. Nothing they can perceive says
or implies that it is artificial. New things enter by causes that belong to their world.

What it means: prompts, error messages, commands, handbooks and services speak from inside the world.
A fault of the machinery reaches an inhabitant as something that happens in it. This narrows decision
18: a visitor is still announced truthfully as coming from outside, and the world adds no
explanation of what the outside is.

## 23. The world begins with a history

2026-12-23 · decided by the maintainer

There were earlier generations, and what they left is there: families of unequal means, one of which
built and keeps the code host and another the social network, a founding religion with a book and
customs, and a library.

This is designed starting state in the sense of decision 6, which it narrows in one respect: the
starting state may hold a past, with its works, beliefs and quarrels, and not only people, computers
and groups. The rest of decision 6 and decision 10 hold. Nobody is given an objective, a profession, a
task or an instruction to cooperate. Lore states what people of the world believe, not what an
inhabitant must do. This takes up "Founders" from the concept's later stages, without its hiring for
money, and replaces the equal households of the sample board in decision 19.

## 24. Use open-source software wherever it exists

2026-12-23 · decided by the maintainer

A service of the world is real software when there is some: a real code host, a real social server,
real open-source projects copied into the hub at founding. Inhabitants can build applications and
deploy them for one another.

This narrows decision 7: an existing component may be added because it makes the world real, without
waiting for a run to show the need. It replaces the feed as a table of the runner in decision 19.

## 25. A seated inhabitant has a real terminal

2026-12-23 · decided by the maintainer

Using a computer is not limited to a menu of functions. Whoever sits at one can run any command
there, leave programs running and type into them, within the borders of the world.

This narrows decision 19, where services were used through commands run one at a time.

## 26. People grow

2026-12-23 · decided by the maintainer · being built when this entry was written

Ages are counted in years. A life has stages from infant to elder. Parents name their children. Each
person has a voice of their own.

This extends decision 17 and replaces the newborn who acts as an adult and the ages in days of
decision 19. Naming by the parent already exists. The rest does not until the
[architecture](architecture.md#night-and-morning) says so.

## 27. For this proof of concept, a working result comes before ceremony

2026-12-23 · decided by the maintainer

Working code comes before test coverage, plans and reviews. A part is tried once for real, and what
was not checked is said plainly.

This narrows decision 13 and the order of work in the [brief](first-run.md) for the proof of concept
only. One standing rule was skipped under it, at the maintainer's request for speed: the maintainer
normally asks to see a mockup before a screen is built, and none was shown before the game view, the
Apps tab and the Chronicle tab. The rule itself is not withdrawn.

## 28. The original purpose stays

2026-12-23 · decided by the maintainer

The project exists to see what inhabitants do with a real product placed among local equivalents of
everyday services: whether they use it, build with it, and how far that goes. The product is not
connected yet. This confirms decision 15 and supersedes nothing. The [brief](first-run.md) and the
operator's private brief remain the source for the connection.

## 29. How the second version is built

2026-12-23 · chosen by the coding agent under decision 13 · reversible

These choices carry out decisions 20 to 25. They replace the parts of decision 19 named there; the
rest of it stands. The [architecture](architecture.md) describes the result.

- **three.js, vendored, with no build step** for the game. The browser draws what the server says;
  positions, walking and hearing are decided on the server.
- **A land made from the board**, 96 by 96 paces, with walls, water and a shortest-path walk.
- **GoToSocial for the feed**, with the runner in between, so that posts keep the world's own time and
  every action is logged.
- **The yard, one always-on machine**, runs apps from hub repositories. The keeper opens them on a
  separate port, so that an inhabitant's page cannot act as the keeper.
- **A tmux session per person and computer** as the terminal.
- **A past written as data**: people, posts, books and repositories on the board, replayed at founding.
- **Six inhabitants in three households**, with a ceiling of ten people.

## 30. People grow, and become what their surroundings make of them

2026-12-23 · decided by the maintainer

Age is counted in years. A life passes through stages, from a helpless infant to an elder. A newborn
knows nothing and can do nothing, and what it becomes depends on what surrounds it. Temperament is
given at birth, from the whole range of human character.

This extends decision 26 and says how far growth goes. The numbers, such as eight years to a day, are
the coding agent's reversible choices. The [architecture](architecture.md#growing-up) says what is built.

## 31. The settlement is a village that makes sense

2026-12-23 · decided by the maintainer

People live off the land with their hands: animals, crops, wood, building, hunting. The founders start
with some skills. Skills are learned by doing and can be taught. The land is limited in size.

This narrows decision 11: food is still the only built-in need, but it now has to be produced, and a
store that nobody fills runs out. It also narrows decision 7, because these mechanics were added before
a run had shown the need for them. Decision 6 stands. A skill is something a person can do, not a
profession they are given.

## 32. Each person is particular

2026-12-23 · decided by the maintainer

Everyone has an innate gift and receives another at sixteen. Gifts have rarities, on a scale of
metals. A few of the rarest do what nobody else can and are the seed of what may later be magic.

A gift is a fact about a person, not a calling: nothing tells its owner to use it. The catalogue, the
odds and the limits are the coding agent's reversible choices. This extends decision 23, where people
differed by household and history, and supersedes nothing.

## 33. Plain physics decided on the server

2026-12-23 · decided by the maintainer · being built when this entry was written

The world has weight and strength, falling, water, fire and lava, and air to breathe. The rules are
plain. There is no detailed simulation, of breathing for example, and there is room for magic later.
The game stays in the browser. The rendering engine may be replaced later without changing the world,
because the server decides what happens and the browser draws it.

This narrows decision 21, where the land added distance and places but no hazards, and the part of
decision 11 that ruled out hazards as a mechanism. It confirms decisions 14 and 20.

## 34. Minds may be stronger models that the operator pays for

2026-12-23 · decided by the maintainer

An operator may give inhabitants stronger models, for the inhabitants' minds only, under a hard budget
set on the board. This supersedes the default of no paid calls only when the operator both sets a
budget and provides a key. Otherwise nothing is spent. Local models stay the default, and decision 16
stands.

A personal subscription can be used through its official command-line client for private tests. The
client's own documentation discourages that route for public or open-source use, so this repository
does not recommend it to others.

## 35. Each inhabitant has a voice of their own

2026-12-23 · decided by the maintainer

People are heard, and each sounds like themselves for life. This takes up the voice named in decision
26 and extends decision 18, where only a visit was spoken. The voices come from an open
text-to-speech model that runs locally; that is the coding agent's choice under decision 24.

## 36. Restart from the design

2026-12-23 · repository state and maintainer direction

The local removal at `d8fb08e` ended the implementation recorded in 19 and 29. Preserve their history and the old observations. The [current architecture](architecture.md) and [brief](first-run.md) replace their commands, completion claims and defaults. Decision 27 now means a single implementation session ending at paused startup, with no rehearsed world, self-test campaign or automatic first observation.

## 37. A larger world with uncertain history

2026-12-23 · maintainer direction

Extend 6, 10, 21–23 and 33. Separated settlements begin with their own languages, stories and restricted records. Explicitly placed evidence can suggest a created world. Hidden geography and operator tooling must never leak by accident. Water is safe to enter regardless of doctrine. A secret society exists by history. Only bounded nonhuman guardians have fixed protection duties. Unclaimed land can be found and inhabited. No outcome is scheduled.

## 38. Generations and intervention

2026-12-23 · maintainer direction

Extend 17, 26, 30, 31 and 35. Replace the age in 32 with 18 for the second gift. Keep birth, care, adulthood, old age and death distinct. Children receive a new private context. Preserve teaching, material copies, testimony, devices and shared software. Playback can be faster when the human leaves. A visitor has a physical presence. The Keeper can inspect what changed without giving orders.

## 39. Connected tools and independent machines

2026-12-23 · maintainer direction and reversible engineering choices

Extend 15, 24, 25, 28 and 33. Keep real local computers, a social service, code hosting and persistent authored applications within each settlement. Software may operate a physical device through local ports. Separate a desk session from installed firmware. Favor reusable components over a catalog of inventions. External integration remains privately configured and unavailable by default.

## 40. Cloud preference and operator control

2026-12-23 · maintainer direction

Replace the model preference in 19 and 34. Start with supported, explicitly connected cloud inference. Assign permitted profiles at birth. Keep a later local provider possible. No use of external allowances until approved. Preserve hard real-time limits independently of simulated time. Speech access is separate. In-world money cannot buy host resources.

## 41. Implementation defaults for this attempt

2026-12-23 · provisional under 13

Use one authoritative process, a durable local store, event scheduling, a browser 3D view, isolated service workloads and a small embedded language for firmware. Eight initial people, two occupied islands, a ruined site, additional empty land and four simulation days per biological year are calibration choices. The lead may change these with a written reason. The [handoff brief](first-run.md) protects the core observation if capacity is limited.

## 42. A body can harm and be helped

2026-12-23 · maintainer direction

Extend 31, 33 and 37. Hidden health, symptoms, general physical contact and care share a single model. Physical acts and magic can cause serious injury or death. Expose sensations and witnessed consequences without suggesting aggression or granting combat rewards. Entering water remains safe. See [bodies and magic](health.md).

## 43. Separate rendering from physical simulation

2026-12-23 · maintainer preference and reversible engineering choice

The browser renders an original stylized world. Server-side rigid bodies, joint motors, buoyancy and terrain rules determine outcomes. The choice follows the intended interaction with assembled machines. No performance results from the removed prototype apply to this version. Keep implementation-specific setup in the local handoff until the build establishes the actual dependencies.

## 44. What the first implementation is made of

2026-12-23 · choices made while building under 13 and 41

One Node process runs the world and serves the page. State is one SQLite file. Jolt runs on the server, Babylon.js draws in the browser. Each settlement gets four containers on a closed network, controlled only through `docker exec`, so no port is published and no folder is shared. The code host is Gitea. The feed, mail, library and application pages are one small service written for this project instead of GoToSocial, because a single-settlement network has no use for federation and it needs one identity check and one receipt log. This narrows 39.

## 45. When the clock waits

2026-12-23 · implementation choice · replaced by 48

The world may run at most five simulated seconds past an unanswered decision, or one second when something urgent happened. It then holds until the answer arrives. Without an account or an allowance it holds at once. A decision is never invented and never skipped. Every request is counted before it leaves. Saving the limits starts a new allowance period.

## 46. Magic, wardens and languages are rules, not scripts

2026-12-23 · implementation choice under 37 and 42

Four gift families act through the same air, heat, contact and sound as everything else and cost bodily energy. Wardens and creatures are local state machines with a range and an energy reserve. A language is a fixed word mapping. A listener who does not know a word receives its foreign form.

## 47. One world per machine for the computers

2026-12-23 · known limit · replaced by 50

The settlements' container groups are named after the settlement. Two data directories with the same settlement names cannot run their computers on the same machine. The rest of the world does not have this limit.

## 48. Habits carry the day, minds decide what matters

2026-12-23 · maintainer direction, replaces 45

The clock no longer waits for a mind. Eating, sleeping, work, care, lessons, play and company come from habits that read needs, trade, age, weather and what the village lacks. A mind is asked when somebody is spoken to, when a plan of their own ends, when something unusual happens and once in a while in a quiet hour. Its plan replaces the habit at once. A late answer is dropped if the moment has passed. Nobody else waits for it. When time runs fast there are few thoughts to go round, so an open offer or the wish for a child comes before ordinary choices. Nothing is agreed to by habit: a household, a child and every word spoken still need a decision. Computers remain the exception. The clock stops for a village computer or a controller program that has to answer.

## 49. Local minds are a full route

2026-12-23 · maintainer direction, extends 16 and 40

Open-weight models served by Ollama on the same machine can run every person without an account or an allowance. Cloud limits concern the cloud only. Each person keeps the model they were first given. With several local models the larger one is given more often. A person who belongs to a cloud model is stood in for by a local one while the cloud is unavailable. The reverse never happens, so nothing is ever spent by itself. A small model writes short action lines limited by a grammar, and the server turns them into the same steps that a cloud model names directly.

## 50. Several worlds side by side

2026-12-23 · implementation choice, replaces 47

The first world stays in `data/`. Later ones live in `data/worlds/` under a name and share the operator's login. One world is open at a time. Container groups and volumes carry the name of their world, so equal village names no longer collide. A world made this way goes on by itself when it is opened with away mode on. The first world still opens paused.

## 51. A founding has families

2026-12-23 · maintainer direction, replaces the eight people in 41

The public board begins with nineteen people of all ages in two villages, and a private board may bring its own. Infants, children in lessons, single adults, parents and elders are present from the first day, together with animals, graves, books and unfinished work. Eight people could neither show a childhood nor continue without marrying close kin.

## 52. Household crafts are known, inventions are not

2026-12-23 · implementation choice under 33

People know how to weave a basket, mend a roof, raise a hut, cook, fish, sow, teach and bury. These have one plain action each and need real material, tools, time and strength. Everything beyond that is still put together from pieces with cutting, shaping, joining, wiring and firmware. No action, hint or recognizer exists for a boat, a machine or any other invention.

## 53. How a visitor is understood

2026-12-23 · implementation choice, extends 18 and 35

A visitor may type or speak English or Russian. Russian is put into English on this machine before the people hear it, because the minds handle one language more reliably, and the visitor's own words stay in the record. People answer in their own tongue. The page shows a reading, translated for a Russian interface, and speaks it with a local voice. What the visitor said, their name once they give it and how it felt are kept in the memory of whoever was there. Recordings are turned into text by the operating system on this machine and are not kept.

## 54. A paid live voice may carry the visitor's own conversation

2026-12-23 · maintainer direction, extends 18 and 53

GPT-Live may listen to the visitor and speak the answers. It is an ear and a mouth only. The sentence that was heard goes the same way as a typed one, the resident's own mind and memory decide what to answer, and the voice says that answer and nothing else. Any other sound from the service is dropped. A person keeps one voice. Only sentences said to the visitor use it, everybody else keeps the local voices. While it is used, the visitor's held speech and the answers to it leave this computer for OpenAI. It needs an API key and a number of minutes from the operator, given on this computer with `pnpm voice`. Without them, or once the minutes are used, talking falls back to this computer. A connected ChatGPT plan is not used for it. Nothing has been tried against the real service yet.

## 55. The body answers a sign, the mind answers the rest

2026-12-23 · implementation choice, extends 48

A sign made to somebody is answered by hand at once, by habit and manners, and those slow to trust may only look. What they think of it and whether they speak stays with their mind. The same sign made again does not start the thought over. For a visitor facing a person, talking comes before signs and touches. Thirst looks for water on the land somebody is on before any well across the sea, and an open hand in steady rain is enough to drink.

## 56. A visitor may use an island's computer, and anybody may try it

2026-12-23 · maintainer direction, extends 44 and 51

A visitor who walks up to a free computer can sit down and use the real session with mouse and keyboard, as a guest of that island with an account and files of their own. While somebody else sits there, the visitor may look at the screen from beside them and cannot touch it. A translation beside the picture is for the visitor only, the page itself stays in the tongue of the island. The Keeper still only looks. Habit no longer asks for skill before somebody sits down at the computer: anybody older than nine may be drawn to it, the curious more than others, and use teaches the rest.

## 57. The better mind takes the moments that matter

2026-12-23 · maintainer direction, replaces the sentence "The reverse never happens" in 49

With a connected account, approved models and an allowance above zero, the moments a life may turn on go to a cloud model whoever they belong to: thinking about the days ahead, an open offer, a talk with the visitor, work at a computer, the hour after being hurt, a child without a name, and the settling of memory in sleep. Everything else stays with the local model that person was given. When the cloud is busy with an answer somebody waits for, fails, or has no allowance left, the local model answers instead, so nobody stands still. Nothing leaves this computer before the operator has approved a model and set limits, and each request is counted before it is sent. Tried against a stand-in only, not against a real account.

## 58. The picture comes before the thoughts

2026-12-24 · maintainer direction, extends 48 and 49

Local models and the page share one graphics chip. While a page is open, one thought at a time runs on this computer, and a second place is kept for whoever was asked something. Without a page the configured number applies. Lists of living people are kept between two births or deaths, food is looked up near the person who is hungry, and at fast paces the clock no longer rests between two strides. On the machine used for development that turned 47 frames a second with single waits of 133 milliseconds into a steady 60, and five days a minute at the fastest pace into twelve.

## 59. Everybody can be understood by ear

2026-12-24 · maintainer direction, extends 53

Voices speak the language of the captions unless the operator chooses the island's own words. If a translation does not come, only the caption is shown. A visitor may leave the microphone open: the page cuts sentences by loudness on its own and sends only those, never the silence between them. What is said goes to whoever is looked at or was talked with last while they are near, and otherwise to nobody in particular. A missing recognition model of the operating system is offered in the page. Only the operator can start that download.

## 60. The engine forbids no quarrel, people do

2026-12-24 · maintainer direction, extends 33 and 48

People can make, carry and use spears, bows, clubs, shields and swords, and anything heavy in the hand will do. Striking, shooting and guarding are ordinary actions with ordinary results: harm goes through the same hidden body as a fall, others see it, remember it and take sides. Somebody attacked reacts by body first, according to temper, age, strength and what they hold, and whoever yields, flees or lies hurt is not struck on by habit. No rule of the engine calls an act wrong. What holds people back lies inside the world: a Scripture that people can read, copy, doubt or hide, priests who hold others to it, guards who can be called, and wardens who warn before they strike. Two bounds are the engine's own. Nobody under thirteen can be chosen as a target, and nobody underage is asked to found a household or a family. Harm is shown by posture and signs, never as gore.

## 61. Two villages to compare

2026-12-24 · maintainer direction, extends 51

A board may give its villages different tempers, trades, weapons, beliefs and old grudges, with equal numbers of people so that a comparison is fair. Dispositions such as devout, merciful, stern, proud or quick to anger pull on what habit takes up and on how a quarrel goes. They decide nothing by themselves. `pnpm compare` counts what each village did, from the record alone and without stopping the world. It is for the operator. Nobody in the world sees it.

## 62. Feelings act when there is no time to think

2026-12-24 · extends 48 and 60

At normal pace a mind decides whom to live with and whether to have a child. At a fast pace a mind gets one thought in weeks, and a village of people who never ask dies out. So at a fast pace grown people ask and answer by what they already feel: whether they are drawn to somebody they know well, whether they wish for children, whether they had enough of them. Both must be eighteen, unrelated and willing, a refusal is remembered, and nobody is assigned to anybody. An offer that a mind has answered stands. A thought begun at a fast pace is no longer thrown away because something new has happened since. In the record an offer or answer that came from feeling alone ends with "by feeling", the others came from a mind. A fast century is therefore evidence about habits and circumstances first, and about minds only where a decision is recorded.

## 63. A village must outlast its founders

2026-12-24 · extends 48, 51 and 62

The first long runs at a fast pace died out within fifty years, through faults and not through fate. Habit now carries what a village needs for generations. Spoiled food is no store and rots away. Worn or missing tools, pots, beds and fires are replaced, young people take up a trade that nobody follows any more, and offices such as priest, guard or chief find a successor among those fitted for them. Grown people without anybody suitable at home, traders, kin and the curious cross to the other village on a real raft in fair weather, stay some days as guests, and may settle there. Births lean mildly towards the rarer sex. None of this prevents an end. A bad winter, a war or a broken peace can still finish a village.

Small everyday doings such as eating, tidying or lighting a fire are counted per person and year after two years and then leave the journal. Births, deaths, offers, words, works, quarrels and decisions stay as they were written. Of a dead person the record keeps the sixty memories that mattered most.

At a fast pace paths are good rather than shortest and rafts cross open water in long legs.

## 64. A wish has to reach the hands

2026-12-24 · extends 48 and 52

People of small local models set themselves aims and then did something else. Somebody who sat at the computer meaning to write a letter moved boxes about. The aim stood in their view as a thing of the past, the keys were not mentioned until a page was open, and nothing told them what their last step had done. Now an open aim is named with every ordinary choice, whoever sits at the desk is offered the desk first, and each step there leaves a line saying what came of it, with the reason when it failed. They take one step at a time, since nobody knows a page before it opens. A form with empty fields is not sent by the first Enter. A board that refuses a program says why, and wires can be followed with the eye from post to post. The question whether an aim is done comes only after something has really gone out.

Two smaller causes of idle wishes went with it. An aim nobody returns to fades after six days. People who live beside each other pick up each other's names. After ninety years most had known only a few names in a village of fifty, and spent their aims on finding out who somebody was.

None of this tells anybody what to want. What to write, publish or build stays with the person, and most people want none of it.

## 65. Empty land is there to be lived on

2026-12-24 · extends 52 and 63

Nobody ever went to live on the empty islands, because nothing in an ordinary life led there. Now the restless and the curious sometimes feel like seeing a land where nobody lives, more often when their village is crowded or short of food. They go with a partner or a friend on a real raft, take water, food and a blade, look round for a few days and turn home when their body or a child has had enough. Whoever likes it there says so to themselves and builds a house from what grows on the spot. Anybody grown can also name the journey as something to do, when a raft is near, when the sea draws them or when their aim speaks of it. Whoever has children to look after does not set out for the wild. A small village keeps its people.

A settlement is not protected. It may stay at two people, grow, or be given up again.

## 66. A stranger is a fact, not a feeling

2026-12-24 · maintainer direction, replaces the reserve towards newcomers in 63

The engine used to make one village cooler towards whoever came ashore, and the text for small models told people to talk as to somebody they see every day. Both are gone. People of one village know each other's names, and a mind is told only what it can perceive: that it has never seen this person before, how they look, when it first saw them, whether they gave a name. What somebody makes of that is their own.

Whoever collapses from exhaustion now recovers strength lying there, as in sleep. Before, nobody without help ever got up again, and one long fire could end a village that way.

## 67. Everybody has an inside

2026-12-24 · maintainer direction, extends 48 and 64

Every person is born with a temperament, small loves, a fear, a flaw, a manner of speaking and a longing, drawn from the world seed and partly inherited. The longing wakes in youth, and from the first time their own mind puts it into words, those words replace the drawn ones. What happens to them leaves moods and marks that bend the temperament, and aims last longer the closer they are to the longing. The prompt states these only as facts a person knows about themselves and never says how to react. Habits are tilted by modest weights, so character shows at a fast pace too. A longing is not a task, and nothing in the engine checks whether it comes true.

People who lived before this got an inside drawn from the same seed, their family, trade and ties. Nothing of their past was rewritten.

## 68. Children learn to speak by living among people

2026-12-24 · extends 53

Children used to gain a language only from single sentences they overheard. At a fast pace few are spoken, so after ninety years most grown people followed a third of their own mother tongue, could not read the old books and talked mainly about words they did not know. Now every day among others teaches. What is spoken at home counts most, then what the village speaks. A child has the language in full at about eleven, a grown newcomer after some years. A small child thinks in the language it knows best, and whoever has two takes the one the other understands. The two languages still separate the villages, and a traveller from the other shore is still hard to follow.

Worlds from before are mended once when they are opened: people get the language their years would have given them, and sentences they had caught only in part can be read in their memories.

## 69. The visitor's body is theirs to shape

2026-12-24 · maintainer direction, replaces the fixed body of the visitor in 53

Whoever enters may choose name, age and looks, do nearly everything a resident can do, and give themselves powers: flight, walking through walls, making things, healing, weather, any gift, or what they describe in plain words, as far as it can be put together from known effects. Residents never learn of this as data. They see somebody rise from the ground and make of it what they like. A household, a child or the care of a child can be offered neither to a visitor nor by one. People under thirteen cannot be made the target of a harmful power.

Body and powers are chosen on one screen, before stepping in and at any time inside. No power is given by itself. A wish in plain words becomes a draft that is looked over before it is kept, and a wish that cannot be met is told and not stored. The page predicts flight, speed, size and walls, and the server's position stays the truth.

## 70. The Keeper sees the whole record and the inside of a life

2026-12-24 · maintainer direction, extends 67

The record is read once into memory and then only its new part, so counts cover the whole history and not its first events. The page shows the inner life of a person, all writings with their versions, copies and readers, families by generation and the two villages side by side. All of it is for the Keeper alone. A text keeps the language of each part when somebody adds to it in another.

## 71. One can talk aloud without headphones

2026-12-24 · maintainer direction, extends 53

The page compares the microphone with what it is playing, and words that repeat a resident's line are dropped, so residents heard through loudspeakers are not taken for the visitor. One voice at a time stays clear, first of all whoever speaks to the visitor. Speech somebody waits for is translated by the quickest local model, pages by the largest. A person keeps one voice for life and age changes only its sound. Whatever is missing is named with its remedy. This was tried with simulated loudspeakers, with a stand-in for the recognition of Russian and with one for the voice service.

## 72. The record stays English, the page speaks the owner's language

2026-12-24 · maintainer direction, extends 53

Sentences of the engine are turned into Russian by exact templates with cases and gender. What people wrote or thought is translated by the local model, once, and kept with the world. Until then the page shows a note that it is being translated, never the English.

## 73. The dead are laid to rest once, and namesakes get a byname

2026-12-24 · found by an audit of ninety-four years

Burial is a fact about the dead, not about a grave. Whoever was laid to rest, or taken by sea or ground, is never unburied again. Graves fade: first the board, then the mark. When living people share a full name, others give each a byname from what tells them apart, once and for life. Old worlds are mended when they are opened. The record keeps every burial as written, and earlier tales and spoken words are not rewritten.

## 74. People speak from what they know

2026-12-24 · maintainer direction, extends 48 and 67

A mind is told its own day, the news of the village, its trade, and names that tell namesakes apart. Memories carry names, and recall looks first for what somebody has been through with the person in front of them. Overheard talk wakes only those it names. Whoever has nothing new to say may let a talk rest, but a question, and anything a visitor says, is never dropped as repetition. What nobody has seen before is stated first, as a fact, without a reaction. Worlds from before are mended once when they are opened.

## 75. Cloud models first

2026-12-24 · maintainer direction, replaces "local first" in earlier entries

Once the operator has signed in and confirmed models and limits, every thought, conversation, condensing and translation uses their plan. Local models remain a choice and a stand-in. A limit that is used up slows thinking down and never the everyday life that runs on habit. Nothing falls back to paid use by itself. Being implemented.

## 76. One village speaks Russian, the other English

2026-12-24 · maintainer direction, replaces the invented tongues of 53 and 68

The people of Aven speak, write and think in Russian, the people of Soro in English. The barrier between them stays: whoever has not learned the other language catches it only in part. A visitor who knows the language of a village needs no translation there. Being implemented.

Added to 65 on 2026-12-24: a couple with children may settle empty land when one raft can carry the whole family. Before, only people without small children went, so no child was ever born there. In runs of about fifty years by habit, children have been born on empty land in two of three seeds.

## 77. Speed comes from not repeating work

2026-12-24 · maintainer direction

Things are found by sort. Only large things change where people can walk. Physics follows only what was touched, and lashed things come to rest as one. Backups run on a second thread. At a day a minute the world is saved once a second, at faster paces every two seconds. The page follows the display's clock and lowers its resolution only when its own drawing is slow.

## 78. What is secret or told has a source

2026-12-24 · found by an audit of ninety-four years

What a closed circle or a keeper knows is a memory with a source. It passes on only by being told, shown, overheard or left in writing, and can be lost, changed or betrayed. A circle takes in new people only through a living member who asks them. Tales travel the same way and change in the telling. The old land shows itself through ordinary facts that anyone may ignore. An older world is mended once when it is opened, from what its dead could have handed on.

## 79. Custom lives in people, and quarrels have causes

2026-12-24 · maintainer direction

Custom is learned at home, through sayings, praise, shame and practice, and changes with whoever carries it. A child takes most of its temper from its parents. A wrong is held as a grudge with a cause and may end in words, amends, the ring, a blow, a judgement or nothing. At fast paces habit acts on it, at normal pace a mind decides. Nothing is scheduled, and nobody under thirteen is part of it.

## 80. A talk has a thread

2026-12-24 · maintainer direction, extends 74

Both sides hold what was said until three hours pass without a word. Each line becomes a memory of whom it was exchanged with, a question together with its answer. Weight decides how long it stays: trifles go within days, promises stay for decades. Sleep may reword a memory but not lose a promise. Whether a promise was kept is for people to judge.

## 81. Gifts belong to daily life

2026-12-24 · maintainer direction

Habit uses known gifts where they come to hand. People discover gifts, or never do. Strong ones are used sparingly, kept away from open fire, and can go wrong. The regard of onlookers and the Scripture of the village shape who shows them. Whoever knows of a small fire runs for water.

## 82. A desk shows what can be done there

2026-12-24 · found by watching sittings

A desk shows what can be done on the open page, and each field is sent on its own unless the page is a letter or a document. Unread letters are visible on the monitor. What is read or done at the desk is remembered. For handwork somebody has chosen, tools in the same room are fetched as habit would. No aim is planted. In trial runs residents then sent letters, posted and published. A program on a board has not yet arisen without a script.

## 83. A craft has to be learned

2026-12-24 · maintainer direction

Beside somebody, from a page, from a thing taken apart, or by trying. Each person's record says from whom they have it. Reading and writing are learned too. Paper ages, copies carry slips, and a craft whose last master dies is gone from that village until somebody finds it again. Older worlds are settled once when they are opened, without events.

## 84. Animals live by care, and people fall ill

2026-12-24 · found by an audit of ninety-four years

Neglected animals go wild, wild ones can be tamed, and villages give each other stock. Illness is hidden and shows only by signs. It passes between people who are near each other. Rest, nursing and herbs decide much of the outcome. What people believe about its cause may be wrong.

## 85. People know where they live

2026-12-24 · found in a conversation of the maintainer

Residents know the places where they live, as facts chosen by the question and by distance. They see their own last deeds, and a choice repeated without anything new waits longer each time. False denials of what stands in the village stay on record but do not return to mind. A visitor's sentence is recorded once.

## 86. The live voice needs its own key

2026-12-24 · maintainer direction, extends 71

GPT-Live needs an OpenAI API key, because the ChatGPT plan covers no audio. The operator allows minutes in the terminal, and each session counts as at least 15 seconds. The end of a sentence is judged by how late the service's own words arrive. Without a key, spoken Russian needs the operating system's own model, which is only downloaded with the operator's consent.

## 87. Requests to a cloud mind share their beginning

2026-12-24 · tried against a stand-in and on copies of a world

Every request to a cloud mind begins with the same text for everybody of one stage, language and, in Russian, sex: how to answer and what the everyday verbs mean. The form of the answer is the same for all, and the engine checks which verbs are possible. Only an identical beginning can be cached by the provider. Whether the plan route does so is not yet observed. Ordinary moments get a short page, and one in twelve gets the full one to measure what is lost. Whoever answers the visitor speaks at the first whole sentence. Requests are spread by the minute, and a small last part of the allowance belongs to the visitor. People never share a request, because each would see the other's memories.

## 88. One village speaks Russian, the other English

2026-12-24 · maintainer direction, supersedes the invented tongues of the two villages

The people of Aven speak, write and think in Russian, those of Soro in English. Whoever has not learned the other language catches it only in part. A visitor is understood directly by those who know their language. Translation for the others is a switch, on at first. The record and the engine's logic stay in English, and Russian is made where a person perceives it. Existing worlds are carried over once when they are opened. The ancient tongue stays unknown to all.

## 89. The dead keep all their memories

2026-12-24 · replaces the sentence on sixty memories in 63

Nothing is taken away from what a dead person remembered. Whoever died earlier has only what was left then.

## 90. A voice belongs to a person

2026-12-24 · maintainer direction, extends 71

A resident's voice is the system's voice taken apart into cords and throat and put together again with habits that belong to that person for life. Formula-made voices speak only where no recorded one exists. Feeling and effort in a voice come from what the face shows and how far away the listener stands, and never change the words. The open microphone listens only while the window is in front.

## 91. Work done by hand can be taken over

2026-12-24 · proven step by step with a script, not yet observed

Rain fills open vessels, water can be poured from one into another, and everybody sees how full a vessel is and whether a lantern burns. Gardeners carry water to dry beds. A wooden pump is a household craft on low ground. What a motor or rod is pivoted to, it works as a hand would: a pump gives water, a bell rings. Nobody is told so beyond the plain fact that a motor turns what it is fastened to. People know how often they lately did the same work by hand.

## 92. Leaving a burning house

2026-12-24 · found by long trial runs

Fire burns by time spent in it, and what is charred through feeds it no more. Smoke or a shout wakes sleepers by chance. Whoever is awake leaves, calls out and carries out those who cannot walk, unless the flames are too strong. A burnt house can be mended, is remembered, and changes how its people see the gift it came from. Nobody is fireproof.

## 93. What a person can say depends on what they could see

2026-12-24 · found in a visit of the maintainer

A person's page says who did what only if they could see it. In a fright it leaves out small facts. Agreement alone does not interrupt a deed. An empty plan is a valid answer.

## 94. A world keeps the parts it was founded with

2026-12-24 · integration

Larger parts of the engine have names. A new world lists the ones it wants in its settings, they are kept with the world, and a world founded without them lives as before. Nothing is switched on in a world that already has a history.

## 95. The owner may be God

2026-12-24 · maintainer direction, proven on founded worlds

The owner may take on the role of God in a world founded with the part `divine`. The role has two bodies, one unrecognised and one of light. People receive only what they see, hear or dream, never who it was or what to feel. Prayers are kept with their reason, and nobody is told whether they were heard. A commandment is an ordinary text on a stone: read, retold, changed and doubted. The bounds for children and households hold for God as well.

## 96. A power may carry a program

2026-12-24 · maintainer direction, proven with programs written in place of the cloud mind

A mind writes a program for one wish, and it is tried on a copy of the world before it is kept. It runs without files or network, within limits on time, memory and deeds. It cannot harm anybody under thirteen, make couples or children, or speak for a resident. Whoever sees the person act knows who it was, unless the power is meant to be secret. Removing a power ends what it still had ahead. What has happened stays.

## 97. Other people may come in person

2026-12-24 · maintainer direction, proven on drafts with several browsers on this computer

Other people can enter through a door of their own, only while time runs as in life. They are ordinary residents to everybody but the owner. Rights are given one by one, up to everything inside the world. The model account, keys, files, limits and stopping or deleting worlds are never among them. Voices pass through and are not kept. The door listens to this computer alone until the owner changes that in the terminal.

## 98. The dead go somewhere

2026-12-24 · maintainer direction, proven on drafts up to 21.5 years

In a world founded with the part `beyond`, the dead arrive on a grey shore and go on to a bright country above or a sunken one below. Only recorded deeds are weighed: harm, harm made good, care and being loved. Nobody under thirteen goes below. Forgiveness, long years or the role of God can change the place. The dead keep their memories. The living receive only dreams, cold air at a thin place and a rare figure at dusk, and otherwise only believe.

## 99. A generated world keeps the formula it was founded with

2026-12-24 · integration, not implemented yet

Land, dungeons, ruins and old history are reckoned from a seed and not stored, so a later change of the code could move the ground under people who live there. Every generator therefore has a version that is kept with the world. A change of shape is a new version beside the old one. A world with an unknown version does not open.

## 100. A mind is given at birth

2026-12-24 · maintainer direction, proven against a stand-in without cloud requests

Everybody in a world founded with the part `wits` is born with a mind: a kind and an effort, drawn from the seed, leaning a little by people and parents, kept for life. It replaces the choice of a model by the moment. It also shows in habit: learning, memory, noticing, planning and care at work. Hands, warmth and sense are drawn apart, so a simple person can excel. A person whose model is missing, refused or used up thinks with the next smaller one and gets their own back. The allowance is counted in plain thoughts by weight. Fright, illness, exhaustion and childhood may lower the effort, never raise it. For the visitor a quicker mind is asked as well after five seconds, and whoever speaks first has the word. Nobody in the world knows of models.

## 101. Overheard words keep whom they were meant for

2026-12-24 · seen in the living world, proven on a copy with local models

Whoever overhears a sentence is told whom it was meant for, if they could see it, and otherwise that they could not.

## 102. Great works

2026-12-24 · maintainer direction, proven on drafts by habit

Great works are raised part by part from a drawn plan, by anybody, with dressed stone, timber and hours. The builder's skill sets look, time and strength. A work begun for a common reason belongs to nobody, and its hall is open to all. One a lord wished for is theirs, and open to their house and those who work for them. Worlds without the part `great_works` are unchanged.

## 103. Every new world has a lost age

2026-12-24 · maintainer direction, proven on drafts by habit

Each world founded with the part `old_times` has an old age reckoned from its seed. Every find is a true piece of it, nobody is told the whole, and the Keeper sees it only after a warning. Old arts are learned from writing, teachers, touch, dreams and mistakes, answer only some people and have a price. Each church keeps a closed chest and its own rule. The form is closed as version 1, and a change needs a new version beside it.

## 104. Ownership has consequences

2026-12-24 · maintainer direction, proven on drafts by habit

Land, houses, stores and great works may belong to persons. Rent, debt, wages, service, oaths, inheritance and rule follow from it and can be refused, broken or abolished. Nobody is owned, nobody under thirteen serves under arms, and no rise or fall is scripted. A realm with a past of its own can be founded with a world by a setting.

## 105. The formulas of a generated world are closed

2026-12-24 · implements decision 99

The endless land, the old age, what lies under the ground and the countries of the dead are each closed as form 1. The scripts `ops/landprint.ts`, `ops/oldprint.ts`, `ops/deepprint.ts` and `ops/beyondprint.ts` print their fingerprints. A world with an unknown form, or whose ground has moved at its homes, refuses to open. A change needs a new form beside the old one.

## 106. Endless land from one seed

2026-12-24 · maintainer direction, implemented and proven on drafts

A world may be founded on endless land drawn from one seed. The same seed always gives the same land, so only what was changed is saved. Worlds without this part keep their islands unchanged.

## 107. Skill has a depth apart from practice

2026-12-24 · maintainer direction, proven on drafts by habit

Skill grows over years, rests on plateaus, takes a manner from a teacher, is proven before others and fades with age. Techniques, spoken forms, orders and named blades belong to whoever made them and can be taught, kept, stolen or lost. Nobody under thirteen is hit or fights with weapons. A step over land holds in both directions, so a journey is begun only where a way back exists.

## 108. Peoples differ by tendencies, never by roles

2026-12-24 · maintainer direction, long drafts still running

Elves, dwarves, orcs and humans live out of sight of each other. Each people has leanings in body, length of life, learning and gifts, and its own way of speaking. Every person still has a soul of their own and may differ from all of it. Nothing says how two peoples treat each other when they meet.

## 109. An ability is given at sixteen and its cost is found by living

2026-12-24 · maintainer direction, long drafts still running

Whoever turns sixteen may receive one ability before the people of the place. What it can do is known. A cost, if it has one, shows only by what happens, at once or years later. The Keeper can read it, nobody in the world is told.

## 110. Places below are laid out at first entry and keep their state

2026-12-24 · maintainer direction, long drafts still running

Old places under the ground are drawn from the seed, laid out when somebody first enters and then keep what was opened, taken or broken. Creatures live there and in the wild by their own needs. Some can be tamed or bargained with. None goes for anybody under thirteen.

## 111. A program can shape matter, never create it

2026-12-24 · maintainer direction, checked on drafts by steps

A program at the desk may shape a real piece fixed to the workbench. Tools only take matter away, nothing is lost from the reckoning, and a shape works through its form alone, never through a name or a recipe. The program is a file that can be kept, published, copied and run by others, with its author recorded.

## 112. Searches go through indexes, records are emptied and not cut

2026-12-24 · implementation choice, measured on drafts

Searches for plants and things go through the indexes in `server/nearby.ts`. A field of a person, body, mind, being, routine or thing is emptied with `= undefined`, never with `delete`, which made every later read of the record slow. A search for a way may be patient, broken off at 1x and asked again, or close, without a long search after a near one failed. The wanted eight days a minute at 180 people were not reached. Work on it ends here by the maintainer's direction.

## 113. Thoughts begin one after another at normal pace

2026-12-24 · implementation choice, measured on a copy

At normal pace new thoughts are spread over several beats of the server, with whoever the visitor speaks to first. The Russian of a remembered sentence is looked up by its rarest word before any pattern is tried. Stepping into an old world no longer holds the clock.

## 114. Whoever stands in front of somebody comes first

2026-12-24 · maintainer direction, measured with a stand-in for the cloud

Talk beside a person who has come in themselves goes before all other thoughts. A reply has a short page with a shared beginning. Small talk is answered quickly, a weighty question at the effort somebody was born with. The last twentieth of the allowance belongs to the common mind answering whoever is inside. A sentence said twice in a talk is not said a third time. Echoes, songs and recitations are not talk. Whether the service remembers the shared beginning for the dearer models is not yet observed.

## 115. Music is a thing of the world

2026-12-24 · maintainer direction, checked on drafts and a copy of a world with a history

A piece is notes, metre, scale and perhaps words, with a maker and an origin. It lives in the heads that know it and on sheets, and is lost with the last of them. The page plays exactly that piece. Nobody is told to compose. The part `music` starts from nothing, so a world with a history can be given it by `later` in its configuration. An older program cannot open such a world afterwards.

## 116. Sounds are soft, sparse and made anew

2026-12-24 · maintainer direction, measured, not yet judged by ear

All sounds of the page come from short synthesised materials prepared beside the picture. Ambience stays 20 to 30 LU under a voice, highs are soft, silence is the default, and only the nearest few sounds are heard. Older slider settings are moved once. No recordings are shipped.

## 117. Memory fades by detail and is strengthened by use

2026-12-25 · maintainer direction, checked on copies of a world with a history

With the part `memory`, sleep turns the lines of a talk into events and alike days into one, and details fade before the event. Being spoken of strengthens a memory. People met lose their name first, then place, then face, but whoever did something that struck stays for life. Nothing is added that somebody did not live through. The study behind it is in [memory](memory.md).

## 118. A quiet moment has a short page

2026-12-25 · implementation choice, measured with a stand-in for the cloud

The two dearest minds think with their own model and thoroughness at every moment, but not every moment needs their whole life before them. In an ordinary quiet one they get who they are, what they feel and want, their ties, finds, vows, gifts and secrets, what is near, and every verb that is possible. The whole page comes for the thought about the days ahead, for an offer, danger, writing or work nobody has shown them, while somebody dear is ill, and once after anything that weighs on them. What the service refuses of the help for its memory falls away part by part, and every call under way is repeated.

## 119. People are told apart by what shows of them

2026-12-25 · maintainer direction, checked on copies, not yet seen with a real mind

With the part `looks`, people describe each other by what shows of a body from where they stand, and say only what sets somebody apart among those who live there. Whoever knows nobody of a people has no word for it. Known people appear by name with what has changed. Eyes and hair come from one parent, skin lies between both. No people and no colour carries a meaning.

## 120. People can dig under the ground

2026-12-25 · maintainer direction, proven by steps and in a small world

What is dug is kept as changes in the same space as the old places below, whose formula stays closed. Ground, tools, light and strength decide the pace. Spoil, stone and ore are real matter. Wide roofs without props crack, warn and fall, water gathers and air goes stale. Nobody under thirteen digs. The part is `delve`, a running world can take it up later. Years of free life in a large world are not yet observed.

## 121. Parts that start from nothing can join a living world

2026-12-25 · implementation choice under maintainer direction, tried on copies

Parts that lay nothing out at the founding, such as music, memory, looks, digging and changed bodies, may be given to a world with a history by `later` in its configuration, after a backup. Nobody who lives there is changed by the switching on alone, and taking the entry away leaves what was made. An older program may be unable to open the world afterwards. Parts that shape the land, the settlements or the old age are still chosen only at the founding.

This narrows decision 94.

## 122. God invents and bestows

2026-12-25 · maintainer direction, tried on a copy with a stand-in for the cloud

The owner writes in their own words what somebody shall have. The words become a program that is tried on a copy, and the page says what it does and what it cannot. It may go to a person, a household, a settlement, a people, an office, whoever takes a thing or enters a place, newborns, an animal, or somebody dead, now or later, openly or unseen, and it can be taken back. A failure is told with its reason and nothing is given in its place. No gift harms, turns or infects anybody under thirteen, replaces consent to a couple or a child, or changes a guest without their yes. A real model writing these programs is not yet observed.

## 123. A broken connection is not a farewell

2026-12-25 · implementation choice, tried in a draft

An owner whose connection breaks keeps their body in the world for 45 seconds, as players do. Closing the tab or signing out ends the visit at once.

## 124. The allowance is spent evenly and lent

2026-12-25 · implementation choice, simulated, first minutes seen in a living world

A restart leaves no debt. The allowance is spent at the pace that what is left permits. What the dear minds leave is lent to the common ones and returned on demand. A talk with somebody from outside is counted apart and takes nobody's own turn.

## 125. People can think up buildings of their own

2026-12-25 · maintainer direction, proven by steps and in a free run of 42 years

A plan is a sheet in plain words with measures. A deterministic step turns it into rooms, walls, openings, stairs and roofs, or says what cannot stand. A building is raised, extended, joined, repaired and pulled down room by room, and a bad plan shows signs before it falls. What a room is follows from its meaning and use, not from a list. Nothing below ground belongs to a plan. The part `own_plans` founds nothing and can be added to a running world. Earlier buildings stay as they are.

## 126. One generator for every ability

2026-12-25 · maintainer direction, being built when this entry was written

Every ability has one form, whoever it comes from: God's words, the altar at sixteen, chance, an old sheet, a machine, a teacher, a thief, a program. It is a module that may bring rules, traits, acts, a way of living, models, movements and effects of its own. The altar may have one made for this person in that moment. Such an ability is made seldom and may be small. A wish of God is worked out in full. Nobody under thirteen is ever its victim.

This extends decisions 96, 109 and 122.

## 127. Exchange is learned, not given

2026-12-25 · maintainer direction, sixty years in a reduced driver, single steps on the full engine

Each person values a thing by need, store, hours of work and what they saw others give. Things that keep, divide and are hard to fake may come to be taken only to be passed on. No price, currency or date is set. What a place counts in is a label for the Keeper and changes nothing in the world. The part `money` needs `rank` and may be added to a world with a history. Nobody is bought or sold, and nobody under thirteen owes anything.

## 128. An answered line asks for no second answer

2026-12-25 · implementation choice, after reading a real visit

What has been answered asks for no second answer. While somebody is here in person, those out of their sight also get whatever the people nearby leave. The dear minds may take at most half of the common allowance, so that the many are not silent for the few. Everybody keeps the mind they were born with. This narrows decision 124.

## 129. Abilities stay various in an old world

2026-12-25 · implementation choice, seen in three worlds of 27 to 32 years

Whoever turns sixteen receives an ability of their own at the altar of their people, before everybody. Grown people who never had one are called over the years. Great abilities are few and unique among the living. The others may come again with another price, more seldom the more people have them. A price is told to nobody and is found out by living. What harms others is no longer done out of habit once its owner knows. A guardian that somebody calls warns first and spares whoever backs off or gives in.

This adds to decision 109.

## 130. Dungeons, creatures and hidden things are one part of the land

2026-12-25 · implementation choice, seen in two worlds of sixty years

Dungeons, creatures and hidden things are one part, chosen at founding. Levels come from the seed by a closed formula. What is taken or opened stays so, and lairs may fill again. Creatures follow the senses and weaknesses that tales tell of them. Keepers warn first and spare whoever gives in. Nobody under thirteen is a target. Whoever comes out without a companion raises the alarm.

Seen in both worlds: what is found grows less as the places nearby are searched. In the smaller one, finds had nearly stopped after sixty years.

## 131. An ability can be a module with a body of its own

2026-12-25 · maintainer direction, tried on copies for days and not yet with a real strong mind

What God wishes for is first designed in plain lines, which can be struck out, added to or made harsher, and only then written, in parts, and tried on a copy of the world for some days. A module can bring needs, deeds, a way of life, things, creatures and a semblance: data for body, own skeleton, movements, effects and sounds, checked by the server and built by the page. Its rules run enclosed. One that hangs, throws or floods stops only itself. Whatever is faulty or missing in a semblance shows the plain body.

God chooses whether it spreads with care or without a limit, and is told the danger first. Every gift can be ended for everybody at once. A gift from before can be made whole in place. Nobody under thirteen is harmed, turned or fed on, whatever the wish says. The person inside stays themselves and can resist.

This carries out decisions 122 and 126 for God. The altar and chance do not draw from the generator yet.

## 132. The altar and chance draw from the same generator

2026-12-25 · maintainer direction, tried with 21 rites and 72 people, not yet with a real mind

An ability for the altar is got ready up to a year ahead: written for the person by a mind, put together from parts, made by chance or taken from the stock. The altar never waits, and the stock steps in wherever something does not take hold. What comes from the altar may be small, one idea and its price. Dreams, things, teachers, thieves and the dying hand on the same kind of ability. A name is not used for two living people.

This completes decision 126.

## 133. A body can change, by signs and without a name

2026-12-25 · maintainer direction, followed on copies, the beginning seen in a living world

With the part `strange` a body can become unlike others. Each such change is put together anew: what it gives, what it cannot bear, what it needs, how it passes on and what ends it. Others see signs, and nobody is told a name or a rule. Whatever passes on by itself has a cure that can be found, weakens from hand to hand, and some people do not take it. A need that nobody could still where the person lives is not made. Nobody under thirteen is harmed, turned or fed on, and visitors and players change only by their own yes.

A module that comes by chance or from an altar makes ill when its hunger is not stilled and does not kill by it. A wish of God does what it says.

This adds to decisions 126 and 131.

## 134. The write log stays small, and an open page follows an update

2026-12-25 · implementation choice, seen in a living world

The write log of a world's database had grown to several times the size of the world and was copied into every backup. It is now cut back to 64 MB while the world runs and emptied at a clean stop. After an update an open page loads itself anew when it is connected again, unless somebody is walking in the world or has a sheet open. Then it only says so.

## 135. Changed bodies and modules keep the same bounds

2026-12-25 · implementation choice

A change of the body does not take hold of somebody with child. A need that comes with a body made by chance makes ill when it is not stilled and does not kill, as with modules. Only what was wished for can do that, if the wish says so.

This narrows decision 133.

## 136. What somebody begins stays theirs until it is done

2026-12-25 · implementation choice, tried on copies with a local mind and with a stand-in

What somebody begins at a desk or with parts is remembered as theirs until it is done. At a fast pace at most four thoughts a day in the whole world go to whoever is making something or has heard a voice. Only those who can read sit at the computer. Parts in a crate one carries stay within reach, and a refused wire names the posts it could go to.

Nobody is told what to make. A page has been published on a copy by a local mind's own choice. A finished wire, a program for a device and an own invention have not been seen in free life.

## 137. A changed body stays rare, and old finds lie where people pass

2026-12-25 · implementation choice, seen in two drafts over sixty years

In two villages of about forty-eight with different seeds a spreading body was begun in somebody every three years. On average about a seventh of the people were changed, at most less than a quarter, and more than half of them found a cure. Nobody died of a want, and changed people had as many children as others. Only what wounds, drains, burns, kills, turns or raises the dead keeps a village on watch. Finds that carry an ability lie in houses, archives, ruins and dungeons, and those below no longer hold back the ones above.

This adds to decisions 133 and 135.

## 138. A third way to be understood, and phones at the players' door

2026-12-25 · implementation choice, tried with synthetic voices and simulated devices

Google Chrome's own recognition is a third way to be understood, beside the system's model and GPT-Live. Each person chooses it in their browser. It is never turned on by itself, because the sound of the voice then goes to Google, and the page says so.

Phones and tablets play with two thumbs: the left one walks, the right one looks, and one button names what it would do. The device picks the first picture quality, and a choice made by hand stays. A device without 3D or a microphone is told so before anybody registers. This was tried in simulated Safari and in Firefox, not on a real phone.

## 139. A wish can be written again in full by stronger minds

2026-12-25 · implementation choice, seen with real cloud minds

Whoever holds the directory of a world can ask the running server to write a wish from the shelf again in full, with a bound on what it may use. The result lies beside the old one and is given to nobody. The plan and the rules go to the strongest approved mind, the rest to lighter ones. Every line of the plan is compared with what was written. What nothing carries out is mended once or struck, and the owner sees it.
