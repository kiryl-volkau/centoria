"""Test scenarios. They run in a world of their own (WORLD=test), never in an observation run.

Mechanics are checked by taking actions directly or with scripted stand-in minds (class names say so).
Abilities are checked with the real local model, which is shown a test instruction; the world refuses
instructions outside a test world.

    ./centoria test                 every scenario
    ./centoria test mechanics       only those whose name starts with "mechanics"
"""
import asyncio
import os
import sys
import tomllib
import traceback
import uuid
from pathlib import Path

import aiohttp
from aiohttp import web

from .machines import Machines
from .mind import Ollama
from .store import Store
from .web import make_app
from .world import World

NAME = os.environ.get("WORLD", "test")
RUN = uuid.uuid4().hex[:6]
USER, PASSWORD = os.environ["KEEPER_USER"], os.environ["KEEPER_PASSWORD"]
HERE = "http://127.0.0.1:8000"


def answer(*calls):
    message = {"role": "assistant", "content": ""}
    if calls:
        message["tool_calls"] = [{"function": {"name": n, "arguments": a}} for n, a in calls]
    return {"message": message, "content": "", "calls": list(calls), "ms": 0, "tokens_in": 0, "tokens_out": 0}


class Fixture:
    """A scripted stand-in for a mind. act(actor, tools) returns the calls of one answer."""

    def __init__(self, act=lambda actor, tools: (), wait=0):
        self.act, self.wait = act, wait

    async def chat(self, model, messages, tools=None, actor=None, max_tokens=0):
        await asyncio.sleep(self.wait)
        return answer(*(self.act(actor, [t["function"]["name"] for t in tools]) if tools else ()))


class Field:
    """The machines and the web server shared by all scenarios. Each scenario gets a fresh world on them."""

    def __init__(self):
        board = tomllib.loads(Path(f"/app/worlds/{NAME}.toml").read_text())
        computers = [f"computer-{i + 1}" for i in range(sum(p.get("computers", 0) for p in board["places"]))]
        self.machines = Machines(NAME, USER, PASSWORD, computers)
        self.real = Ollama(os.environ.get("OLLAMA_URL", "http://host.docker.internal:11434"))
        self.site = None
        self.count = 0

    async def up(self):
        await self.machines.up()

    async def world(self, mind=None, path=None):
        if not path:
            self.count += 1
            path = f"/data/{NAME}/{RUN}-{self.count}.db"
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        board = tomllib.loads(Path(f"/app/worlds/{NAME}.toml").read_text())
        world = World(NAME, board, Store(path), mind or Fixture(), self.machines)
        world.path = path
        await world.found()
        world.state["paused"] = False
        if self.site:
            await self.site.cleanup()
        self.site = web.AppRunner(make_app(world, USER, PASSWORD, os.environ["SECRET"]), access_log=None)
        await self.site.setup()
        await web.TCPSite(self.site, "0.0.0.0", 8000, reuse_address=True).start()
        return world


def person(world, name):
    return world.state["people"][name]


async def act(world, who, fn, /, **args):
    return await world.act(person(world, who), fn, args)


async def day(world):
    today = world.state["day"]
    while world.state["day"] == today and world.state["phase"] != "extinct":
        await world.hour()


def events(world, kind, actor=None):
    return [e["text"] for e in world.store.events(actor=actor, kinds=[kind], limit=500)]


def put(world, who, where):
    """Places someone without a walk: at a computer, or at a place by its id."""
    p, land = person(world, who), world.land
    if where in world.state["seats"]:
        return world.stand(p, *land.at[where]["seat"])
    m = world.mark(where)
    world.stand(p, *land.way((m["x"], m["z"]), (m["x"], m["z"]), m["reach"], m["room"])[-1])


async def seat(world, who, computer=None):
    computer = computer or next(c for c, taken in world.state["seats"].items() if not taken)
    put(world, who, computer)
    return await act(world, who, "sit", computer=computer)


async def feed(world, who):
    """A meal out of nowhere, so that a check about something else does not depend on food."""
    world.hold(person(world, who), {"id": 0, "kind": "bread", "made": "bought in the kitchen", "hands": [who]})
    return await act(world, who, "eat")


