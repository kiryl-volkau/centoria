# AGENTS.md

For any coding agent working on this repository, whatever tool runs it. The [README](README.md)
says what Centoria is. This file holds only what the README does not say.

It is not for the agents that live inside a Centoria world. Those get a team description from the
world's definition, which does not exist yet.

## State

There is no code, no build and no test suite yet: the repository holds the idea and its
documentation. The change that adds the first runnable thing also adds its build and check
commands to this file.

## Where things are written down

| Question | File |
| --- | --- |
| What Centoria is, what it is not, what the words mean | [docs/concept.md](docs/concept.md) |
| What was decided, by whom and why | [docs/decisions.md](docs/decisions.md) |
| What the first stage is and how it would be built | [docs/poc.md](docs/poc.md) |
| What is still undecided | [docs/open-questions.md](docs/open-questions.md) |

Read `docs/concept.md` before proposing a design. Its "What it is not" section lists the
misreadings this project has already had to correct.

## Rules

- **The repository is public.** Keep credentials, account names, spending figures and private notes
  out of it, and name a product or an organization only if the README already names it. Private
  working notes live in files listed in `.git/info/exclude`.
- **Open questions are the maintainer's to answer.** Build only on what `docs/decisions.md`
  records. When work needs an answer from `docs/open-questions.md`, stop and ask; do not settle
  it in code or in a document.
- **Decisions are recorded where they are made.** A decision taken during a session gets its entry
  in `docs/decisions.md` in the same change, and its question leaves `docs/open-questions.md`.
- **Documents describe what exists.** Label a proposal as a proposal. Update a document in the
  same change that makes it untrue.
- **Stay tool-neutral.** This file is the only agent instruction file. Add no file or directory
  that exists for one vendor's tool. Something only some tasks need goes in a document under
  `docs/` and gets a row in the table above.
- **Keep this file short.** It holds what an agent cannot learn from the README or the code. Add a
  line when an agent has made the mistake that line prevents.
- **Everything committed is in English.**
