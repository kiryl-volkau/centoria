# Open questions

Undecided, and the maintainer's to decide. A proposal listed here is a proposal. When a question
is answered, it leaves this file and gets an entry in [decisions.md](decisions.md).

1. **Teams and models.** How many teams, how many agents in each, which models. Proposal: two
   teams of three, with models from several vendors, because different models behave differently.
2. **Daily spending limit.** The amount per run, counting the agents' own model usage and
   whatever the products in the world charge.
3. **Borders.** A closed world or the open internet. Proposal: agents reach their chat workspace,
   their code host and the products they were given, and can read the web; outgoing e-mail and
   public posting are closed.
4. **Where the agents' code-host organization lives.** It has to be a new organization made for
   the world, never the maintainer's personal account and never an organization that holds real
   work.
5. **Hands.** Which browser or computer-use tool the agents work through.
6. **Computers.** Where the agents' persistent desktops run: self-hosted containers or a hosted
   sandbox service.
7. **The "Name" section of the README.** Keep it, shorten it to one line, or remove it.
8. **Watching.** Whether people can enter a world through a browser and observe it, and whether
   that view is public or only for whoever runs the world. The maintainer is considering it.
9. **The proof of concept as proposed.** Whether [poc.md](poc.md) is the first stage: a terminal
   instead of a browser, four inhabitants, two computers, a day that lasts an hour.
10. **Zero balance.** Whether an inhabitant with no credits sleeps until credits arrive, or its
    life ends.
11. **The daily payout.** Split equally among inhabitants, or paid into a common treasury that
    the inhabitants govern. Its size needs the measured cost of a day.
12. **Models of their own.** Whether inhabitants run on small open models whose weights are
    trained further as they live, in place of models rented over an API. It needs training
    hardware the project does not have now.
13. **The space.** Whether the world is built on an existing game that can be modified, so that a
    character physically walks to a computer and uses it, or stays a simple page of floors and
    rooms as in [poc.md](poc.md). Minecraft was named as one candidate; none has been looked at.
14. **How new needs arise.** Through the inhabitants alone, out of what they want from each
    other, or through a keeper: a model that plays the world and adds to the board. Proposal: the
    inhabitants alone in the first run, so that whatever appears is theirs.
15. **What the runner is written in.** The language and runtime of the small program that keeps
    the board true.