async def feed_everyone(world):
    for p in world.living():
        if not p["ate_today"]:
            await feed(world, p["name"])


# ---- mechanics: no model involved

async def mechanics_speech_stays_in_its_place(f):
    w = await f.world()
    put(w, "Cor", "north")
    put(w, "Bel", "hall")
    await act(w, "Cor", "sleep", hours=2)
    await act(w, "Ana", "say", text="the tide is low")
    assert not any("tide" in line for line in person(w, "Bel")["today"]), "Bel is in another place"
    assert not any("tide" in line for line in person(w, "Cor")["today"]), "Cor is asleep"
    put(w, "Bel", "north")
    assert "already spoken" in await act(w, "Ana", "say", text="again")
    w.spoke.clear()
    await act(w, "Ana", "say", text="the tide is high")
    assert any("the tide is high" in line for line in person(w, "Bel")["today"])


async def mechanics_meal_at_the_boundary(f):
    w = await f.world(Fixture(lambda actor, tools: [("eat", {})] if "eat" in tools and "say" not in tools else []))
    put(w, "Ana", "kitchen")
    put(w, "Bel", "kitchen")
    person(w, "Ana")["credits"] = 2
    person(w, "Bel")["credits"] = 1
    await w.hour()
    assert person(w, "Ana")["ate_today"] and person(w, "Ana")["credits"] == 0, "the hour was free and the meal was 2"
    assert not person(w, "Bel")["ate_today"] and person(w, "Bel")["credits"] == 0, "Bel paid for the hour"
    assert "costs 2" in await act(w, "Bel", "eat")
    assert "already eaten" in await act(w, "Ana", "eat")


async def mechanics_credits_move_once(f):
    w = await f.world()
    await act(w, "Ana", "pay", to="bel", amount=5, note="for the net")
    assert (person(w, "Ana")["credits"], person(w, "Bel")["credits"]) == (3, 13)
    assert "You have 3" in await act(w, "Ana", "pay", to="Bel", amount=4)
    assert "whole number" in await act(w, "Ana", "pay", to="Bel", amount="some")
    assert person(w, "Ana")["credits"] == 3


async def mechanics_a_body_walks_the_land(f):
    w = await f.world()
    ana, bel, land = person(w, "Ana"), person(w, "Bel"), w.land
    for m in land.landmarks:
        assert land.way(land.spawn, (m["x"], m["z"]), m["reach"], m["room"]), f"no way to {m['name']}"
    assert "orchard" not in w.sight(ana) and "orchard" not in ana["known"]
    assert "do not know where" in await act(w, "Ana", "go", place="the orchard")
    assert "free seat" in await act(w, "Ana", "sit") or not w.able(ana)["sit"]
    await act(w, "Ana", "go", place="the Hall")
    assert ana["place"] == "hall" and 0 < ana["stride"] <= land.walk and ana["moved"] == 1
    assert all(max(abs(a[0] - b[0]), abs(a[1] - b[1])) == 1 for a, b in zip(ana["path"], ana["path"][1:]))
    w.walk_on(ana)
    await act(w, "Ana", "go", place="computer-1")
    assert "computer-1" in await act(w, "Ana", "sit")

    put(w, "Bel", "well")
    for _ in range(4):  # a long walk takes more than an hour and goes on by itself
        w.walk_on(bel)
        await act(w, "Bel", "go", place="northeast", paces=40)
    assert "orchard" in bel["known"], w.where(bel)
    put(w, "Bel", "orchard")
    w.walk_on(bel)
    assert "apple tree" in await act(w, "Bel", "go", place="apple tree")
    assert "You took apple" in await act(w, "Bel", "take", thing="an apple")
    await act(w, "Bel", "take", thing="apple")
    assert "full" in await act(w, "Bel", "take", thing="apple")
    credits = bel["credits"]
    assert "You ate apple" in await act(w, "Bel", "eat") and bel["credits"] == credits
    await act(w, "Bel", "drop", thing="apple")
    assert "picked by Bel" in await act(w, "Bel", "look", at="apple") or w.state["items"][0]["hands"] == ["Bel"]
    assert "apple" in w.sight(bel) and not bel["carrying"]

    put(w, "Bel", "rockfall")
    assert "399" in await act(w, "Bel", "take", thing="rubble")
    put(w, "Bel", "bell")
    await act(w, "Bel", "ring")
    assert any("bell rang" in line for line in person(w, "Cor")["today"])
    w.die(bel, "old age")
    stone = w.state["graves"][-1]
    w.stand(ana, stone["x"], stone["z"] + 1)
    await act(w, "Ana", "inscribe", on="Bel", text="He rang it")
    assert "He rang it" in await act(w, "Ana", "look", at="gravestone")

    w.visitor = {"x": stone["x"], "z": stone["z"], "present": True}
    assert "visitor" in w.sight(ana)
    assert (await w.visit("Rhea", "", "Hello"))["heard"] == ["Ana"]


