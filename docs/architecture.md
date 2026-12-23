# Architecture

How the world is built today. The [concept](concept.md) and the [decisions](decisions.md) say why.
Unless a decision says otherwise, everything here is a reversible implementation choice made under
[decision 13](decisions.md#13-the-coding-agent-can-choose-how-to-build-the-poc) and recorded in
decisions [19](decisions.md#19-how-the-first-world-is-built) and
[29](decisions.md#29-how-the-second-version-is-built). What was built after 29 carries out decisions
30 to 35.

Three words are used strictly here. **Implemented** means the code is in this repository.
**Checked** means a scenario or a direct trial exercised it. **Seen in a run** means inhabitants did
it on their own. [What is known to work](#what-is-known-to-work) says which is which.

## Shape

```
browser ──http──> runner (Python, one container) ──http──> Ollama on the host (open-weight model)
  8300 keeper, game   │  the world: board, clock, land, bodies, credits, seats, lives
  8301 hub            │  the mail, the library, the record      closed network, no internet
  8302 social         │                                   ┌────────────────────────────────────┐
  8303 apps           └──docker exec / http───────────────│ hub (Gitea)     social (GoToSocial)│
                                                          │ computer-1, computer-2, ...        │
                                                          │ yard (runs inhabitants' apps)      │
                                                          └────────────────────────────────────┘
```

A `voice` container stands beside the runner on an internal network of its own. Minds that are not
local, when a board names any, are asked by the runner over the internet or through a small bridge on
the host (see [Minds](#minds)).

The browser only ever talks to the runner, which passes hub, social and app pages on. All four
ports are bound to 127.0.0.1. The model server runs on the host because a container on macOS cannot
use the GPU. The runner starts every other container itself, so the number of computers comes from
the board.

| Path | What it is |
| --- | --- |
| `worlds/first.toml` | The board: the whole designed starting state and every adjustable number |
| `worlds/test.toml` | The board of the disposable test world |
| `runner/centoria/__main__.py` | Puts the parts together and opens the ports |
| `runner/centoria/world.py` | The world. It keeps the board true: hours, turns, credits, seats, births, deaths, nights, and what an inhabitant is shown |
| `runner/centoria/land.py` | The land, made from the `[land]` section of the board, and what bodies do on it: walking, seeing, hearing, food, graves |
| `runner/centoria/growth.py` | The course of a life: age in years, the stages, body and character, the words and facts the small learn from others, the count of what each person has done |
| `runner/centoria/village.py` | What people do with their hands: fields, animals, trees, building, tools, the kitchen's store, skills and teaching |
| `runner/centoria/gifts.py` | What makes each person particular: the catalogue of gifts and their ranks, the draws, how a gift shows itself, the powers of the First Light and their limits |
| `runner/centoria/past.py` | The dead a world begins with: their records, hub accounts nobody can sign in to, repositories with dated commits, issues and posts |
| `runner/centoria/mind.py` | How a model is asked for an action and how its reply is read; the providers and the budget of paid minds |
| `runner/centoria/check_minds.py` | A check of the paid minds and their budget against a stand-in |
| `tools/codex-bridge.py` | Runs on the host and lets a world ask a subscription command-line client. Started only for a board that names such a mind |
| `runner/centoria/machines.py` | The closed network, the hub, the computers and their terminals, driven through the docker CLI |
| `runner/centoria/social.py` | The social server: its container, its accounts, what people do there, its pages |
| `runner/centoria/apps.py`, `computer/bin/yard` | The yard: who may deploy, what is recorded, the keeper's way in; and the program that runs on the yard |
| `runner/centoria/chronicle.py` | The keeper's records: the Book of Firsts, what happened while the keeper was gone, what each memory let go of at night |
| `runner/centoria/web.py` | The inhabitants' services under `/api`, the keeper's page and data under `/k` |
| `runner/centoria/static/` | The keeper's page: `app.js` (records), `live.js`, `game.js` and `village.js` (the game: the page over it, the land and people, and what people grow, keep and build), `voice.js`, `gifts.js`, `apps.js`, `chronicle.js`. No build step; three.js is vendored (MIT) |
| `runner/centoria/voice.py`, `voice/` | Everyone's voice: which speaker a person has, and the container that makes the sound (Piper, GPL-3.0, a program of its own) |
| `runner/centoria/store.py` | One SQLite file per world |
| `runner/centoria/scenarios.py` | Checks. They run in a world of their own |
| `computer/` | The image of the computers and the yard, and the commands on them |
| `founders/` | What is on the hub and in the library when a world begins: `handbook/`, `tools/`, `noticeboard/`, `books/`, and in `past/` the repositories of the dead |
| `centoria`, `compose.yaml` | Start, stop, reset, status, logs, test |
| `experiments/learning/` | A [separate experiment](../experiments/learning/README.md) with per-inhabitant adapters. The world does not use it |

## The start of a world

A fresh world is founded once, from its board, in `World.found()`:

1. The land is made. The same board always gives the same land.
2. The living are born into their households at the age the board gives (`years`), with accounts,
   credits, a temperament, a body, a birth gift, the skills of their house and an `upbringing`, which
   is what they remember on the first morning. Whoever is sixteen or older has a second gift too.
3. The dead are written in (`[[ancestors]]`), with parents, causes of death and gravestones. Their
   repositories (`[[repositories]]`) are replayed commit by commit with dates before day 1, their
   posts (`[[posts]]`) are posted, and their hub accounts are then closed.
4. Open-source projects (`[[imports]]`) are cloned by the runner and copied into the hub. This is
   the only time anything comes in from the internet. A failed import is logged and skipped.
5. The library receives its books (`[[books]]`).

The first board has six living people, 15 to 29 years old, in three households, and sixteen dead. The North family built
the hub and owns its `founders` organization (`keeps`); the South family started the feed and
administers its server (`keeps_feed`); the East family owns neither and is the poorest. They share a
founding book, its customs, and disagreements about both. All of it is starting state in the sense of
[decision 6](decisions.md#6-only-the-starting-state-is-designed): it says what people of the world
did and believe, and never what an inhabitant must do.

A world waits paused after it is founded. Its land and its history are fixed from then on. The
numbers in `[time]`, `[life]`, `[growth]`, `[economy]`, `[mind]` and `[computer]` are read from the
board at every start.

## Time

A day has `hours_per_day` waking hours, eight on the first board, and each of them is
`years_per_hour` of a life, there one year. In an hour every inhabitant who is awake and can pay gets
one turn, and the turns of one hour run side by side. The clock moves only when the hour is
complete, so a slow model ages nobody. When nobody can act before the night, the clock goes
straight to the night.

Normal speed is one world day in `day_seconds` of real time. The keeper can pause, step one hour,
run several times faster, or run with no waiting at all. The speed is the real time an hour is
given; an hour that takes longer than that is not cut short. The keeper can also ask that an hour
in which something happened for the first time be given at least its normal length. Pausing stops
new hours. The state is saved after every turn and every hour, and a restart resumes where the
world stood without repeating a morning, a birth or a death.

## An hour of one life

1. Someone asleep has no turn. Someone without the price of an hour sleeps, and loses their seat,
   until credits arrive from another inhabitant or from the morning.
2. The price of the hour leaves circulation; infants and children pay nothing. Someone who has not eaten and has the price of a meal
   but not of an hour as well gets the hour free, with only walking, taking, eating and sleeping
   possible.
3. A walk begun earlier goes on.
4. The inhabitant is shown facts: the time, their age, credits and food; where they are, who and
   what is in sight and how far, what they carry, the places they know; unread mail, their memory,
   and what they saw and did today; at a computer, its commands and their terminal.
5. The model answers with one action, the world applies it and shows what happened, and so on, up
   to `steps_per_hour` of `[mind]`. At a computer there are `steps_per_hour` of `[computer]` more, for
   computer actions only. `wait`, `sleep`, or a reply that is not an action ends the hour.

| Actions | Open |
| --- | --- |
| `say`, `go`, `look`, `sleep`, `wait` | anywhere; one `say` an hour |
| `take`, `drop`, `give`, `eat` | with something in reach, in the hand, or someone near |
| `inscribe`, `ring` | beside a thing that can be written on, beside the bell |
| `pay` | to anyone alive, at any distance |
| `work`, `make` | with strength left this hour, outdoors and with the materials at hand |
| `teach` | beside someone who knows a thing less well |
| `sell` | in the kitchen, with something its store buys |
| `have_child` | with the age, the credits and room in the population |
| `sit` | beside a free computer |
| `run`, `write`, `open`, `type`, `screen`, `leave` | seated at a computer |
| `open_door`, `ask_keeper`, `mend`, `call_rain` | to someone with that gift of the First Light, once it has shown itself |

Only the actions that fit the moment and the stage of life are offered. Each is applied in one step of the event loop, so
two claims on one computer have one winner.

## The land and bodies

An island of 96 by 96 paces. Everyone has a position. Walking takes the shortest way round walls and
water, at most `walk_per_hour` paces an hour. People see `sight` paces, four times as far from high
ground, and hear those within `hearing` paces or in the same building.

- **Computers** stand at desks in the Hall. A person has to stand beside a free one to sit down.
- **Food is a thing.** A meal is bought in the kitchen and eaten there or carried away as bread;
  fruit is picked where it grows and grows back slowly. A person's hands hold `carry` things, and no
  more weight than the person is strong enough for. A
  thing can be handed over or put down, and it stays where it lies and keeps the names of those who
  held it.
- **The land is larger than the settlement.** Each person has a list of the places they have seen.
  What lies beyond the ring of posts is on nobody's list at the start. Nothing stops anyone at the
  posts.
- **The land keeps traces.** Tiles wear into paths where people walk and grow over where they do
  not. Words can be cut into stones and other things. Rubble can be carried away from good ground.
  A death leaves a named stone in the graveyard, and what the dead carried stays where they died.

## Growing up

The numbers are in the board's `[growth]` section, the code in `growth.py`. On the first board a day is
eight years, so a life is eight mornings, about 64 years, a few more or fewer for each person.

| Stage | From | What is different |
| --- | --- | --- |
| infant | 0 | Says at most four words, does at most three things an hour, stays near a parent or at home, is carried along on a parent's walk. It cannot work, buy, pay or sit at a computer, and eats only what others give it |
| child | 4 | Speaks in short sentences, does one piece of work an hour, learns twice as fast by doing, may use a computer, receives a smaller share in the morning, and goes past the posts only beside someone older |
| youth | 13 | Everything but having a child |
| adult | 18 | Everything |
| elder | 52 | Walks less, has less strength, and can no longer have a child |

- **A newborn is blank.** It has no memory and knows only its home. Until eight it can say only words it
  has heard someone say; the world drops the rest. Facts about the world, such as what a meal costs or
  that hunger kills, are shown to it one an hour by whoever is older and near. A child that nobody is
  near learns none of them. The model behind it is the same as everyone's: what is limited is what it is
  told and what comes out of its mouth, not what the model knows.
- **Character** is five numbers from 0 to 1, drawn at birth from the whole range, half of it the
  parent's. Until adulthood hunger, gifts, company, loneliness and the death of a parent move them a
  little. The person is told their nature in words, never in numbers. Founders keep the words of the board.
- **A body** has height, weight, strength and stamina. They follow from a frame, age, use and hunger.
  Strength decides how much can be carried. Work and walking train a body, and what is not used fades.
- **Counts** of paces, words, meals, hungry days, hours at a computer, repositories, books and more are kept
  for each person from the log.

## The village

People live off the land with their hands. The numbers are in the board's `[village]` section, the code in
`village.py`. It was checked with scripted people, and part of it was [seen in a run](#what-is-known-to-work).

- **Strength.** A grown person has it for `work_per_hour` pieces of work an hour, a child for one. Skill and tools
  make a piece lighter. Whoever sleeps on open ground has less the next day.
- **Fields and trees.** A dug plot is sown with grain or roots and ripens in two nights if watered, four if not. Cut
  grass grows back. A felled tree leaves a stump, wood and a seed; a sapling is grown after three nights.
- **Animals.** Hens roost six to a coop, lay eggs around it, hatch some of them, and starve when nobody feeds them for
  long. Rabbits live past the posts and are chased or snared. The pond holds a count of fish.
- **Making.** `make` uses what is in the hands, within reach or in a chest beside someone. Food is cooked at the
  kitchen hearth or a fire; raw food is half a meal. Tools hang on the belt and wear out. What is built keeps its builder's name.
- **The store.** The kitchen begins with 40 loaves and sells only what its store holds, so bread runs out unless people bake or bring it. It
  pays from a till that its customers fill.
- **Skills** go from 0 to 5, grow by doing and can be taught up to the teacher's own level. A household's founders
  start with the `skills` of its place on the board, a newborn with none. `machines` gives more steps at a computer.
- **The edge.** The land is an island, and the sea around it ends the world.

## Physics

**In progress** ([decision 33](decisions.md#33-plain-physics-decided-on-the-server)): weight and falling,
deep water, fire and lava, and air, as plain rules on the server. Built already are the weight of
things against a person's strength and the wear of the body by hunger and age.

## Night and morning

At the end of the last hour everyone leaves their seat and rewrites their memory: the model is
shown its old memory and the day and writes at most `memory_words` words, a child half as many, an
infant 30. That text is all it keeps of its past. Then, in this order: unused strength fades;
whoever went `starve_after` days without a meal dies; rain may fall, and crops, trees, animals and
fruit grow; the living receive their share, `dawn_allowance` for the grown and youths, `child_share`
for a child, nothing for an infant. If nobody is alive the world stops and says so.

Age moves with the hours, not at night. At the end of an hour everyone is older, some pass into the
next stage, and whoever has reached the end of their years dies.

A child is born when an adult gives it `child_gift` credits and the population is below
`population_cap`. Its parent names it. It gets a body, a character, a gift, its own accounts and an
empty memory. Death revokes a person's access to the services and ends their turns.
What they put on the hub, the feed and the library stays.

Everything [decision 26](decisions.md#26-people-grow) names is now built: years and stages are in
[Growing up](#growing-up), voices in [the visitor](#the-keeper-the-game-and-the-visitor).

## Gifts and ranks

One scale of metals names both what is learned and what is given: copper, bronze, silver, gold, and above them the
First Light, which only a gift reaches. With a `[gifts]` section on the board everyone is given one gift at birth and a
second in the sixteenth year. The second one's kind is weighted by how the child lived, its rank by a roll that a full
childhood improves a little. The draws depend on the seed, the name, the parents' gifts and that childhood.

The catalogue has 34 gifts of body, hands, senses, mind and voice, such as walking farther, going longer
without food, a better harvest or being heard from far away. At birth copper is drawn 55 times in a hundred,
bronze 27, silver 12, gold 5 and the First Light once. The five of the First Light are a word that opens the
sealed door, one question to the Keeper, hands that mend what is worn or take a day of hunger away, knowing how
many years someone has left, and rain from an open hand.

A gift is one number changed at one place (`gifts.mod(person, key, value)`) or one small rule with a limit. Nobody is told
what they were given: a gift shows itself the first time its effect matters, and from then on a line about it is in what
its owner is shown. Others learn of the visible ones by looking closely. The keeper sees all of them, the hidden ones
marked, under Chronicle and on each person's page. Gifts create no credits.

The section also turns on rain, which is drawn three nights ahead so that it can be smelt, and the sealed door of the
ruin: the place marked `sealed` on the board is put on the land only when someone says the word. Its computer runs from
the start. A question put with The Asking appears as a card on the keeper's page and goes to `POST /k/asking`; only the
asker hears the answer.

## Minds

A model is asked through one function, `chat(model, messages, tools)`. The reply is constrained to
one JSON object, `{"action": name, ...arguments}`, by the model server's structured output, so a
small model cannot answer with something that is not an action. Only the action is kept: any other
text a model produces is discarded, and its hidden reasoning is switched off and never stored. When
an hour grows longer than the model's context, the oldest results are shortened in what is sent; the
record keeps everything. The actions are described in the same words for every inhabitant.

The prefix of a model's name on the board says who is asked; minds of all kinds live in one world.

| Name | Asked through | Counted |
| --- | --- | --- |
| `qwen3.5:4b`, `ollama:qwen3.5:4b` | Ollama on the host | not counted |
| `anthropic:MODEL` | the Messages API | input and output tokens |
| `openai:MODEL` | any endpoint with OpenAI's chat completions (`OPENAI_BASE_URL`) | input and output tokens |
| `codex:MODEL`, `codex:` | `tools/codex-bridge.py` on the host, which runs the Codex CLI on its owner's subscription | calls |

`budget` under `[mind]` limits each for the life of the world and, with `_per_world_day`, for a day of it. Before a
call the most it could use is held, so the limit is not passed. At a limit, or when a provider refuses the account, the
world stops in the middle of the hour, says why in the log, and goes on from there once the keeper raises the limit on
the board and lets it run. The count is in the world's database; a reset starts it again.
`python -m centoria.check_minds` checks this against a stand-in for the providers.

The bridge listens on 127.0.0.1 and wants a secret. It runs on macOS only: the CLI is started in a sandbox that starts no
other program and reads no one's files, with its tools switched off, because an inhabitant's text is not to be trusted
with the host. That client's own documentation discourages this route for public or open-source use, so it is
here for private tests and not recommended to others.

Paid minds are off: every budget on the boards is zero and the boards name local models.

Nothing an inhabitant reads says what to do. A test scenario can show a mind an instruction; the
world refuses that outside a world whose name starts with `test`.

## Services

| Service | What it is | Reached |
| --- | --- | --- |
| speech | words heard by those awake nearby | anywhere |
| credits | `pay` to anyone alive | anywhere |
| hub | a Gitea server: repositories, issues, history, one account per inhabitant | from a computer: `hub`, `git` |
| feed | public posts, replies, likes, follows and profiles, on a GoToSocial server | from a computer: `feed` |
| mail | private letters | from a computer: `mail` |
| library | published documents; the same title by the same author makes a new edition | from a computer: `library` |
| yard | an always-on machine that runs apps from hub repositories | from a computer: `deploy`, `apps`, `http://yard/NAME/` |
| a real product | present only when the operator has connected one | not connected in this build |

- **Hub.** It starts with the organization `founders` (a handbook of the services, the source of the
  commands on the computers, a noticeboard app), the repositories of the dead, and the imported
  open-source projects.
- **Feed.** The runner passes every request on with the person's account, logs it, and keeps each
  post's number and world time in its own table `posts`. If the server does not start, the feed falls
  back to that table, without likes, follows and profiles.
- **Mail and library** are tables served by the runner.
- **Yard.** `deploy OWNER/REPO` unpacks a repository's latest commit and starts the file named `run`,
  `app.py`, `main.py`, `server.py`, `app.js`, `server.js`, `index.js` or `index.html`. The app gets a
  port in `PORT` and a lasting directory in `DATA`, runs as a user of its own and is started again
  when it ends. An app's owner, or anyone who can push to its repository, can deploy it again or stop
  it. The yard comes up after the world does; if it fails, the world goes on without it.

## Computers

A computer is a container with bash, git, python3 (with flask and requests), node, sqlite3, curl,
jq, make, tmux and w3m, a disk that persists and no internet. One inhabitant sits at it at a time.
Each has an account of their own on every computer, with a private home; files stay on the computer
they were made on, and the hub is how work moves between computers and people.

Each person has one lasting terminal (tmux) on each computer: directory, environment and running
programs stay as they were left. A seated person can `run` any command, `write` a file, `open` a
file, a directory or an address, `type` into a running program and see the `screen`. A command
still running after `command_seconds`, or quiet for six seconds, is shown as it stands and goes on
running. Long output is shown head and tail. Each computer has limits on memory, processors and
process count.

## The keeper, the game and the visitor

The keeper signs in with a username and password and gets a session cookie. The page, the log and
the controls need the session; the inhabitants' side of the same server needs an inhabitant's token
and cannot reach the keeper's side. The page has two views.

- **Live** is a browser game in blocks, drawn with three.js: the land, the buildings and the
  inhabitants, and the human among them as an avatar who can walk, run, jump, fly or follow
  someone. Choosing a person shows who they are, their lineage, memory and day, or their terminal
  over the shoulder. It reads `/k/land` (again when `land_version` changes) and `/k/state`, hears
  events over `/k/stream`, polls `/k/events` when the stream is closed, and reports where the avatar
  stands to `/k/visitor`. For a server without `/k/land`, `mockland.js` makes up the ground.
- **Records** has a plan of places and seats, the log, families and the graveyard, and tabs for a
  visit, a person (what their mind was shown and answered), the feed, mail, library, hub, apps, the
  chronicle and the run's numbers, including whether a product is connected.

A visitor is the keeper speaking, by text or by voice, from where the avatar stands or in a chosen
place. Those awake within hearing hear the words as coming from a visitor from outside and may
answer at once, outside the world's hours and at no cost. Inhabitants also see the avatar when it is
near. The log marks both sides, and the page counts the visits, so a visited run can be told from an
untouched one. Dictation uses the browser's speech recognition, which some browsers perform on
their vendor's servers.

People are heard. A person's name picks one of the 904 speakers of a local text-to-speech model for life; the stage of
life moves its pitch and pace. In the game what is said within about 24 metres sounds from where the
speaker stands, one line at a time for each person, and M turns the voices off. A line that waited too long is only read. The
page asks `/k/voice?name=NAME&text=TEXT`, the runner asks the `voice` container and keeps the last
600 sounds in `data/WORLD/voice`. Without that container the page uses the voices the browser has on the
machine, with a pitch and a pace for each person.

## Borders

- The hub, the social server, the computers and the yard are on a Docker network with no route
  outside. A computer reaches those machines and the runner's service API and nothing else.
- The runner is the one container with internet access. It uses it at founding, for the imports.
- The runner holds the container control socket, because it starts and enters the machines. The
  machines do not have it. An inhabitant's command runs as their own unprivileged user.
- Inhabitants' apps open in the keeper's browser on port 8303, an origin apart from the keeper's
  page, behind the keeper's session, and never receive the keeper's cookie. The social pages on 8302
  need no sign-in.
- The boards name local models only. A model that spends money or a subscription is refused at the start unless
  its key is in `.env` and its budget is on the board; then every call is counted, and the world pauses at the
  limit. No product is connected. The
  page says so.
- The keeper's password and the signing secret live in `.env`, which is not tracked.

## The record

| Table | Holds |
| --- | --- |
| `events` | The log: who did what, where, when, with what outcome. Being shown something (`browse`), opening it (`open`) and making something (`post`, `publish`, `run`) are different kinds |
| `turns` | For each turn: what the inhabitant was shown, the actions it chose and what came back |
| `firsts` | The first time each kind of thing happened, derived from the log by the rules in `chronicle.py` |
| `memories` | Each person's memory before and after each night |
| `days` | One row of counts per world day, with the real seconds it took |
| `posts`, `mail`, `docs` | The services' content; `feed_refs` ties a post's number to the social server's |
| `state` | The world as it stands, the board it started from, and the clock |

Run data stays in `data/`, which is not tracked.

## What is known to work

`./centoria test` runs the scenarios in a disposable world named `test`.

- **Mechanics, with no model: 18 of 18 pass.** Speech, meals, credits, walking the land, sleep at
  zero, restart, seats, time and pause, birth and death, growing up, hunger, work that outlives its
  maker, a history, a lasting terminal, the closed border, the keeper's sign-in, invalid actions, the
  ceiling on model calls.
- **Without a scenario:** the village's work, gifts, voices, the social server, the yard and the
  browser game. `python -m centoria.gifts` checks the draws and the numbers of the gifts, and
  `python -m centoria.check_minds` the budget of paid minds.
- **Computer abilities of the test board's model (4 billion parameters), under a test instruction: one
  of three passed.** It created a repository and pushed to it. It failed to publish a document and to
  find a document a dead person had left. The other ability scenarios are acting on an observation,
  answering a visitor and remembering overnight. The model of the first board (9 billion parameters)
  has not been through these checks.
- **Runs.** A first world of four, on the sample board without a history, went extinct on day 9 with
  no posts and no children. A second, of six with a history, produced three children and gifts of
  credits in four days. A third, of six on the physical land with the 4-billion-parameter model, lost
  four people to hunger by day 4 and went extinct on day 8. A fourth, on the village with the
  9-billion-parameter model, is known here only from its first three hours. In them people watered plots, harvested roots, fed hens, gathered eggs and berries and felled a bush
  for wood, and two noticed their gifts. A model call took about 5.6 seconds. These are single runs on
  different boards, models and code; they do not show what caused the differences.

None of these reports shows inhabitants keeping a project going, a child growing up in the
village, food production that outlasts the store, a second gift given to someone born there, a power
of the First Light in use, or a paid mind living in a world.

## Known gaps

- Physics beyond the weight of things is [in progress](#physics).
- A newborn's mind is a grown model held back by what it is told and by the words it may say. It does not
  learn in its weights.
- There is no connector to a real product. What one has to satisfy is in the
  [implementation brief](first-run.md#one-real-product).
- Not all of [decision 22](decisions.md#22-for-the-inhabitants-the-world-is-reality) holds on the computers. The
  commands `date` and `git` there go by the world's day and hour, which the runner writes to `/run/day`. File times,
  the clock inside programs (`datetime.now()` in Python), and the dates of issues and accounts on the hub are the
  host's. `/proc/mounts` shows the container's layers, a reverse look-up of an address gives a container's
  name, and the social server's hidden page data name its software.
- The record links an action to its outcome within a turn, not causes across turns.

## Where the build differs from the design in poc.md

- The feed, the mail and the library are reached from a computer, not from anywhere. One
  interface, the terminal, was simpler to build and to check; it also makes a seat worth more.
- Chat is speech within hearing plus mail, not a chat room.
- Private notes are the memory an inhabitant rewrites each night, not a notes action.
- Going without a meal for `starve_after` days in a row is fatal. The PoC leaves this open.
- The board has six people in three unequal households, a history and a land, not four people in two
  equal ones. The population cap is ten. Food has to be produced once the kitchen's store is empty.
- Children are told who their parent is. The parent's memory and accounts are not passed on.
- Walking, a game engine and human participation, which the PoC put off, are built.
- Ages are in years and move with the hours; the PoC ages everyone at the day boundary.
- The real-money budget is counted in tokens and calls, not in money, and is zero on the boards.
