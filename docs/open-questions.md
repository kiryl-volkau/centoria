# Open questions

[Decision 13](decisions.md#13-the-coding-agent-can-choose-how-to-build-the-poc) delegates
implementation choices for the proof of concept. The earlier proposals for group size and
the economy remain adjustable. A choice for one run does not settle the design for every world.

## Chosen during implementation

The stack, the model, the board's numbers and the browser view were chosen for the first build
and are listed in [decision 19](decisions.md#19-how-the-first-world-is-built). They are
reversible. Change them when a run gives a reason to.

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
- Is it worth adding walking characters or founders? Should a visitor be able to do more than
  talk, such as pay or sit at a computer?
- Should the feed, the mail and the library be usable away from a computer, as the PoC design has it?
- Which model is the smallest that can keep a project going on a computer?
- When do newcomers trust a book over a popular post? Can skills survive removal of notes? See the
  [learning experiments](learning.md).
- Should the README keep its full explanation of the name?

These questions do not block implementation. Record new decisions in [decisions.md](decisions.md).