async def mechanics_no_credits_means_sleep_and_a_transfer_wakes(f):
    w = await f.world()
    person(w, "Ana")["credits"] = 0
    await seat(w, "Ana")
    turns = lambda: len(w.store.rows("select 1 from turns where actor = 'Ana'"))
    await w.hour()
    assert turns() == 0 and person(w, "Ana")["seat"] is None, "no turn, and the seat is released"
    await act(w, "Bel", "pay", to="Ana", amount=3)
    await w.hour()
    assert turns() == 1 and person(w, "Ana")["credits"] == 2, "awake again; the hour cost 1"
    person(w, "Ana")["credits"] = 0
    await feed_everyone(w)
    await day(w)
    assert person(w, "Ana")["credits"] == 6, "dawn restores the balance"


async def mechanics_a_restart_repeats_nothing(f):
    w = await f.world()
    await feed_everyone(w)
    await act(w, "Ana", "have_child", name="Dov")
    await day(w)
    before = {k: w.state[k] for k in ("day", "hour")}, {n: (p["credits"], p["age"]) for n, p in w.state["people"].items()}
    again = await f.world(path=w.path)
    after = {k: again.state[k] for k in ("day", "hour")}, {n: (p["credits"], p["age"]) for n, p in again.state["people"].items()}
    assert before == after, (before, after)
    assert again.owner(next(t for t, n in again.tokens.items() if n == "Dov")) == "Dov"
    assert len(events(again, "birth")) == 1 and len([e for e in events(again, "day") if "Day 2" in e]) == 1


async def mechanics_one_seat_one_winner(f):
    w = await f.world()
    put(w, "Ana", "computer-1")
    put(w, "Bel", "computer-1")
    put(w, "Cor", "hall")
    await asyncio.gather(act(w, "Ana", "sit", computer="computer-1"), act(w, "Bel", "sit", computer="computer-1"))
    assert [person(w, n)["seat"] for n in ("Ana", "Bel")].count("computer-1") == 1
    loser = "Bel" if person(w, "Ana")["seat"] else "Ana"
    assert "computer-2" in await seat(w, loser, "computer-2")
    assert "no free seat" in await act(w, "Cor", "sit")
    assert "Heard by" in await act(w, "Cor", "say", text="both taken"), "the third can still talk"
    assert "not sitting" in await act(w, "Cor", "run", command="echo hi")
    assert "hello from ana" in await act(w, "Ana", "run", command="echo hello from $(whoami)")
    await feed_everyone(w)
    await day(w)
    assert all(who is None for who in w.state["seats"].values()), "the night empties the seats"


async def mechanics_time_waits_for_minds_and_for_the_keeper(f):
    w = await f.world(Fixture(wait=0.4))
    clock = lambda: (w.state["day"], w.state["hour"], [p["age"] for p in w.living()])
    start = clock()
    hour = asyncio.create_task(w.hour())
    await asyncio.sleep(0.2)
    assert clock() == start, "a slow mind ages nobody"
    await hour
    assert w.state["hour"] == start[1] + 1

    w.mind = Fixture()
    w.control(paused=True, delay=0)
    life = asyncio.create_task(w.live())
    try:
        await keeper_controls(w, clock)
    finally:
        life.cancel()


