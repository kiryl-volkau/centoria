# Island computers

This folder gives each island one shared desk, a small set of local services and the process that runs controller programs. `index.ts` exports `createDevices`. It starts nothing until `start` is called, and it never applies a physical effect: screens, receipts and program results are proposals for the world to check.

## What runs

`compose.yaml` is used once per island with a different project name. Each island has its own internal network without a way out, its own volumes and four containers. **desk** holds the browser, editor and shell of the seated person. **hall** serves the start page, mail, square, library, apps page and manual, and keeps the ordered receipt log. **code** is the code host. **apps** serves published pages and runs published programs. Containers, networks and volumes are named with a random prefix because these names can be observed from inside. To find them, use `docker compose ls` or filter by the label `com.docker.compose.project`.

The host talks to a container only through `docker exec -i` and JSON lines. No port is published, no host folder is mounted and no container sees the daemon socket. The first start builds the images, which needs a network connection and several gigabytes.

## Several worlds on one machine

`images` names the shared set of images and `project` names the containers, networks and compose projects of one world. The tag of each image is a hash of what goes into that image, so a change to one service does not rebuild the others, and worlds with the same code share the images.

Two worlds may have the same project name and the same island names. Every world draws its own prefix. Before a start it looks for containers of the same compose project with another prefix and, if there are any, takes a new project name and leaves the others alone. `stop` ends only containers with its own prefix and keeps the volumes. Nothing in this folder deletes a volume.

## Who is who

Every person has a separate system user and a private home. The range of user numbers is drawn at random for each new island. The gate inside the desk asks the kernel which user opened a connection and passes that to the services in a signed form, so a program can act only as the person it runs for. When a seat closes or expires, every process of that person ends and temporary files are removed. Published programs continue, also after the death of their author. When nobody is left to look after a program, anybody may stop or start it.

Secrets are generated once into the state folder with mode 0600 and handed over through stdin.

## What a person sees

The surface is made for a reader with a short memory. A screen begins with the result of the last operation, then shows the text in view, and ends with the places that open by name. Navigation is not repeated as elements. A mark such as `e12` keeps its meaning while a page stays, also when the same page is loaded again, and is never used for something else later. An element can also be named by its label.

- `visit` takes a place (`library`), a place and a word (`mail` and a name), the name of a program or a person, or an address.
- Typing into the editor saves the file. The editor offers to publish a page under a free name and to put a text file into the library.
- `publish` takes a folder, a single file, or the text of a page itself. A folder with only `index.html` is a page: it is served without a process and without a place among the running programs. Plain writing becomes a page as it stands.
- A page can keep values for all visitors with `shared.list`, `add`, `remove`, `get` and `set`, and knows its visitor as `shared.me`.
- The files of every published program can be read. One button copies them, and saving to `apps/name/file` makes a copy first. A release made from a copy names its origin in `source`.
- A folder keeps versions on the code host from its own page, without the shell.

## Somebody at the desk in person

`input` passes a real mouse and keyboard to the seat: clicks, the wheel, text, single keys, and a jump to the start page or the shell. It checks the lease like an operation and waits its turn among them, but it is not recorded, has no id and is never repeated. Input that has waited for more than eight seconds is dropped with a fault, because the picture it was meant for is gone. Coordinates run from 0 to 1, `by` of the wheel is in pixels of a page 900 high, and one text has at most 4000 characters. Up to 24 characters arrive as single key strokes, a longer text at once.

Pictures are taken only while the desk is watched: the first one right after sitting down, one about 80 ms after an input and then about four a second until three seconds after the last one. An unchanged picture is not sent. Passwords are covered. What follows from raw input reaches the receipt log without an operation id, and new commits are looked for three seconds after the last click or Enter.

The editor keeps typed text by itself a second after the last key and when its page is left. Its buttons work with the text on the screen.

Words that begin with `said.` in `words.ts` are the fixed refusals. Refusals with a name or a line number inside are built in English.

## Controllers

Controller programs run in two child processes on the host with an empty environment, a read-only view of their own code and an interpreter without host functions. A program either runs from top to bottom with `in1` to `in4`, `out1` to `out4` and `memory` as plain names, or has a function `wake(ctx)` that returns `{ outputs, memory, sleep, log }`. Before a program is accepted it runs twice on trial, with all inputs at 0 and at 1. Each wake gets a new guest context. A program that ignores its time limit is interrupted, and a process that stops reporting is killed and replaced. This does not depend on a desk or on the containers.

## Limits

| What | Limit | When it is passed |
| --- | --- | --- |
| Home of one person | 256 MB | writing ends, the shell can only remove files |
| All homes | 2 GB | the same |
| Repositories of one person | 256 MB, one push 64 MB | the push is refused |
| Release | 32 MB and 2000 files, 192 MB for one program | publishing is refused |
| Data of a program | 256 MB | the program is stopped |
| Values saved by a page | 8 MB, one value 256 KB | saving is refused |
| Mail, square and library | 512 MB | sending is refused |
| Running programs | 2, each a quarter of a processor and 256 MB | publishing another is refused, or the program is stopped |

The volumes have no quota of their own. Use is measured when something is saved, once a minute while somebody is seated, and at once when free space drops. Between two measurements a fast command can pass a limit by up to about a quarter.

## Recovery

A service that ends by itself is started again by the daemon within seconds. One that stays away for 45 seconds is started again by the host, later at growing intervals. Published programs return with their data. A finished operation can be asked for again by its id, and an interrupted one says so. A desk that restarts gives up its seat.

At rest, with nobody seated, one island uses about 250 MB of memory and less than one percent of a processor. An open display adds 200 to 400 MB and closes after five minutes without use.

## Known gaps

- The inner browser sandbox is off because it needs kernel features that the container does not grant. The person's own user, the dropped capabilities and the closed network are the boundary.
- The processor share, memory and process limits of a published program are enforced by the supervisor inside one container.
- A curious person can still find the real date and uptime, the kernel, distribution and processor, the size of the machine's memory and disk, the names of installed products, and container and volume identifiers in the mount table. The interface of the code host is English.
- A message box of a page is closed at once, and somebody who sits there in person does not see its words.
- Two published programs share one local network stack. A program can reach the port of another directly. Such a request carries no `x-gate` value and is not counted.
