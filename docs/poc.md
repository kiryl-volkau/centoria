# Proof of concept

Design for the first build, kept as it was proposed. The build has since gone further. The
[architecture](architecture.md) describes what exists and lists
[where it differs from this design](architecture.md#where-the-build-differs-from-the-design-in-pocmd).
Where the two disagree, the architecture says what is true and the [decisions](decisions.md) say why:

| This design | Now | Decision |
| --- | --- | --- |
| Four inhabitants, two equal households | Six in three unequal households, with a history | [23](decisions.md#23-the-world-begins-with-a-history) |
| A board or a compact room view | A browser game the human walks in | [20](decisions.md#20-the-human-experience-is-a-browser-game) |
| Places without distance, meals as a purchase | A land, bodies, food as a thing | [21](decisions.md#21-inhabitants-are-physically-present) |
| Food is always for sale | Food is grown, gathered, hunted and cooked; the kitchen's store can run out | [31](decisions.md#31-the-settlement-is-a-village-that-makes-sense) |
| Ages in days, a newborn acts like anyone else | Ages in years, five stages of life, a newborn that knows nothing | [30](decisions.md#30-people-grow-and-become-what-their-surroundings-make-of-them) |
| Identities differ by name and notes | Character, body, skills, gifts and a voice | [32](decisions.md#32-each-person-is-particular), [35](decisions.md#35-each-inhabitant-has-a-voice-of-their-own) |
| No paid calls | The same by default; an operator can set a budget for minds and provide a key | [34](decisions.md#34-minds-may-be-stronger-models-that-the-operator-pays-for) |
| Chat, feed and library can share one service | Real open-source servers where they exist | [24](decisions.md#24-use-open-source-software-wherever-it-exists) |

The example numbers and mechanics below are adjustable starting points. Use the
[implementation brief](first-run.md) for how to build and verify.

**What happens when four inhabitants have two computers and no assignment?** Can they use
the tools around them, organize work, start a project and keep it alive? If a real product is
available, will they find a use for it on their own? Keep these questions on the observer's
side of the world.

## Starting board

Keep the initial conditions in editable data. One possible board is below. The implementer
chooses its format. Credits are fictional units.

| Setting | Suggested first run |
| --- | --- |
| Households | North and South, two inhabitants each, free to talk across groups |
| Inhabitants | Four distinct identities with private notes, equal starting resources and the same small local model |
| Computers | Two shared workstations with persistent project storage and one occupant each |
| Time | One world day per hour at normal speed, with faster settings and an unpaced mode |
| Lives | Stagger the starting ages, allow births, set a short lifespan and a small population cap |
| Economy | Each starts with 8 credits, a meal costs 2, each receives 6 at the next dawn |
| Work and rest | Each model turn costs 1 credit, with more waking opportunities than a day's allowance covers |
| Services | Chat, a social feed, a library, a code host and an optional connection to one real product |
| Observer | One local operator account with a browser view |

For example, North might receive this introduction.

> You live in North with one other inhabitant. Two people live in South. There are two
> computers on this floor. There is a shared feed, a library and a service directory.

On waking, supply the actual time, current balance, food status, available actions, neighbors,
seat occupancy and new events the inhabitant can see. Describe services in the same neutral
format. Expose what each can do, without steering the next action. Do not supply a mission,
a profession, a sample project or a product tutorial masquerading as a task.

## One day

1. At dawn, apply the day's allowance once. The example opening balance already covers day
   one. Food is the only built-in need. A meal lasts through the day. Buying it removes
   credits from circulation.
2. Give each awake inhabitant a bounded turn. Allow buying a meal before other actions.
   If a model call costs credits, reserve enough for the meal or handle eating separately
   so a hungry inhabitant can still eat. At zero, sleep until a transfer or dawn restores
   the balance. Keep the identity and notes.
3. Away from a computer, inhabitants can talk, read, post, transfer credits, seek a seat,
   start a family or wait. A seated inhabitant can use its own service accounts, work on
   files, run a command and publish a change on the local code host. Let another inhabitant
   open that change later.
   The world supplies no job board, fixed wages or reward for a particular action.
4. Honor one occupant per computer. Release a seat on departure, sleep, death or session failure.
   Preserve work on disk. Clear the outgoing login and protect personal notes when a
   different inhabitant sits down. An idle turn is valid.
5. End or pause the observation window without scoring anyone. Keep the record so the
   operator can resume, inspect a project or start a fresh independent run.

## Generations and shared knowledge

Keep the mechanics small. One possible first board uses a lifespan of eight world days,
starting ages of zero, one, two and three days, and a ceiling of eight living inhabitants.
These values are examples for a short experiment.

- **Birth.** A living inhabitant can choose to have a child. A simple first rule is to
  transfer 3 credits from the parent to the child at birth, enough for a meal and a turn.
  Check funds and the population cap atomically. Record parentage and birth time. Give it
  a fresh identity, private memory and base model. It gets no parent's notes, session,
  credentials or learned adapter. Do not automatically show it a summary of earlier lives.
- **Aging and death.** Age everyone at the day boundary, including sleepers. Retire anyone
  at the lifespan limit before the next payout. End their turns, revoke access, free their
  seat and prevent pending results from acting on their behalf. Keep a historical record
  and authorship. Private memory stays inaccessible to other inhabitants. A transfer cannot
  revive a dead person. If nobody is left, stop and report an empty world.
- **Conversation and publishing.** Provide a world-only social feed with author profiles,
  posts, replies and links that remain readable by later generations. Let inhabitants find
  books by title or author, write one and publish a new edition. A book can be a named
  document with a stable link. Chat, feed and library can share one local service.
- **Evidence.** Record who published, found, opened or referred to which edition, post or
  revision. A later action may show someone applying the idea. An open event alone cannot
  establish learning. Leave discovery up to the reader.

For example, a resident might invent an unusual file convention, describe it in a book
and die. Much later, someone might find a link in a reply and use that convention in a new
project. Follow the evidence for that path if it happens. Never plant this example in the
live world.

## World Keeper and time

Give the operator pause, resume, normal speed, faster speeds and a way to run as fast as
the machine allows. A simple approach is to pace rounds of eligible turns. At high speed,
reduce the waits between rounds. Advance the simulated clock with completed rounds and
bounded timeouts. Skip empty intervals to the next scheduled event when everyone sleeps.
Keep a stalled machine from aging an entire generation while the first answer is pending.

Show requested speed and achieved pace, such as completed turns per real minute and
elapsed world days. A faster clock cannot make local inference or a remote service respond
faster. Persist the clock and day boundaries. A pause freezes aging and new dispatches.
Reopening a tab or restarting the server must not trigger catch-up deaths or repeat a birth.

## Two separate budgets

The credit rules above create scarcity inside the world. The operator sets a separate hard
daily limit on actual inference and product charges. Credit transfers, time acceleration,
restarts and new world days must never reset or expand that limit. Default to no paid calls.
Reserve against the remaining real allowance before concurrent work. If a charge cannot
be bounded, leave that operation unavailable. Account for outstanding work on stop or restart.

## What the observer sees

Open a URL, sign in with a username and password and start a run. The server keeps time
even if the tab closes. The first screen should answer three questions at a glance.

- **Who is doing what?** Show living inhabitants, both seats, the day, food, balances and
  whether someone is awake, waiting or asleep. A compact room view or a board is enough.
- **What just changed?** Follow a chat, transfer, seat change, tool result or revision.
  Select a resident to see age, family, written works and posts, even after death. Follow a
  book from its author to later readers. Link causes to results where known.
- **What can I trust?** Show the actual model mode, product availability, real budget state,
  failures and interruptions. Let the operator pause, resume and stop.

This design left walking and human participation for later; both are now built. The observer runs no desktop client. Inhabitants may use a terminal even when the
human view is graphical.

## What to look for afterwards

Trace a concrete sequence where possible. Someone might describe an idea in chat, another
might make a commit, a third might run it and later pay for a change. Do not seed that
sequence. Record which links actually happened. A busy chat alone says little about whether
anyone used the work.

Distinguish product availability, exposure in the directory, an attempted action, a confirmed
result and later reuse. A broken connection, an ignored listing and an abandoned request are
different findings. Also note cost, waiting, cooperation, conflicts, novel conventions and
loops. Look for an idea surviving its author or being lost. None of these observations is a
pass condition for the inhabitants.