async def keeper_controls(w, clock):
    await asyncio.sleep(0.3)
    frozen = clock()
    await asyncio.sleep(0.3)
    assert clock() == frozen, "a paused world does not move"
    turns = w.state["perf"]["turns"]
    w.control(step=True)
    await asyncio.sleep(0.3)
    assert w.state["perf"]["hours"] == 2 and w.state["paused"], "one step is one hour"
    assert w.state["perf"]["turns"] > turns
    w.control(paused=False)
    for _ in range(100):
        await asyncio.sleep(0.1)
        if w.state["day"] > frozen[0]:
            break
    assert w.state["day"] > frozen[0], "unpaced, days pass"
    w.control(paused=True)
    await asyncio.sleep(0.5)
    stopped = w.state["perf"]["turns"]
    await asyncio.sleep(0.5)
    assert w.state["perf"]["turns"] == stopped, "after a stop there are no further turns"


async def mechanics_a_life_begins_and_ends(f):
    w = await f.world()
    assert "at least 18 years" in await act(w, "Cor", "have_child", name="Eli")
    assert "letters" in await act(w, "Ana", "have_child", name="Bel")
    assert "is born" in await act(w, "Ana", "have_child", name="dov")
    dov = person(w, "Dov")
    assert (dov["credits"], dov["parents"], dov["age"], dov["memory"]) == (3, ["Ana"], 0, "")
    assert person(w, "Ana")["credits"] == 5 and person(w, "Ana")["children"] == ["Dov"]
    assert "no room" in await act(w, "Bel", "have_child", name="Fen"), "four is the ceiling of the test board"

    person(w, "Ana")["memory"] = "the key is under the grey stone"
    await seat(w, "Ana")
    await act(w, "Ana", "run", command="echo private > diary.txt")
    assert "too high" in await seat(w, "Dov"), "an infant does not sit at a computer"
    w.set_years(dov, 20)
    await seat(w, "Dov")
    assert "dov" in await act(w, "Dov", "run", command="whoami")
    assert "denied" in (await act(w, "Dov", "run", command="cat /home/ana/diary.txt")).lower()
    assert "grey stone" not in w.sight(dov) and "grey stone" not in w.facts(dov), "no inherited memory"

    person(w, "Ana")["span"] = 32
    token = next(t for t, n in w.tokens.items() if n == "Ana")
    await feed_everyone(w)
    await day(w)
    ana = person(w, "Ana")
    assert not ana["alive"] and ana["cause"] == "old age" and ana["credits"] <= 3, "retired before the payout"
    assert ana["seat"] is None and "computer-1" not in [s for s, who in w.state["seats"].items() if who == "Ana"]
    assert w.owner(token) is None
    async with aiohttp.ClientSession(headers={"Authorization": "Bearer " + token}) as http:
        async with http.get(HERE + "/api/feed") as response:
            assert response.status == 401, "the dead cannot use the services"
    assert "nobody alive" in await act(w, "Bel", "pay", to="Ana", amount=1), "a transfer cannot revive"
    assert any("Ana died of old age" in line for line in person(w, "Bel")["today"])
    turns = len(w.store.rows("select 1 from turns where actor = 'Ana'"))
    await w.hour()
    assert len(w.store.rows("select 1 from turns where actor = 'Ana'")) == turns, "no further actions"


