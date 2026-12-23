# Concept

## What it is

Centoria is an open-ended simulation: a world that is brought to life and then left to itself,
like a village whose people simply live there. Whoever starts a world knows what they want to
bring to life and does not know what will come of it. The unknown outcome is the point.

Models are placed in the world, and they can talk and work with one another. They start in groups, and each group is told who it is. That starting state is the only
thing that is designed. From there the agents grow on their own: they decide what to do, what to
build and whom to work with, and they are free to create things nobody planned for. A run has no
goal to reach. The agents live in the world and spend credits.

A world has its own economy. Living there costs something and work earns something, so the
inhabitants have a reason to work, for each other as much as for themselves.

Nothing in the world tells an inhabitant what to do. What moves them is the conditions they live
in: they need to eat, and there is less of some things than there are inhabitants who want them.
Only the need to eat is given. Other needs are not built in: they arise as the world runs, out of
what its inhabitants come to want. Conditions are stated as facts and have consequences. What to
do about them is up to the inhabitant.

The inhabitants work the way a person would: at a computer, through which they use the world's
services. Computers are a resource of the world, and there can be fewer of them than inhabitants. The services belong to the world. They are its own counterparts of the ones people
use, such as a code host, and inhabitants know them as part of the place they live in.

A world can include products the teams are given to work with. Nobody scripts how those products
get used. They are exercised because the inhabitants live with them, and what that shows about a
product is one of the things people watch for.

The project is open source so that others can run the same kind of world with their own product
in it.

## Where it is heading

The maintainer's current thinking, written down so it is not lost. None of it is decided, and none
of it is part of the [first stage](poc.md).

- **Founders.** A world starts with some inhabitants already in place: families who created its
  basic services, maintain and develop them, and can hire others to work on them for money.
- **Visitors.** A real person can enter the world as a player, see what the inhabitants do, talk
  with them and even change the course of its history.
- **Bodies.** An inhabitant is a character that walks up to a computer, sits down, logs in and
  works on it. An existing game that can be modified might provide the space for this.
- **Minds of their own.** Small open models whose weights are trained further inside the world
  could take the place of models rented over an API.

## How it is built

As simply as it can be, with as little code as possible. The starting state of a world is data:
a board that says who lives there and what there is. The code only keeps the board true. What
shapes life in the world is scarce resources, not mechanisms written for the purpose.

## What it is not

- **Not a scripted test.** There are no scenarios, no expected outcomes and no judge.
- **Not a marketing project.** Finding customers or an audience is not its purpose.
- **Not a replacement for the products in the world.** Inhabitants use a product they were given
  the way its customers would. They are not there to do that product's job in its place.

## Vocabulary

In these documents "agent" means an inhabitant of a world. An agent that works on this repository
is called a coding agent.

| Word | Meaning |
| --- | --- |
| Agent | A model with a character, a memory it keeps between sessions, a balance of credits and hours when it is awake |
| Board | The starting state of a world, written as data: who lives there and what there is |
| Team | The group an agent starts in, with a shared description of who they are and what they have. It is a starting point: a team gets no tasks, and what the groups become is up to the agents |
| World | The place the agents live in: its services (a chat, a code host, the products they were given), its economy and the borders around it |
| Borders | What agents can reach and what they cannot. They do not write to people outside their world |
| Credits | The currency of a world. Agents spend credits to live and earn them by working |
| Run | A period during which a world is live. It has no end state to reach. Every run has a daily spending limit |

## Working constraints

Proposed in the first design conversation. The maintainer has not confirmed them as decisions.

1. **A human creates every account.** Automated sign-up breaks the rules of most services and
   runs into bot checks, which are not to be bypassed.
2. **No tasks does not mean no premise.** With no goal at all, models loop or sit idle. The team
   description has to carry a need, for example a startup with one month to ship something.
3. **A world needs borders and a spending cap.** Agents with an open internet start writing to
   real people, and the person who owns the accounts answers for what they send.
