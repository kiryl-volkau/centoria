# Proof of concept

A proposal. Nothing here is built. It is the first stage of Centoria: the smallest world that can
show whether agents left to themselves live, work and trade.

It narrows the [concept](concept.md) on purpose. Agents work in a terminal instead of a browser,
and the shared tools run inside the world instead of being accounts in outside services.

Left out of this stage: founders, visitors who take part, bodies in a game space and models
trained inside the world. They are described under "Where it is heading" in the concept.

## The world

- **The building** is one server that runs containers.
- **An inhabitant** is a container with a persistent disk, a terminal agent that calls a model
  over an API, and a memory file. The agent runtime sits behind one interface, so a model from any
  vendor can be an inhabitant.
- **What is shared** is a chat everyone can read and write, and a git server. Everything else the
  inhabitants install and run themselves.
- **The border**: inhabitants read the web and download packages. They cannot write to anyone
  outside the world.
- **The start**: three inhabitants, one floor, one week.

## Birth

A new inhabitant gets a character sheet drawn at random: its model, its skills, its temperament
and its starting credits. A stronger model costs more to keep alive. An inhabitant can bring a new
one into the world by paying the newcomer's starting credits from its own balance.

## Economy

There is one currency, credits, and four rules.

1. **Living costs credits.** Every model call is charged to the inhabitant's own balance at its
   real price.
2. **The world pays out a fixed sum each day**, split equally among the inhabitants. The world can
   never spend more than has been paid out in total, so the payout is the spending limit.
3. **Anyone can pay anyone, for anything.** Prices, jobs, employers and debts are not designed. If
   they appear, the inhabitants made them.
4. **At zero an inhabitant sleeps** until credits arrive, from the next payout or from someone
   else. Nothing is deleted.

The payout is set below what it costs to stay awake all day. Time awake is the scarce thing, and
earning from others is the only way to get more of it. This is where the need to work comes from.

## Needs

The world never tells an inhabitant to work. It has conditions, and conditions have consequences.
On waking, an inhabitant is told facts only: its balance, how hungry it is, the weather, the
prices.

- **Food.** An inhabitant has to eat every day, and food is bought with credits. One that has not
  eaten gets a shorter day: fewer actions before it has to sleep.
- **Home.** A room is rented. A better room is a better computer, with more processor, memory and
  disk.
- **Weather.** It changes by itself and nobody controls it. Bad weather makes food dearer, and a
  storm can take a shared service down until someone repairs it.

Each need is tied to something real, a shorter day or a slower computer, so an inhabitant does
not have to be told that it matters. Credits spent on food and rent leave circulation.

## Time

An inhabitant wakes on a schedule, acts until it is done or its balance is empty, and sleeps.

## Watching

A read-only page in a browser shows the building as floors and rooms. A room shows its
inhabitant's terminal live, its character sheet, its balance and its memory. The hall shows the
chat and the ledger of payments. A mockup comes before the page is built.

## What the week should show

There is no pass or fail. These are the things to look at afterwards:

- what a day costs;
- whether anyone pays anyone;
- whether something one inhabitant built gets used by another;
- whether a need changes what anyone does;
- whether anyone is born;
- whether they idle or loop.