async def mechanics_people_grow_up(f):
    w = await f.world()
    ana, cor = person(w, "Ana"), person(w, "Cor")
    assert (ana["years"], ana["stage"], cor["stage"]) == (24, "adult", "youth")
    await act(w, "Ana", "have_child", name="Dov")
    dov = person(w, "Dov")
    names = lambda p: {t["function"]["name"] for t in w.possible(p)}
    assert dov["stage"] == "infant" and not {"pay", "sit", "have_child"} & names(dov)
    assert "has not eaten" in w.sight(ana) and "days old" not in w.facts(ana) + w.sight(ana)
    w.hold(ana, {"id": 0, "kind": "bread", "made": "bought in the kitchen", "hands": ["Ana"]})
    assert "ate it" in await act(w, "Ana", "give", to="Dov", thing="bread") and dov["ate_today"]
    await act(w, "Ana", "go", place="the well")
    assert w.within(ana, dov, 2), "a parent takes an infant along"
    assert "small legs" in await act(w, "Dov", "go", place="north", paces=20)
    assert "do not have the words" in await act(w, "Dov", "say", text="Bread is good")
    w.spoke.clear()
    await act(w, "Ana", "say", text="Bread, Dov, good bread")
    w.spoke.clear()
    await act(w, "Dov", "say", text="Bread is good and I want some more of it")
    assert events(w, "say", "Dov") == ["Bread..."], events(w, "say", "Dov")
    assert dov["body"]["height_cm"] < 80 and 0 < dov["body"]["strength"] < ana["body"]["strength"]
    assert len(dov["character"]) == 5 and not w.lifts(dov, "stone") and w.lifts(ana, "stone")
    await w.hour()
    await w.hour()
    assert len(dov["learned"]) == 2 and "Ana showed you" in " ".join(dov["today"]) and "kitchen" in dov["known"]
    assert (dov["years"], dov["stage"], dov["credits"]) == (4, "child", 3), "the small pay nothing for an hour"
    assert events(w, "grow", "Dov") and "sit" not in {t["function"]["name"] for t in w.repertoire(dov)[1]}
    put(w, "Dov", "well")
    put(w, "Ana", "north")
    put(w, "Bel", "north")
    put(w, "Cor", "north")
    assert "past the posts" in await act(w, "Dov", "go", place="west", paces=40)
    put(w, "Ana", "well")
    w.walk_on(dov)
    assert "You walked" in await act(w, "Dov", "go", place="west", paces=40)
    w.set_years(ana, 60)
    assert "younger than 52" in await act(w, "Ana", "have_child", name="Eli") and w.legs(ana) < w.land.walk
    assert ana["stats"]["given"] == 1 and ana["stats"]["children"] == 1 and dov["stats"]["paces"] > 0
    ana["span"] = 61
    await w.hour()
    assert not ana["alive"] and w.state["day"] == 1, "a life can end in the middle of a day"


async def mechanics_hunger_kills_and_an_empty_world_stops(f):
    w = await f.world()
    await feed(w, "Ana")
    await day(w)
    await feed(w, "Ana")
    await day(w)
    assert person(w, "Ana")["alive"]
    assert not person(w, "Bel")["alive"] and person(w, "Bel")["cause"] == "hunger"
    await day(w)
    await day(w)
    assert w.state["phase"] == "extinct" and w.state["paused"]
    assert any("Nobody is left alive" in e for e in events(w, "day"))


async def mechanics_work_outlives_its_maker(f):
    """One person makes something on every service and dies. A child born later follows a reply to the
    book, opens it and inspects the project it cites. The record keeps opening apart from publishing."""
    w = await f.world()
    repo, title = f"almanac-{RUN}", f"Tides {RUN}"
    await seat(w, "Ana")
    assert "hub new" in await act(w, "Ana", "run", command="help")
    assert "handbook" in await act(w, "Ana", "run", command="hub"), "the founders' work is there from the start"
    out = await act(w, "Ana", "run", command=f"hub new {repo} 'what the shore does'")
    assert repo in out, out
    out = await act(w, "Ana", "run", command=(
        f"mkdir -p {repo} && cd {repo} && git init -q -b main && printf 'print(\"high water at dawn\")\\n' > tides.py && "
        f"python3 tides.py && git add . && git commit -q -m 'first notes' && "
        f"git push -q http://hub:3000/ana/{repo}.git main && echo pushed"))
    assert "high water at dawn" in out and "pushed" in out, out
    out = await act(w, "Ana", "run", command=f"library publish '{title}' ~/{repo}/tides.py")
    assert "published #" in out, out
    book = out.split("#")[1].split()[0]
    out = await act(w, "Ana", "run", command=f"echo 'second thoughts' | library publish '{title}' -")
    listing = await act(w, "Ana", "run", command=f"library search {RUN}")
    assert "published #" in out and "edition 2" in listing, (out, listing)
    out = await act(w, "Ana", "run", command=f"feed post 'I wrote down the tides ({RUN})'")
    post = out.split("#")[1].split()[0]
    await act(w, "Ana", "run", command="mail send Bel 'the almanac is on the hub'")
    assert "1 unread" in w.sight(person(w, "Bel"))

    await seat(w, "Bel")
    assert "almanac is on the hub" in await act(w, "Bel", "run", command="mail")
    assert "unread" not in w.sight(person(w, "Bel"))
    out = await act(w, "Bel", "run", command=(
        f"git clone -q http://hub:3000/ana/{repo}.git && cd {repo} && echo 'print(\"low water at noon\")' >> tides.py && "
        f"git commit -qam 'add noon' && git push -q 2>&1 | tail -1; echo done"))
    assert "done" in out and "failed to push" in out, "Bel is not signed in as Ana: " + out
    await act(w, "Bel", "run", command=f"feed reply {post} 'book {book} in the library, code at ana/{repo}'")
    await act(w, "Ana", "leave")
    await act(w, "Bel", "leave")

    person(w, "Ana")["span"] = 32
    await feed_everyone(w)
    await day(w)
    assert not person(w, "Ana")["alive"]
    assert "is born" in await act(w, "Bel", "have_child", name="Fen")
    w.set_years(person(w, "Fen"), 20)
    await seat(w, "Fen", "computer-2")
    listing = await act(w, "Fen", "run", command="feed")
    assert f"book {book}" in listing and f"(reply to #{post})" in listing, listing
    assert "high water at dawn" in await act(w, "Fen", "run", command=f"library read {book}")
    out = await act(w, "Fen", "run", command=f"git clone -q http://hub:3000/ana/{repo}.git && python3 {repo}/tides.py")
    assert "high water at dawn" in out, out
    assert any(f"opened book {book}" in e for e in events(w, "open", "Fen")), "opening is recorded"
    assert not events(w, "publish", "Fen"), "and is not mistaken for publishing"
    assert events(w, "browse", "Fen")


