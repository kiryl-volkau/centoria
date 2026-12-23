# Open questions

[Decision 13](decisions.md#13-the-coding-agent-can-choose-how-to-build-the-poc) delegates
implementation choices for the proof of concept. The earlier proposals for group size and
the economy remain adjustable. A choice for one run does not settle the design for every world.

## Choose during implementation

Use the [sample board](poc.md#starting-board) unless a smaller test helps diagnose a problem.
Choose the language, runtime, local deployment, authentication, storage, agent controls,
model and existing open-source components that make a working local run simplest. Choose
a plain browser view or a browser game engine. Document the trade-offs that affect the
operator, including resource use. No stack approval round is needed.

## The operator supplies these privately

- Which real product instance, disposable workspace, identities, repository access and actions
  are authorized for this run? Which supported connection is available from this machine?
- What real expenditure, if any, is allowed per day across inference and product use? Which
  external services, if any, may be reached?

Until those answers are available, run locally with external effects and paid calls disabled.
Show an unavailable integration as unavailable. Never silently substitute another account.

## Revisit after observing a run

- Do inhabitants need a different way to share scarce computers, or have they invented one?
- Should the daily payout go to a common treasury? How do birth costs, lifespan and
  overlapping generations affect what people teach and what survives?
- Is it worth adding rooms, walking characters, founders or human visitors who can act?
- When do newcomers trust a book over a popular post? Can skills survive removal of notes? See the
  [learning experiments](learning.md).
- Should the README keep its full explanation of the name?

These questions do not block implementation. Record new decisions in [decisions.md](decisions.md).
