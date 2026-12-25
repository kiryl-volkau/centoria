# Computers, software and internal services

## One desk per settlement

A desk is a located object. Walk to it, sit, acquire an exclusive lease for a session generation and use the actual machine. The next person cannot read a previous person's browser history or terminal scrollback by sitting down. Private home directories persist. A user may put files on a shared shelf. At departure revoke interactive control, disconnect input and close exposed sessions. Keep durable work and explicitly deployed services. Lock or retire the identity on death.

Each settlement has its own private network, account namespace, DNS, application origins, certificates if needed, service data and logs. No external federation, public registries, external email, cross-island discovery or shared user search. Build base images and a curated offline package inventory before observation. Avoid a shared package cache writable by mutually isolated communities. Physically transporting an exported file is a real possibility. Ownership and trust do not travel with the author's credentials.

## Minimum services

| Resident experience | Real operation | Evidence for the Keeper |
| --- | --- | --- |
| Browser and editor | A current page, usable controls, real files and a shell inside the occupied desk | Visible screen, foreground file when observable, operations and actual outcomes |
| Code host | Gitea or equivalent with commits, branches, issues and local identities | Repository, author, revision, parent and later reuse |
| Social network | A local square with accounts, replies and audience boundaries. Built for this project, see [decision 44](decisions.md#44-what-the-first-implementation-is-made-of) | Published revision, reply, delivery where known and actual audience constraints |
| Library and mail | Durable editions, custody, loans, quotes, addressed messages and attachments | Which copy, sender, recipient and actual read when known |
| Application host | Publish an immutable revision, build with approved local dependencies, start in a confined process, expose a local address | Deployment receipt, health, visits by distinct identities, error, replacement or abandonment |
| Workshop | Physical loading, measurements, [shaping a piece by program](devices.md#the-workbench) and writing code onto a board | Material before and after, program version and real effect |

Keep public work accessible through ordinary interfaces. Show what a page or terminal actually contains. Browser tool actions operate on a real session. A compact page description is acceptable if the selected links, forms, texts and permissions match. Use the same visible frame for a Keeper inspecting that desk. Input never goes to a second hidden browser. Never deliver hidden translations through tool output.

Every settled place whose board names a `service` gets its own set. On endless land that is each home, so a world with five of them needs five sets of containers. At rest one set was measured at about 250 MB of memory. With `computers` set to `false` a world has no containers at all.

## What the implementation does

### How people come to the computer and what they do there

There is one chair. A person who can read may sit down of their own accord or out of habit, more often when they are curious, when a letter has come or when a file of theirs lies there unfinished. Whoever falls ill or takes up something else gets up, so that others can sit down.

| At the desk | By |
| --- | --- |
| Turning pages: letters that came, the square, the library, published programs, the code host, a chapter of the manual, one's own unfinished file, what somebody else published | Habit |
| Writing, sending, posting, publishing, changing a program, working in the shell, writing a program onto a board, fixing a piece to the bench | A mind only. Habit never writes anything |

- **A page that somebody opened on purpose** stays theirs for a while. No habit turns it under their hands.
- **What was read and what came of a step** is remembered after the seat is left, like anything else.
- **Unfinished work**, up to four pieces of it, stays with a person for twelve days after they last touched it: a letter not sent, a file, a program for a board, a piece put together by hand. They know what it is, when they began and how it last went. Nothing tells them to finish it.
- **Letters** show on the screen for whoever stands near, and a person knows who has written to them.
- **Who cannot read** sees lines of letters and no more.
- **The mind at the desk** is a person's own in a world with the part `wits`. In other worlds with local models whoever sits there thinks with the largest one there is.
- **While a program runs the bench** its owner stays and watches, unless something calls them away. If they leave, it stops, see [the workbench](devices.md#the-workbench).

The machine's fixed words and its manual exist in English and in Russian, by the language of the settlement.

### What can be published

A page opens by its name, and one button copies a published program so that somebody else can change it. A single page is enough to publish, and a page can keep shared values for its visitors. The words of a page are written in the tongue of its author, code stays exactly as typed. In a world with the part `music` a program on a board can also play a line of notes through a speaker. Homes, repositories, releases, mail and program data have fixed limits, listed with the known gaps in the [devices notes](../devices/README.md#limits). In trials outside any world the larger local model finished most ordinary desk activities and the smaller one about half.

### Seen so far

| Where | What |
| --- | --- |
| Single steps given by a test, with real containers | Publishing and using an application, a program that lit a lamp, letters, posts and pages |
| Drafts with local minds | Letters, posts and pages of people's own accord |
| A living world with cloud minds | People sat down, turned pages and wrote posts. When this was written nobody there had published a program or programmed a board of their own accord. The way to the computer and the memory of unfinished work have been changed since. In the first three waking and sleeping hours after that, people wrote five posts to one another and nobody published, wired or programmed anything |

### Visitors

A visitor can sit down at a free computer too. They have the account `guest01` on that island, the same pages, editor and shell as everybody, and what they publish stays there. Another player needs the right to computers for this. Beside somebody who is seated they only see the screen. The panel with the translation reads the words on the screen, fixed labels at once and the rest with a local model, a moment later.

## Software life

Follow file → commit → release → install or deployment → use → later change. A file may also run locally without a repository. Give releases immutable revision references and separate mutable storage. A failed build leaves the last release in service. A release can be stopped, replaced or rolled back by its actual maintainers. A public service can outlive the original author. An abandoned private copy can become unreachable. Avoid automatic transfer of ownership or automatic deletion of public work.

Keep separate events for opening a page, active use, saving a result, dependence by another app, contribution, removal and maintenance after death. Filter probes, previews, self-requests and the Keeper's inspections out of adoption counts. Where the host cannot observe meaningful use, label it a visit. Never scan private contents merely to invent project descriptions. Show author-supplied descriptions, accessible artifacts and actual actions.

## Isolation and resource pressure

Treat every program, document and rendered page as untrusted. Run user code without host privileges, control sockets, host home mounts, provider secrets, shared developer directories or operator credentials. Bound processor, memory, process count, disk, output, wall time and network destinations. Use an independently isolated execution boundary for resident builds and services. No host code evaluation. Do not weaken isolation to make a dependency work. Keep operator sessions off application origins. Use a read-only, isolated display for inspecting untrusted pages and mask secrets. Keep actual host error paths out of resident-facing messages.

Prefer one lazily opened interactive desktop per occupied desk and separate lightweight persistent processes for deployed applications. A world can sleep its display while keeping computation alive. When local capacity fills, return an ordinary explicit resource error. A host-wide storage or protection failure pauses the affected world safely. See [operations](operations.md) for the initial envelope and [devices](devices.md) for controller authority.