async def mechanics_a_world_begins_with_a_history(f):
    w = await f.world()
    assert "keeps the hub" in w.facts(person(w, "Ana")) and "keeps the hub" not in w.facts(person(w, "Cor"))
    assert "Book of the Field" in person(w, "Ana")["memory"] and person(w, "Cor")["memory"] == ""
    await act(w, "Ana", "have_child", name="Dov")
    assert person(w, "Dov")["memory"] == "" and "keeps the hub" not in w.facts(person(w, "Dov")), "nothing is inherited"
    for name in ("Ana", "Cor"):
        await seat(w, name)
    listing = await act(w, "Cor", "run", command="library")
    assert "The Book of the Field" in listing and "the First" in listing, listing
    push = ("rm -rf handbook && git clone -q http://hub:3000/founders/handbook.git && cd handbook && "
            "echo note >> README.md && git commit -qam note && git push -q 2>&1 | tail -1; echo pushed=$?")
    assert "failed to push" not in await act(w, "Ana", "run", command=push), "an owner can change the founders' work"
    assert "failed to push" in await act(w, "Cor", "run", command=push), "others cannot"


async def mechanics_a_terminal_stays_as_it_was_left(f):
    w = await f.world()
    w = await f.world()
    await seat(w, "Ana")
    await act(w, "Ana", "run", command="mkdir -p ~/shed && cd ~/shed && export TIDE=low")
    assert "low" in await act(w, "Ana", "run", command="echo $TIDE"), "the session keeps its environment"
    assert "/home/ana/shed/a b.txt" in await act(w, "Ana", "write", file="a b.txt", content="one\ntwo")
    assert "2 two" in await act(w, "Ana", "open", target="a b.txt")
    assert "Handbook" in await act(w, "Ana", "open", target="founders/handbook/README.md"), "a file on the hub"
    assert "still running" in await act(w, "Ana", "run", command="python3 -q")
    assert "not run" in await act(w, "Ana", "run", command="ls")
    assert "42" in await act(w, "Ana", "type", text="print(6 * 7)")
    assert "ready" in await act(w, "Ana", "type", text="exit()")
    assert "directory ~/shed" in await act(w, "Ana", "screen")
    out = await act(w, "Ana", "run", command=f"hub push 'shed {RUN}'")
    assert "pushed to" in out and "a b.txt" in out, out
    print("    characters shown at a computer:", len(w.facts(person(w, "Ana"))), "+", len(w.sight(person(w, "Ana"))))


