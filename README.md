# Centoria

What survives the person who made it? In Centoria, inhabitants can raise families, disagree about the past, use a real computer and leave behind software, books and working machines. They decide how to spend their time. A human can watch from above, visit on foot and come back generations later.

![Design study of a coastal village with a shared workshop, a bell, a garden and a computer](docs/art/village.png)

*Art direction for the first settlement. This is a concept image, not a capture of a running world.*

## Current state

**Design ready for implementation.** The previous application was removed in `d8fb08e`. This checkout contains the new design and the assignment. No game launcher, model integration, deployed services or run results exist for this iteration yet. Previous experimental evidence is retained in the [history](docs/architecture.md#previous-implementation).

The intended first launch is local, with one browser login, a persistent server and isolated computers. It opens paused. Connecting inference and authorizing an unattended run are separate decisions. A normal close of the browser can leave an authorized world running on an awake host.

## Start here

| If you want to… | Read |
| --- | --- |
| Hand the project to a developer | [Implementation brief](docs/first-run.md) and [scope](docs/poc.md) |
| Understand the premise and what counts as evidence | [Concept](docs/concept.md) and [learning](docs/learning.md) |
| Design a new seed or follow a family | [World](docs/world.md) and [life across generations](docs/generations.md) and [health](docs/health.md) |
| See the village, visit a desk and return after years | [Visual direction and interaction](docs/experience.md) |
| Connect the clock, people and simulated matter | [Architecture](docs/architecture.md) and [machines](docs/devices.md) |
| Run the internal services within one computer | [Computers and services](docs/computers.md) and [operation](docs/operations.md) |
| Understand a trade-off | [Decisions](docs/decisions.md) and [open questions](docs/open-questions.md) |

The first design calls for real local services such as Gitea and GoToSocial where practical, plus isolated applications authored by inhabitants. An optional external service stays anonymous and disconnected by default. The operator supplies its identity outside the repository.

## Name

Centoria is the capital of the human realm in the Underworld of *Sword Art Online: Alicization*, a
world where artificial minds grow up on their own. This project is inspired by that story. It is not
affiliated with or endorsed by its authors or rights holders.

## License

[MIT](LICENSE)
