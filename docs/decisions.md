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
