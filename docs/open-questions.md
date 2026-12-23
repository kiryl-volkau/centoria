# Open questions

[Decision 13](decisions.md#13-the-coding-agent-can-choose-how-to-build-the-poc) delegates
implementation choices for the proof of concept. A choice for one run does not settle the design for
every world. The choices made so far are in decisions
[19](decisions.md#19-how-the-first-world-is-built) and
[29](decisions.md#29-how-the-second-version-is-built). Change them when a run gives a reason to.

## The largest open ones

- **Which model is the smallest that can keep a project going?** The default, with 4 billion
  parameters, passed one of three computer abilities: it created a repository and pushed. Publishing
  a document and finding a dead person's document failed. No larger model has been measured here.
- **How long should a life be, in real time and in turns?** Eight days of eight hours leave few turns
  in which to learn, build and teach. Years and stages of life
  ([decision 26](decisions.md#26-people-grow)) need a scale, and it decides how many generations one
  observation can cover.
- **Should adapters per inhabitant replace the nightly notes, or join them?** The
  [first experiment](learning.md#what-has-been-tried) speaks for notes as the store of facts. Whether
  weights are better at habits, style or a practised skill was not measured.
- **How is the real product connected?** It has to reach a world without internet, exchange work with
  a hub the product cannot see, and enter by a cause that belongs to the world
  ([decision 22](decisions.md#22-for-the-inhabitants-the-world-is-reality)). The
  [brief](first-run.md#one-real-product) holds the requirements.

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
- What does a history do to a world? The two runs so far differ in more than their history, so
  they cannot say.
- Should a visitor be able to do more than walk and talk, such as pay, carry things or sit at a
  computer? What may a visitor say about the outside, given decision 22?
- Should the feed, the mail and the library be usable away from a computer, as the PoC design has it?
- Should the clocks of the computers and the hub show the world's time?
- When do newcomers trust a book over a popular post? Can skills survive removal of notes? See the
  [learning experiments](learning.md).
- Should the README keep its full explanation of the name?

These questions do not block implementation. Record new decisions in [decisions.md](decisions.md).
