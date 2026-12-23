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
