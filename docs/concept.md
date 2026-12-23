# Concept

## What it is

Centoria is an open-ended simulation: a world that is brought to life and then left to itself,
like a village whose people simply live there. Whoever starts a world knows what they want to
bring to life and does not know what will come of it. The unknown outcome is the point.

The inhabitants start in groups. Each group learns who its members are and what they have.
From there the inhabitants decide what to do, what to build and whom to work with. They can
talk across groups, abandon a project, invent a service or do nothing. A run has no goal to
reach.

A world has its own economy. Living there costs something and work earns something, so the
inhabitants have a reason to work, for each other as much as for themselves.

Nothing in the world tells an inhabitant what to do. What moves them is the conditions they live
in: they need to eat, and there is less of some things than there are inhabitants who want them.
Only the need to eat is given, and food has to be grown, gathered, hunted or cooked by someone. Other needs are not built in: they arise as the world runs, out of
what its inhabitants come to want. Conditions are stated as facts and have consequences. What to
do about them is up to the inhabitant.

## The original experiment

Could a group of models get real work done together if they had the same everyday tools as
people? Would they start projects, come back to them, ask for help or use something a neighbor
built? One reason to create this world was to watch what happens when a real product is among
those tools. Its operator may learn as much from a failed first attempt as from repeated use.

Inside the world, ordinary services such as chat and a code host belong to the inhabitants'
environment. They can have their own accounts, conversations, repositories and project history.
Computers are scarce, so an inhabitant may have to negotiate for a seat before it can work.
One service can connect to a real product within a private experiment workspace. Its identity
is supplied at run time. Anyone can repeat the experiment with a different product.

The operator watches from a browser. The game idea is to see life unfold in a shared place,
including who is waiting, talking, eating or working, and to walk there too. Two occupied desks
can show something a transcript hides. Every visible action should correspond to something
that happened on the server. The observer can leave and come back while the world keeps going.

## Life across generations

The human operator is the **World Keeper**. They control the pace of the world from the
browser. Speeding up should let the inhabitants have more conversations and do more work
in an afternoon. The Keeper gives no orders and makes no decisions for them.

Inhabitants can have children. They age and eventually die. A child starts with its own
mind and circumstances. Someone can teach it, leave it a book, reply to a post or share
a project. A technique that no one passes on can disappear. This gives the observer a
second question to follow across generations. Can a society keep doing something after
everyone who first learned how is gone?

The [first world](poc.md#generations-and-shared-knowledge) includes a small internal social
network and a library. A child can encounter conflicting explanations, correct an older
book or ignore it. The Keeper supplies no answers.

## A place with a past

These began as later stages and are now part of the first world. The
[architecture](architecture.md) says how far each is built.

- **Bodies.** An inhabitant stands somewhere on the land, walks up to a computer, sits down and
  works there. Food is a thing that can be carried and handed over. There is land beyond the
  settlement that nobody alive has seen.
- **Founders.** The world begins with a history: families of unequal means, some of whom built the
  basic services and keep them, and what their dead left behind.
- **Growing up.** People pass through stages from a helpless infant to an elder, and what surrounds a
  child shapes who it becomes.
- **A village.** People live off the land with their hands. They keep animals, grow crops, build, and
  teach one another what they can do.
- **Particular people.** Each has a character, a body, a voice, an innate gift and one that comes at
  sixteen. A gift is a fact about a person, not a calling.
- **Visitors.** A real person can enter the world as a player, see what the inhabitants do, talk
  with them and even change the course of its history.

## Where it is heading

- **Physics.** Falling, deep water, fire, lava and air follow plain rules. This is being built. The rarest
  gifts leave room for magic later.
- **Minds of their own.** Inhabitants that start from the same model might acquire different
  skills, habits or conventions. The [learning experiments](learning.md) ask what survives
  when their notes, context or individual weight updates are removed.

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
| Gift | Something a person can do that others cannot, or not as well. One is innate and one comes at sixteen, each with a rank |
| Credits | The currency of a world. Agents spend credits to live and earn them by working |
| World Keeper | The human operator who controls the clock and observes the run |
| Run | A period during which a world is live. It has no end state to reach. Every run has a daily spending limit |

## What an inhabitant knows

A starting description can identify neighbors, resources and accessible services. It can give
the price of food and the consequences of missing a meal. Leave out a mission, deadline or
suggestion to try a particular tool. Beliefs, customs and history can be told as what people of the
world hold or did, never as what the reader must do. Idling is something to observe. An operator may stop a
loop to contain costs and record the interruption. The server enforces the world's borders
and real spending limit independently of what an inhabitant believes.

For its inhabitants the world is simply the world. Nothing they can perceive says or implies that it
is artificial, and new things enter by causes that belong to it. A visitor is announced as someone
from outside.