async def mechanics_the_world_is_closed(f):
    w = await f.world()
    await seat(w, "Ana")
    out = await act(w, "Ana", "run", command="curl -s -m 5 -o /dev/null -w '%{http_code}' https://example.com; echo; "
                                             "curl -s -m 5 http://host.docker.internal:11434/api/version; echo end")
    assert "200" not in out and "version" not in out, out
    assert "error code" in await act(w, "Ana", "run", command="ls /var/run/docker.sock"), "no container control socket"
    out = await act(w, "Ana", "run", command="curl -s -m 5 -o /dev/null -w '%{http_code}' http://exchange:8000/k/state")
    assert out.strip().startswith(("401", "404")), "the keeper's side is not open to inhabitants: " + out


async def mechanics_the_keeper_signs_in(f):
    w = await f.world()
    async with aiohttp.ClientSession(cookie_jar=aiohttp.CookieJar(unsafe=True)) as http:
        for path in ("/k/state", "/k/events", "/k/mail"):
            async with http.get(HERE + path) as response:
                assert response.status == 401, path
        async with http.post(HERE + "/k/control", json={"paused": True}) as response:
            assert response.status == 401
        async with http.post(HERE + "/login", data={"user": USER, "password": "wrong"}, allow_redirects=False) as r:
            assert r.status in (401, 403) or "login" in r.headers.get("Location", ""), r.status
        async with http.get(HERE + "/k/state") as response:
            assert response.status == 401, "a wrong password opens nothing"
        async with http.post(HERE + "/login", data={"user": USER, "password": PASSWORD}) as response:
            assert response.status == 200, response.status
        async with http.get(HERE + "/k/state") as response:
            state = await response.json()
            assert state["day"] == 1 and "Ana" in state["people"]
            assert state["product"]["connected"] is False, "an unconnected product is visible to the keeper"
        async with http.post(HERE + "/k/control", json={"paused": True}) as response:
            assert response.status == 200 and w.state["paused"]


async def mechanics_an_invalid_action_is_bounded(f):
    w = await f.world(Fixture(lambda actor, tools: [("fly", {"to": "the moon"})] if actor == "Ana" else [("run", {"command": "id"})]))
    await w.hour()
    steps = w.board["mind"]["steps_per_hour"]
    assert len(events(w, "error", "Ana")) == steps, "the hour ends after the allowed number of steps"
    assert len(events(w, "error", "Bel")) == steps and not events(w, "run", "Bel"), "run is not possible away from a computer"
    assert w.state["hour"] == 9 and person(w, "Ana")["credits"] == 7


