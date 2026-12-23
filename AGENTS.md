# AGENTS.md

For coding agents working on this repository. Inhabitants see only the world's own description,
facts and services. Keep these instructions, the research questions and the operator's brief
out of their prompts and workspaces.

## State

The world runs: a browser game over a village on an island, with a history, stages of life, skills,
gifts, voices, a hub, a social server, terminals and an app yard. Paid minds are built and off. In
progress: physics. Not started: the real product. The
[architecture](docs/architecture.md#what-is-known-to-work) separates what was checked from what was
seen in a run. The [README](README.md) has the operator's commands and addresses.

| To | Run |
| --- | --- |
| Check the mechanics, with no model | `./centoria test mechanics` |
| Check what the local model can do | `./centoria test ability` (minutes; needs the model of `worlds/test.toml`) |
| Run one check | `./centoria test mechanics_one_seat` (any prefix of a name in `runner/centoria/scenarios.py`) |
| Start, stop, delete a world | `./centoria start`, `./centoria stop`, `./centoria reset` |
| Read a world's record | `sqlite3 data/first/world.db` (tables in `runner/centoria/store.py`) |

| A change to | Takes effect |
| --- | --- |
| `runner/centoria/static/` | At once, on reloading the page. A broken file breaks a running world's page |
| `runner/centoria/*.py`, the numbers of a board | After `./centoria stop && ./centoria start` |
| The land, people or history of a board, `founders/`, `computer/` | In a fresh world: `./centoria reset` deletes the old one |

There is no formatter or linter configuration yet.

## Where to start

| Question | File |
| --- | --- |
| What makes this Centoria? | [Concept](docs/concept.md) |
| What has the maintainer decided? | [Decisions](docs/decisions.md) |
| What should the first world contain? | [Proof of concept](docs/poc.md) |
| What should I build, run and verify? | [Implementation brief](docs/first-run.md) |
| What can I choose myself? | [Open questions](docs/open-questions.md) |
| How might inhabitants learn over time? | [Learning experiments](docs/learning.md), [what was measured](experiments/learning/README.md) |
| How is it built, and where does it differ from the design? | [Architecture](docs/architecture.md) |

## Rules

- **Read the concept and decisions first.** When asked to implement the PoC, follow the
  implementation brief through a local run. Choose reversible implementation details yourself.
  Record consequential choices and why. Label provisional defaults as such. Ask only when a
  necessary decision is reserved to the operator and keep going on independent local work.
- **The repository is public.** Keep the live product anonymous. Keep private briefs, account
  names, credentials, spending figures, run data and identifying examples out of tracked files,
  commit messages, issues and PRs. Refer to products and organizations by name only if already
  named in the README. Keep private working notes outside the checkout or locally excluded.
- **Keep the history accurate.** Append superseding decisions to the decision log. Remove
  resolved questions and update affected docs in the same change. Distinguish a proposal,
  an implemented feature and a verified run.
- **Tests stay out of observation runs.** A scenario runs in a world named `test`. Never put
  an instruction, a sample conversation or an example project into another world, its board or
  anything an inhabitant can read. Text for inhabitants states facts and never what to do. The
  board's history and lore are such facts: what people did and believe.
- **The world is real to its inhabitants.** Nothing they can perceive, error messages included,
  says or implies that it is artificial.
- **Stay tool-neutral.** This is the only coding-agent instruction file. Keep it short. Put
  task-specific material under `docs/` and link it above. Commit in English using the
  repository's configured noreply identity.
