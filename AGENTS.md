# AGENTS.md

For coding agents working on this repository. Inhabitants see only the world's own description,
facts and services. Keep these instructions, the research questions and the operator's brief
out of their prompts and workspaces.

## State

Design only. The first runnable change must document the actual setup, start, stop and check
commands here and update the [README](README.md) with the operator's quick start.

## Where to start

| Question | File |
| --- | --- |
| What makes this Centoria? | [Concept](docs/concept.md) |
| What has the maintainer decided? | [Decisions](docs/decisions.md) |
| What should the first world contain? | [Proof of concept](docs/poc.md) |
| What should I build, run and verify? | [Implementation brief](docs/first-run.md) |
| What can I choose myself? | [Open questions](docs/open-questions.md) |
| How might inhabitants learn over time? | [Learning experiments](docs/learning.md) |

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
- **Stay tool-neutral.** This is the only coding-agent instruction file. Keep it short. Put
  task-specific material under `docs/` and link it above. Commit in English using the
  repository's configured noreply identity.
