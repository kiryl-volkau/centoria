# Operating one world

The sections up to [updating a world](#updating-a-world) describe what exists. The rest is the design it follows.

## Commands

Requirements: Node 26 or newer, pnpm 10, Docker for the settlements' computers and Ollama for minds without the cloud. macOS supplies the local voices and the dictation. Whatever is missing, the world still opens and says so. Without any mind people live by habit alone.

```sh
pnpm install
pnpm start     # build the page if needed, start the server in the background, print the address
pnpm status
pnpm stop      # save, stop the containers and leave everything resumable
pnpm worlds    # list the worlds, the open one is marked
pnpm world valley path/to/board.json   # prepare another world, the board is optional
pnpm voice 60  # allow 60 minutes of the paid live voice, asks for the key without showing it
pnpm voice off # remove the key
pnpm compare   # what the people of each village did, side by side. Also: pnpm compare valley 7
pnpm start valley                      # close the open world and open that one
pnpm realm valley       # add a realm to a closed world that has the part `rank`
pnpm door status valley # who can reach the door for other players
pnpm typecheck          # check the types of the whole program
```

The first start with Docker builds four images. This needs a network connection, several gigabytes and some minutes. The world opens before that finishes.

| Step | What happens |
| --- | --- |
| Sign in | Open <http://localhost:8300>. The first visit asks for a username, a password of at least ten characters and the one-time code from `data/setup-code.txt`. The server listens on this machine only |
| Before a run | The System panel holds the account connection, approved models, limits, away mode and the state of the computers |
| Local minds | `pnpm start` starts Ollama for this machine if it is not running yet. Turn on the models you have in the System panel. They cost nothing and have no allowance. A larger and a smaller one can be used together |
| Connect | Optional, for cloud minds. Press the button for the cloud account in the System panel and finish on the provider's page, then approve the models that people may use. The provider decides which accounts and uses are eligible |
| Set limits | They concern cloud minds only. All allowances start at zero. Enter decisions per run, decisions per five hours and tokens per run, then save. Saving starts a new allowance period. **Everything in the cloud** sets models and limits in one step, and your click approves them. See [cloud minds](#cloud-minds) |
| Begin and pause | Press Resume, choose a pace, press Pause at any time. The space bar does the same in the Keeper's view |
| Leave | Without away mode the world pauses one minute after the last window closes. With it, the run continues until a limit, a stop date or a fault |
| Restart | `pnpm stop`, then `pnpm start`. The first world reopens paused. A world made with `pnpm world` has `"resume": true` in its configuration and goes on by itself when away mode is on. It opens at normal pace. An optional `"pace": "day"`, `"week"` or `"max"` beside it lets an unattended world open at that pace instead. A visitor who enters brings it back to normal pace |
| Speak | Hold V as a visitor. macOS asks once for the microphone. Each language needs the system's own dictation model, which the System panel names when it is missing |

## Where things are kept

| Path | Content |
| --- | --- |
| `data/config.json` | Port, board, parts, seed and the other settings below. See [boards](board.md) |
| `data/world.sqlite` | The world and its journal |
| `data/world.sqlite-wal`, `-shm` | The write log of the database. What was changed last may stand only here. It is cut back to 64 MB while the world runs and emptied at a clean stop |
| `data/checkpoints/` | The last two checkpoints and the last clean stop. One is made every ten minutes and one at closing |
| `data/players.json`, `data/players-used.jsonl` | Accounts and invitations of other players, and what was done with rights. Only with a door |
| `data/door/` | Certificate and key of the door, if the terminal made them |
| `data/minds/` | Provider sign-in and personal recall indexes, readable by the owner of this machine's account only |
| `data/devices/` | Generated secrets and controller state for the computers |
| `data/server.log` | Startup, pauses and faults, without credentials |
| `data/worlds/<name>/` | The same files for every further world. The login stays in `data/operator.json` and `data/current` names the world to open |
| `data/ollama.log` | Output of the model service if `pnpm start` started it. `pnpm stop` ends only a service that it started |
| Docker volumes labelled `com.docker.compose.project=centoria-…` | Files, repositories, mail and applications of each settlement |

Set `CENTORIA_DATA` to keep a world in another directory. No command deletes a world. To restore a checkpoint, stop the server, move `data/world.sqlite` away together with its `-wal` and `-shm` files, and put the checkpoint in its place. A checkpoint must never lie beside the write log of another state. The Docker volumes are not part of a checkpoint.

## Founding a world

`pnpm world valley` prepares a directory with a `config.json` and founds nothing yet. What the world is made of is written there before its first start. Afterwards the parts and the seed belong to the world and the file no longer changes them.

```json
{
  "port": 8300, "computers": true, "resume": true,
  "parts": ["programs", "great_works", "rank", "mastery", "beyond", "rite", "divine", "players", "peoples", "land", "wits", "old_times", "deeps"],
  "seed": "any words",
  "realm": true,
  "wits": { "shares": [80, 13, 6, 1], "care": [50, 35, 15] }
}
```

| Setting | Meaning |
| --- | --- |
| `parts` | Named parts of the engine the world is founded with, see the table below. Without it the world has none of them. An unknown name stops the founding |
| `later` | Parts for a world that already has a history, such as `["music", "strange"]`. It is read at every start. See [parts that can join later](#parts-that-can-join-later) |
| `seed` | 1 to 60 characters. With `land` it draws the whole land. Without it one is drawn |
| `board` | A [private board](board.md). It goes before endless land, and its places are used instead |
| `larger` | Adds the larger population of a board that has one |
| `realm` | Founds a realm with a castle among the peoples. Needs `land`, `rank` and `great_works` and no private board |
| `wits` | In a hundred births, how many get each of four kinds of mind, and how many think hastily, carefully or thoroughly |
| `computers` | Whether the settlements' containers are used |
| `resume`, `pace` | Whether the world goes on by itself when away mode is on, and at which pace: `human`, `day`, `week` or `max` |
| `away` | Away mode of a new world. Later the System panel decides |
| `players` | The door for other people, best written by `pnpm door` |

These parts are chosen at the founding and stay for good. Only the door of `players` can also be given to an older world.

| Part | What it adds | Read |
| --- | --- | --- |
| `land` | Endless land from the seed instead of islands | [World](world.md#endless-land) |
| `peoples` | Four peoples with bodies and tendencies of their own | [World](world.md#peoples) |
| `wits` | A kind of mind and a care given at birth | [Generations](generations.md#a-mind-given-at-birth) |
| `old_times` | A lost age, its finds and old arts | [World](world.md#a-lost-age) |
| `deeps` | Places under the ground, hidden finds and creatures | [World](world.md#under-the-ground) |
| `rank` | Property, bonds, rule and laws | [World](world.md#rank-and-property) |
| `mastery` | Depth of skill, techniques, orders and knights | [World](world.md#mastery-and-knights) |
| `great_works` | Castles, halls, mills, bridges and roads raised from plans | [World](world.md#great-works) |
| `programs` | Powers that carry a small program | [Architecture](architecture.md#programs-inside-the-world) |
| `rite` | The giving at sixteen. Works only together with `programs` | [World](world.md#the-giving-at-sixteen) |
| `divine` | The role of God for the owner | [World](world.md#god) |
| `beyond` | The countries of the dead | [World](world.md#the-countries-of-the-dead) |
| `players` | Other people in person | [below](#the-door-for-other-players) |

A new world opens paused. `server.log` says what it was founded from.

### Parts that can join later

These eight lay nothing out at the founding. A new world names them in `parts` like the others. A world with a history takes them with `later` in its `config.json` and an ordinary restart. Any other name in `later` stops the start and says so.

| Part | What it adds | Works only with | Read |
| --- | --- | --- | --- |
| `own_plans` | Buildings that somebody thinks up, room by room | | [World](world.md#buildings-by-own-plans) |
| `delve` | Cellars, wells, passages, mines and rooms that people dig | `deeps` | [World](world.md#digging) |
| `money` | Exchange by worth, debts, and whatever may come to pass as money | `rank` | [World](world.md#exchange-and-money) |
| `memory` | Memory that fades by detail, is strengthened by use and knows the people somebody met | | [Memory](memory.md) |
| `looks` | People see, describe and mistake each other by what shows of a body | | [World](world.md#how-people-see-each-other) |
| `music` | Tunes that are found, learned, changed and lost, on instruments that sound by their size | | [World](world.md#music) |
| `strange` | Abilities nobody thought of beforehand, the ways by which they come, and bodies that are no longer like others | `programs` and `rite` | [World](world.md#abilities-nobody-thought-of) |
| `modules` | Abilities with a body, deeds, a way of life and an appearance of their own | `programs` and `rite`. God's own need `divine`, those of the altar and of chance need `strange` | [Architecture](architecture.md#abilities-as-modules) |

- **Without what it needs** a part is accepted and stays quiet. Nothing warns about this, so check the table.
- **Switching on** changes nobody who lives there. `memory` works out once from the kept record whom people have met. `strange` and `modules` prepare something in the background before anything can happen.
- **Taking a name away again** leaves what was made and puts the part to rest. A changed body keeps its look and has neither its strengths nor its weaknesses. All of it returns when the part does.
- **Going back** to an older program may be impossible afterwards. Keep a copy from before.

All eight were tried on copies first and have since been switched on in a living world. How far each has been watched there stands with its description.

## Cloud minds

They are optional. Allowances are counted for any five hours and for the whole allowance, in decisions and in tokens. The panel shows how many people have which mind and what the last five hours cost.

In a world with the part `wits` a decision is counted in plain thoughts. One plain thought is one of the common kind, thought hastily. A rarer or more thorough mind costs more of them. The weights start from an estimate and are corrected by measured use, so the number you enter is a number of plain thoughts and not of requests.

| Rule | How it works |
| --- | --- |
| Even pace | What is left of the five hours is spread over the time that is left. A restart leaves no debt |
| Lending | What the dear minds leave unused is lent to the common ones and returned on demand. The dear minds have at most half of the allowance, less when there are few of them |
| Somebody inside | People in sight of a visitor come first, and whoever stands in front of them before everybody. A talk with somebody from outside is counted apart and takes nobody's own turn. Those out of sight have a smaller share meanwhile, and whatever the people nearby leave |
| The last twentieth | Kept for the common mind answering whoever is inside |
| Slow answers | If a mind has not begun to answer a visitor after about two seconds, a quicker one is asked as well, and whoever begins first has the word. A thorough mind gets a few seconds more |
| New abilities | Questions about them take at most a hundredth of the five hours and never more than six. What God asks for goes at once |

When a limit is reached, the provider refuses or the network is gone, people go on by habit and the panel says why and when it is tried again. The world does not stop for this. If you allow it, local models think for everybody meanwhile. The computer gets warm then.

The one-step button starts with 300 decisions in five hours, 5,000 decisions and 50,000,000 tokens in one allowance and four requests at once. All of it can be changed.

## The door for other players

Another person enters through a separate port with an account of their own. They never use the owner's sign-in. The door is open only while time runs as in life.

1. Found the world with the part `players`, or give an existing one a door with `pnpm door here valley`.
2. Choose who can reach it, in the terminal. Each choice is written to `config.json` and holds from the next opening of the world.
3. On the page **Players** of the world, let players in and make an invitation link. It is shown once. It can be limited in uses and days.

| Command | Who can reach the door |
| --- | --- |
| `pnpm door status valley` | Says how it stands and changes nothing |
| `pnpm door here valley` | This computer alone |
| `pnpm door house valley` | Devices in the same network, with a certificate the command makes for 90 days. It explains what this opens and asks for a typed sentence first. `--own` takes a certificate you already have |
| `pnpm door internet valley` | People elsewhere, through a private network or a tunnel that you set up yourself and that passes on the players' port only |
| `pnpm door off valley` | Nobody |

Leave the name out for the open world. The players' port is the world's port plus one. Never pass on the owner's port.

By default eight players may be inside at once. Each comes first for 30 answers of residents and 20 minutes of recognised speech an hour. Rights are given one by one: powers, making things, weapons, computers, seeing as the Keeper, pace, guests, or all of them. No right covers the account of the models, keys, files, limits, stopping or deleting a world, or giving rights.

## Updating a world

A world is opened by whatever version of the program is started. Tables and settings that a newer version needs are added once at opening. An update switches no part on. Only [eight parts](#parts-that-can-join-later) and a door can be given to a world with a history, and only by you. What belongs to no part, such as the [workbench](devices.md#the-workbench), comes with the update. If the containers' images have changed, the next start builds them again.

1. `pnpm stop`. It saves the world and writes `checkpoints/clean-stop.sqlite`.
2. Copy the world's directory while it is closed. For a world that is running, `sqlite3 <world>/world.sqlite ".backup <copy>/world.sqlite"` gives a consistent database. Copy `config.json`, `minds/`, `devices/`, `players.json` and `door/` too. `minds/provider/` and `door/` hold secrets. Docker volumes have to be saved with Docker.
3. Keep the program that ran the world, so that you can go back.
4. Run the four fingerprint scripts below with the new program, and `pnpm typecheck`.
5. Try the new program on the copy first, with `CENTORIA_DATA` naming it, another `port` in its `config.json` and without `minds/provider/`. The copy then has no cloud account and cannot spend an allowance.
6. `pnpm start`. It builds the page anew when the page's files have changed.

An open page notices the new version as soon as it is connected again. Seen from above it loads itself anew. While somebody walks in the world or has a sheet open it only says so, and they load it again when it suits them.

While a world runs, never copy `world.sqlite` as a file. Part of it stands in the write log, and a copy without that is old or broken. The `.backup` command above takes both together.

Land, old history, dungeons and the countries of the dead are computed from the seed and not stored. A changed formula would move the ground under people who live there. Each formula has a number that is kept with the world, and these scripts print a fingerprint of it for fixed example seeds.

| Script | Expected |
| --- | --- |
| `node ops/landprint.ts` | form 1, `c7c0b58e` and `0450850b` |
| `node --disable-warning=ExperimentalWarning ops/oldprint.ts` | version 1, finds `4399d1d5` and `b5086727`, places `99d2f66e` and `69980b02` |
| `node ops/deepprint.ts` | way 1, `13911757` and `0a6748c8` |
| `node ops/beyondprint.ts` | form 1, `18c773e0` |

A different value under the same number is a fault. A wanted change gets a new number beside the old one, see [decision 105](decisions.md#105-the-formulas-of-a-generated-world-are-closed). A world with an unknown number, or whose ground has moved at its homes, refuses to open and is left as it was.

## First launch

Build for one local machine. Start with a single documented command, persistent named volumes and loopback-only administration. Detect occupied ports, an unavailable container daemon, architecture mismatches and missing optional providers. Report what is missing. Never overwrite an existing configuration or connect a previous run's accounts automatically. Use a local password with a secure hash and an expiring session. Local sign-in does not authorize provider usage.

Start paused. The Keeper reviews the board, initial food, population, available providers, profiles and actual usage limits. Connect inference only through a supported opt-in route. Voice and external product access are separate. Default external use is zero. A missing connection yields a visible setup state. Never populate a world with staged conversation while waiting.

## Provisional resource envelope

These are starting ceilings for a machine with 64 GiB of memory. They are not benchmarks, simultaneous guarantees or a reason to claim capacity. Use separate accounting for host services and the container budget. Reserve headroom for the OS, browser and coding tools. Make limits editable before observation.

| Workload | Initial ceiling | What happens when full |
| --- | --- | --- |
| Simulation, database and physics | 2 CPU cores and 3 GiB | Lower requested acceleration, then pause at a consistent event boundary |
| Two occupied desks including browser, editor and terminal | 1 CPU core and 2 GiB each | Queue another occupant locally. Stop abandoned displays without killing deployed software |
| Per-island repository, library, feed and internal routing | 1 CPU core and 2 GiB combined per island | Show degraded service, retain files and backlog within limits |
| Build pool | One job at a time, 1 CPU core, 1 GiB and 90 wall seconds | Report job error, keep the previous healthy release |
| Hosted applications | Two active slots per island, each 0.25 CPU, 256 MiB and 64 processes | Refuse a new deployment explicitly or let an authorized maintainer choose what to stop |
| Firmware | 256 KiB source and 32 KiB durable state per board, 8 MiB guest heap, aggregate workers 512 MiB | Bound wake rate and instruction time. Stop a faulty controller visibly without freezing the world |

Start with a 16 GiB total container ceiling if available. Keep the simulation outside that pool when running on the host. Check actual capacity before provisioning. If the machine has less headroom, reduce active desktops or app slots explicitly. Keep separate per-island storage quotas. Begin with 2 GiB per desk, 2 GiB shared service storage per island and 256 MiB writable state per hosted application. Warn at 80% of a quota. Keep at least 15 GiB free on the host. Pause new writes before exhaustion. Never delete resident work or history automatically to free space.

## Time and limits

Offer pause, human time, one simulated day per minute, a week per minute and maximum safe pace. Display target, achieved simulated days per minute, population, decisions waiting, active mechanisms, pending service calls and current limiter. A week per minute means 10,080 times normal speed. A continuously active 60 Hz scene would demand 604,800 physics steps per real second. Update sleeping things at their next threshold. Never skip a possible witness, interruption, contact, signal or irreversible health event.

Reserve each external call against remaining wall-clock caps before dispatch. Track turns, tokens, concurrency, retries, session totals and an optional monetary cap only where units and prices are known. Apply both per-run and rolling real-time limits. No fallback billing. If cost cannot be bounded for a required money limit, disable that route. Set a stop date, a wall deadline and a maximum population. Pause on disconnect of an essential provider, unmet authority, storage pressure or exhausted allowance. Report which limit stopped the run and where to resume.

## Away and recovery

Explicitly enable away mode. After the last visitor leaves and a short grace period expires, keep the service alive at the selected pace. Unheard speech is text plus duration. No client rendering or voice synthesis. Active controllers, social posts, jobs, households and health still matter. Closing a tab alone never authorizes new spending. An awake server is required. Do not treat machine sleep or a host restart as elapsed civilization. No catch-up births, losses or injuries during an outage.

Rotate consistent checkpoints with a journal cursor and service volume manifest. Keep two recovery checkpoints plus the most recent clean stop, within a configured reserve. Freeze new mutations, drain or record outstanding receipts, then checkpoint. Validate compatible board and schema versions before resuming. Reopen paused unless the operator has chosen otherwise for that world. Never erase a world to solve a failed migration.

## Keeper's first observation

For an initial observation, use the small board and a finite short horizon. Extend it when the operator chooses. The Keeper can leave a world unattended, return, read the [chronicle](experience.md#returning-after-a-long-absence) and inspect the reasons for any pause. Before a long run expose food availability, population viability, disk headroom and real usage projection based on observed calls. No invented throughput or projections from missing data.