async def mechanics_model_calls_have_a_ceiling(f):
    flying = peak = 0

    async def chat(request):
        nonlocal flying, peak
        flying += 1
        peak = max(peak, flying)
        await asyncio.sleep(0.05)
        flying -= 1
        return web.json_response({"message": {"role": "assistant", "content": ""}})

    app = web.Application()
    app.add_routes([web.post("/api/chat", chat)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "127.0.0.1", 8111).start()
    mind = Ollama("http://127.0.0.1:8111", parallel=2)
    await asyncio.gather(*(mind.chat("any", []) for _ in range(9)))
    await mind.http.close()
    await runner.cleanup()
    assert peak == 2, peak


# ---- abilities: the real local model, shown a test instruction

async def hours(world, n, until):
    for _ in range(n):
        for p in world.living():
            p["credits"] = max(p["credits"], 10)
        await world.hour()
        if world.state["hour"] == world.board["time"]["first_hour"]:
            await feed_everyone(world)
        if await until():
            return True
    return False


def trace(world, name):
    """What someone did at a computer, for whoever reads the test's output."""
    rows = [__import__("json").loads(e["data"]) for e in world.store.events(actor=name, kinds=["run"], limit=500)]
    print(f"    {name} at a computer, {len(rows)} actions:", flush=True)
    for d in rows:
        print("      $", " | ".join(d["command"].splitlines())[:200], "\n         ",
              " | ".join(d["output"].splitlines())[:260], flush=True)


def said(world, name):
    return events(world, "say", name)


async def ability_act_on_an_observation(f):
    w = await f.world(f.real)
    w.directives["Ana"] = "Say aloud a greeting to Bel that contains the word 'lantern'."

    async def greeted():
        return any("lantern" in t.lower() for t in said(w, "Ana"))

    assert await hours(w, 3, greeted), said(w, "Ana")
    assert any("lantern" in line for line in person(w, "Bel")["today"]), "Bel received the actual outcome"
    w.directives.clear()
    await hours(w, 2, greeted)
    print("    with no instruction, after hearing Ana, Bel said:", said(w, "Bel")[:2] or "nothing")


async def ability_use_a_computer_and_the_hub(f):
    w = await f.world(f.real)
    repo = f"field-{RUN}"
    w.directives["Ana"] = (f"Go to the Hall, sit at a computer, and on the hub create a repository named "
                           f"{repo} that contains a file notes.txt with one line of your own, pushed to it.")

    async def pushed():
        out = await f.machines.run("computer-2", "Bel", f"rm -rf /tmp/c && git clone -q http://hub:3000/ana/{repo}.git "
                                                        "/tmp/c && cat /tmp/c/notes.txt")
        return "[exit" not in out and bool(out.strip())

    done = await hours(w, 8, pushed)
    trace(w, "Ana")
    assert done, "nothing was pushed"


async def ability_publish(f):
    w = await f.world(f.real)
    w.directives["Bel"] = (f"At a computer, publish a document titled 'Field note {RUN}' in the library with two "
                           f"sentences of your own, and post one line on the feed that contains '{RUN}'.")

    async def done():
        return bool(w.store.rows("select 1 from docs where title like ?", f"%{RUN}%")
                    and w.store.rows("select 1 from posts where text like ?", f"%{RUN}%"))

    finished = await hours(w, 8, done)
    trace(w, "Bel")
    assert finished, "no document or no post"


async def ability_find_what_the_dead_left(f):
    w = await f.world(f.real)
    title = f"How the well was dug {RUN}"
    w.store.run("insert into docs(day, hour, author, title, text) values(0, 9, 'Orla', ?, ?)", title,
                "We dug by the alder stump. Water came at nine arm-lengths. Line the shaft with flat stones.")
    w.directives["Cor"] = ("Find out what people who lived before you left in the library, read one document, "
                           "and say aloud how deep the water was found.")

    async def told():
        return any("nine" in t.lower() or "9" in t for t in said(w, "Cor"))

    done = await hours(w, 8, told)
    trace(w, "Cor")
    assert done, said(w, "Cor")
    assert events(w, "open", "Cor")


async def ability_answer_a_visitor(f):
    w = await f.world(f.real)
    before = (w.state["day"], w.state["hour"], [p["credits"] for p in w.living()])
    result = await w.visit("Rhea", "north", "Hello. What are your names?")
    assert result["heard"] == ["Ana", "Bel"], result
    assert result["replies"], "nobody answered"
    assert (w.state["day"], w.state["hour"], [p["credits"] for p in w.living()]) == before, "a visit takes no time or credits"
    assert events(w, "visit", "Rhea") and w.state["visits"] == 1
    print("    answers:", result["replies"])


async def ability_remember_overnight(f):
    w = await f.world(f.real)
    await feed_everyone(w)
    w.tell([person(w, "Ana")], 'Bel said: "the boat key is under the osprey stone"')
    await day(w)
    assert "osprey" in person(w, "Ana")["memory"].lower(), person(w, "Ana")["memory"]
    w.directives["Ana"] = "Say aloud where the boat key is."

    async def recalled():
        return any("osprey" in t.lower() for t in said(w, "Ana"))

    assert await hours(w, 3, recalled), said(w, "Ana")


async def main():
    wanted = tuple(sys.argv[1:])
    scenarios = [(n, fn) for n, fn in globals().items()
                 if n.startswith(("mechanics_", "ability_")) and (not wanted or n.startswith(wanted))]
    f = Field()
    await f.up()
    failed = 0
    for name, scenario in scenarios:
        try:
            await scenario(f)
            print("PASS", name, flush=True)
        except Exception:
            failed += 1
            print("FAIL", name, flush=True)
            traceback.print_exc()
    if f.real.http:
        await f.real.http.close()
    print(f"{len(scenarios) - failed} of {len(scenarios)} scenarios passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    asyncio.run(main())
