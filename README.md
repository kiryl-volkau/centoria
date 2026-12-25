# Centoria

What survives the person who made it? In Centoria, inhabitants can raise families, disagree about the past, use a real computer and leave behind software, books, houses and working machines. They decide how to spend their time. A human can watch from above, visit on foot and come back generations later.

![Design study of a coastal village with a shared workshop, a bell, a garden and a computer](docs/art/village.png)

*Art direction for the first settlement. This is a concept image, not a capture of a running world.*

## Current state

**Playable on one computer.** People of all ages live their days, talk, work, care for one another, grow old and die, with or without a window open. Habits carry ordinary hours and a language model decides what matters to each person, on your own machine if you like. A world can be two villages on islands or an endless land drawn from a seed, with several peoples, a lost age, places under the ground, property and rule, and countries of the dead. People can dig, build by their own plans, make tunes, trade and forget, and some have abilities that nobody thought of beforehand. The owner can take on the role of God, and other people can come in person. Each of these is a part. Most are chosen when a world is founded, eight can also join one that already has a history. They were tried on drafts and copies, and one world has been living with all of them for a short time. There are no results about what such a society does over generations. The [architecture](docs/architecture.md#what-exists) lists what exists, what was observed and what is missing. The application before the restart was removed in `d8fb08e`, and its observations stay in the [history](docs/architecture.md#previous-implementation).

## Run it

You need Node 26 or newer and pnpm 10. [Ollama](https://ollama.com) with a small model gives people minds without any account, Docker adds the settlements' computers, and macOS the voices and dictation.

```sh
pnpm install
pnpm start
```

Open <http://localhost:8300>, choose a username and password, and enter the one-time code from `data/setup-code.txt`. The world is paused. Turn on a local model in the System panel, or connect an account and set its limits, which start at zero. Press Resume to watch from above, or enter the world and walk. `pnpm stop` saves and closes. [Operating one world](docs/operations.md#commands) covers the first run, away mode, data locations and recovery.

```sh
pnpm worlds              # list the worlds
pnpm world valley        # prepare another one, then choose its parts and seed in its config.json
pnpm start valley        # found it and open it
pnpm door status valley  # who can reach it besides you
```

The settings of a new world are in [founding a world](docs/operations.md#founding-a-world). Other people can come in person through a [door of their own](docs/operations.md#the-door-for-other-players). It is shut until you open it. Before you run a newer version on a world you care about, read [updating a world](docs/operations.md#updating-a-world).

## Read more

| If you want to… | Read |
| --- | --- |
| Understand the premise and what counts as evidence | [Concept](docs/concept.md) and [learning](docs/learning.md) |
| Found your own world | [Settings and parts](docs/operations.md#founding-a-world), [boards](docs/board.md), [world](docs/world.md), [life across generations](docs/generations.md) and [health](docs/health.md) |
| See the village, visit a desk and return after years | [Visual direction and interaction](docs/experience.md) |
| Know how the clock, people and matter fit together | [Architecture](docs/architecture.md), [memory](docs/memory.md) and [machines](docs/devices.md) |
| Look inside the settlements' computers | [Computers and services](docs/computers.md) and the [devices notes](devices/README.md) |
| Understand a trade-off | [Decisions](docs/decisions.md) and [open questions](docs/open-questions.md) |
| Continue the work | [Contributor instructions](AGENTS.md), [original brief](docs/first-run.md) and [scope](docs/poc.md) |

Each settlement has a real code host (Gitea) and a small local service for mail, posts, documents and applications. An optional external service stays anonymous and is not implemented beyond a disabled placeholder.

## Name

Centoria is the capital of the human realm in the Underworld of *Sword Art Online: Alicization*, a
world where artificial minds grow up on their own. This project is inspired by that story. It is not
affiliated with or endorsed by its authors or rights holders.

## License

[MIT](LICENSE)
