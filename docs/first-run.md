# Implementation brief for the first run

Use this assignment when the maintainer requests implementation. The [world design](poc.md)
describes the experience. The [decision log](decisions.md) gives you discretion over the stack.

**Status.** Steps 1 to 5 below are implemented, step 6 is not: no product is connected. The
[architecture](architecture.md#what-is-known-to-work) says what was checked and what was seen in a
run. This brief remains the source for connecting the product and for a rebuild from nothing. For a
rebuild, decisions 20 to 35 come on top of it. In the proof of concept a working result comes before
test coverage ([decision 27](decisions.md#27-for-this-proof-of-concept-a-working-result-comes-before-ceremony)).

> Build the smallest local Centoria world I can sign into and watch from a browser. Give me
> control of time and let me follow what survives across generations. Choose the stack.
> Run it, inspect what happens and fix the failures you find. Give me the URL, repeatable
> commands, evidence from the run and the limits of what you verified. Keep private operator
> instructions out of the public project.

## What to deliver first

Aim for one working path from login to an observed model action and its consequence. Work
in the order that gets you there fastest. Avoid spending the first iteration building a
general platform.

1. **Start locally.** After any documented one-time setup, one command should bring up the
   server and its dependencies on one machine. Prefer existing open-source components where
   they save time. A local container stack is a reasonable default. Use a cluster only if
   it makes setup easier. Explain any model download, license, hardware need or manual step.
2. **Open the world.** Serve a browser-only experience with simple username/password access.
   Provision the initial operator privately. Protect both the page and the underlying events
   and controls. Run the clock and model turns on the server. Give the World Keeper start,
   pause, speed, resume and stop controls. Show the [observer view](poc.md#what-the-observer-sees).
3. **Let inhabitants act.** Load the [board](poc.md#starting-board) as data. Run real model
   turns with individual notes, bounded actions and observable outcomes. Support a small
   locally hosted open-weight model. Pick one that can demonstrate the actual tool protocol
   on the machine. Serial inference with shared weights is fine. A fixture can exercise the code.
   Label it clearly and keep its events separate from observations of model behavior.
4. **Give them working services.** Provide local chat and a code host with world-only
   identities. Let a seated inhabitant create, change, run and share a small project.
   Another can inspect or extend it. Reuse existing tools or implement a narrow local
   equivalent. A feed of invented commits cannot demonstrate this capability.
5. **Let generations overlap.** Implement [birth, aging and death](poc.md#generations-and-shared-knowledge).
   Give residents a social feed, replies and a library of authored books. Keep works and
   shared projects readable after death. A new resident has to encounter them in the world.
6. **Connect the product when configured.** Follow the private operator brief and verify
   the supported integration surface. Keep the world usable when that connection is absent.
   Keep a small record of what each inhabitant actually experienced for
   [later experiments](learning.md). The first run needs no training infrastructure.

## One real product

The product is the one live external application under observation. Familiar surrounding
services stay inside the world. Give the product an ordinary directory entry only when
usable. Leave discovery and use to the inhabitants. Keep its real name, connection details
and any vendor-specific setup in operator-supplied private configuration or a private
integration outside this public repository.

Use only the dedicated experiment workspace and capabilities authorized for this run.
Check how the real product can exchange work with a local world. A remote worker cannot
assume access to the operator's local code host. If necessary, start with a supported
exchange of self-contained inputs and results. Do not invent endpoints, expose the local
network or quietly substitute a personal repository to make the demo work.

For a live check, verify access and the smallest permitted round trip separately from the
inhabitants' run. Record an external reference and a confirmed result or failure locally.
If the product runs asynchronously, preserve pending work across reconnects, surface any
question to its originating inhabitant and check the previous request before resubmitting.
Report which of these stages were actually exercised. If access is missing, finish the
local run and state exactly what is required for a connected run.

## Keep the world bounded

- Enforce access in the executor. Treat model output, code and tool results as untrusted.
  Confine commands and their child processes to the world. Keep host files, the host's
  container control socket, operator credentials and other workspaces out of reach.
- Keep external access closed by default. Permit only the explicitly configured paths,
  including any actions delegated through the product. No public posting, outside
  recipients or ordinary work accounts. Keep secrets out of model context, logs and exports.
- Enforce the [two budgets](poc.md#two-separate-budgets). Bound turns, retries and tool
  duration. Stop dispatching on pause. On stop, release seats, end local work and surface
  any remote operation that could not be cancelled.
- Record run, time, actor, action, target, outcome and relevant artifact or cost. Link
  retries to the same operation. Distinguish requests from confirmed changes. Keep raw
  run data private. Do not collect private model reasoning.

## Prove the mechanics, then observe freely

Use disposable checks to verify the following. Never put a test scenario, a prompt, a sample
conversation or a project prepared as an example into the observation run. The history on the board,
with the works of the dead, is starting state
([decision 23](decisions.md#23-the-world-begins-with-a-history)).

| Check | Evidence to inspect |
| --- | --- |
| Browser access | Signed-out requests cannot read events or control a run. Login works. Closing and reopening the tab recovers the live state. |
| Scarcity | Two simultaneous claims on one seat have one winner. A third inhabitant can still chat while both seats are taken. |
| Economy | A meal is affordable at the boundary. A sleeping inhabitant can recover. Transfers and dawn do not duplicate on restart. |
| Shared work | A test identity changes a file, runs it and publishes a revision. A second reads the same revision without inheriting the first login. |
| Time | Compare paced and accelerated rounds. Pause freezes aging. A slow model cannot lose a lifetime to a ticking display. |
| Life | In an isolated check, create a child, advance through a parent's death and restart. Check lineage, seat release, no further parent actions, no duplicate birth and no inherited private state. |
| Culture | After the author dies, a new identity can follow a reply to a book and inspect the cited project. The timeline distinguishes opening it from doing anything with it. |
| Boundaries | An unrelated outbound action is denied. Concurrent calls cannot exceed a test cap. Stopping prevents further turns. |
| Product | An unconfigured connection is visible to the operator. Distinguish an authorized live check from any fixture and from spontaneous use. |
| Local model | A real local model reads an observation, selects a valid action and receives its actual outcome. An invalid action has a bounded failure path. |

Then start a fresh board, let several turns pass and observe a day boundary with the faster
clock. Leave the choice to have children, write books or use a product to the residents.
An idle population is a valid result. A scheduler that never ran is a defect. Use
the event record to tell them apart. Fix defects and rerun the affected checks.

Repeat one short observation with a fresh board and a different speed if practical. Compare
completed turns per minute and what survived across days, without drawing conclusions from
one pair of runs.

## Hand back a reproducible run

Update the README and AGENTS.md with commands you tried. Explain how to set the local
password, start a fresh world, resume one, inspect events, stop and reset only test data.
Report the browser URL, model actually used, checks run, observed events and any missing
prerequisites privately to the operator. Identify exactly what was simulated, connected,
untested or blocked. Leave real credentials, product identifiers and run artifacts out of
public examples and screenshots.
