"""The Keeper's records of a world that moves fast: the first time each kind of thing happens, what happened
since the Keeper last looked, and what each mind let go of in the night. Inhabitants are never shown any of it."""
import json
import re
import time
from datetime import datetime

from aiohttp import web

SILENT = {"day", "keeper", "memory"}  # the clock's and the Keeper's own lines, and what has a record of its own
NO_TRACE = {"wait", "look"}           # actions that leave no event even when they work

# What the first of a kind is called. A kind that is not here is called by its own name, so a new one needs no rule.
TITLES = {
    "say": "First words", "say:visitor": "First words to a visitor", "say:alone": "First words nobody heard",
    "visit": "First visit from outside", "pay": "First gift of credits", "give": "First thing handed to another",
    "eat": "First meal", "birth": "First birth", "post": "First post", "post:reply": "First reply",
    "like": "First like", "follow": "First follow", "follow:off": "First unfollowing", "mail": "First letter",
    "publish": "First published document", "publish:edition": "First new edition", "open": "First document opened",
    "open:dead": "First opening of a dead person's document", "go": "First walk", "sit": "First seat at a computer",
    "go:home": "First visit to another household's rooms",
    "run": "First act at a computer", "run:failed": "First failed command", "run:repository": "First repository",
    "run:push": "First push", "run:issue": "First issue", "run:clone": "First clone",
    "run:clone:dead": "First clone of a dead person's repository", "deploy": "First deploy of an app",
    "app:opened": "First opening of an app", "sleep:broke": "First sleep for want of credits",
    "error": "First fault", "grow": "First to reach a new age of life",
    "learn": "First thing shown to a child",
    "gift:gold": "First golden gift", "gift:light": "First gift of the First Light",
    "asking": "First question to the Keeper", "answer": "First answer from the Keeper", "power": "First act of the First Light",
    "rain": "First rain",
}


class Chronicle:
    def __init__(self, world):
        self.world, self.store = world, world.store
        self.known = {r["kind"] for r in self.store.rows("select kind from firsts")}
        self.happened = False  # a first in the hour that is running
        self.traces = {}       # person: how many events they have made
        if world.state and not self.known:
            self.catch_up()
        self.happened = False
        self.store.on_event = self.notice

    def catch_up(self):
        """A world older than these tables: read its log from the beginning."""
        memory = {}
        for e in self.store.rows("select * from events order by id"):
            self.notice(e["id"], e["day"], e["hour"], e["kind"], e["actor"], e["text"], e["place"],
                        json.loads(e["data"]) if e["data"] else None)
            if e["kind"] == "memory":  # the memory someone was born with is not in the log
                self.remembered(e["actor"], memory.get(e["actor"]), e["text"], e["day"])
                memory[e["actor"]] = e["text"]

    # ---- the Book of Firsts

    def notice(self, id, day, hour, kind, actor, text, place, data):
        """Called by the store after each event. A fault here never reaches the world."""
        self.traces[actor] = self.traces.get(actor, 0) + 1
        if kind in SILENT:
            return
        try:
            for key, title in self.kinds(day, kind, actor, text or "", place, data or {}):
                self.first(key, title, day, hour, actor, text, id)
        except Exception as e:
            self.world.log(f"the chronicle did not read event {id}: {type(e).__name__}: {e}")

    def first(self, key, title, day, hour, actor, text, event):
        if key in self.known:
            return
        self.known.add(key)
        self.store.run("insert or ignore into firsts(kind, title, day, hour, actor, text, event) values(?,?,?,?,?,?,?)",
                       key, title or TITLES.get(key) or "First " + key.replace(":", ", "), day, hour, actor,
                       (text or "")[:600], event)
        if key != "error":  # a fault of the machinery is no reason to slow the world
            self.happened = True

    def kinds(self, day, kind, actor, text, place, data):
        """What an event is a first of: (key, title or None for the usual one)."""
        if kind == "error":
            wrong = re.match(r"asked for an action that does not exist now: (\w+)", text)
            return [("refused:" + wrong[1], f"First refusal: {wrong[1]}")] if wrong else [("error", None)]
        if kind == "post":
            return [("post:reply" if data.get("reply_to") else "post", None)]
        if kind == "follow":
            return [("follow" if data.get("on", True) else "follow:off", None)]
        if kind == "publish":
            return [("publish:edition" if data.get("edition", 1) > 1 else "publish", None)]
        if kind == "death":
            cause = data.get("cause") or "an unknown cause"
            return [("death:" + cause, "First death of " + cause)]
        if kind == "app":
            state = data.get("state") or "opened"
            return [("app:" + state, TITLES.get("app:" + state) or f"First app that is {state}")]
        if kind == "gift":  # only what no metal below gold can be; when it is given, not when it shows itself
            first = {"gold": "gift:gold", "first light": "gift:light"}.get(data.get("rank"))
            return [(first, None)] if first and data.get("state") == "given" else []
        if kind == "sleep":
            return [("sleep:broke" if "no credits" in text else "sleep", None)]
        if kind in ("work", "make"):  # each kind of work and of making has its own first
            what = str(data.get("verb") or data.get("kind") or "")
            return [(f"{kind}:{what}", f"First to {what}" if kind == "work" else f"First {what} made")]
        found = [(kind, None)]
        if kind == "say":
            if data.get("to_visitor"):
                found = [("say:visitor", None)]
            elif not data.get("heard"):
                found.append(("say:alone", None))
        elif kind == "open" and self.dead(data.get("author"), day):
            found.append(("open:dead", None))
        elif kind == "go":
            found += self.arrivals(actor, text, place, data)
        elif kind == "run":
            found += self.at_computer(day, data)
        return found

    def arrivals(self, actor, text, place, data):
        """The first to reach each place of the world, other than the people who live there."""
        if data.get("left"):  # still on the way
            return []
        state, home = self.world.state, self.world.state["people"].get(actor, {}).get("group")
        homes = {p["group"] for p in state["people"].values()}
        land = getattr(self.world, "land", None)
        named = {m["id"]: m["name"] for m in (land.landmarks if land else state["places"])}
        reached = next((i for i, name in named.items() if text.endswith(" to " + name)), place)
        if reached == home or reached not in named:
            return []
        return ([("go:home", None)] if reached in homes else []) + [
            ("go:place:" + reached, f"First to reach {named[reached]}")]

    def at_computer(self, day, data):
        command, output, found = str(data.get("command") or ""), str(data.get("output") or ""), []
        if re.search(r"\[(finished with error code|exit) [1-9]", output):
            found.append(("run:failed", None))
        if data.get("action", "run") not in ("run", "type"):
            return found
        if re.search(r"^created \S+/\S+ http", output, re.M):
            found.append(("run:repository", None))
        if re.search(r"^To http://hub:3000/", output, re.M) and re.search(r"^ [ *+] .* -> ", output, re.M):
            found.append(("run:push", None))
        if re.search(r"^opened #\d+", output, re.M):
            found.append(("run:issue", None))
        cloned = re.search(r"git clone\b.*?hub:3000/([\w.-]+)/", command)
        if cloned and "Cloning into" in output and "fatal:" not in output:
            found.append(("run:clone", None))
            owner = next((n for n in self.world.state["people"] if n.lower() == cloned[1].lower()), None)
            if owner and self.dead(owner, day):
                found.append(("run:clone:dead", None))
        return found

    def dead(self, name, day):
        """Whether someone was dead on a day. An author who never lived in this world died before it began."""
        if not name:
            return False
        p = self.world.state["people"].get(name)
        return not p or not p["alive"] and (p.get("died_day") is None or p["died_day"] <= day)

    async def watch(self, p, fn, action):
        """Runs an inhabitant's action. One that leaves no event was refused, and the world only told them why."""
        before = self.traces.get(p["name"], 0)
        result = await action
        if fn not in NO_TRACE and self.traces.get(p["name"], 0) == before:
            day, hour = self.world.now()
            self.first("refused:" + fn, f"First refusal: {fn}", day, hour, p["name"], str(result),
                       self.store.rows("select coalesce(max(id), 0) id from events")[0]["id"])
        return result

    # ---- time

    @property
    def slows(self):
        return self.world.state.get("slow_firsts", bool(self.world.board["time"].get("slow_for_firsts", False)))

    def delay(self, delay):
        """The real seconds the hour just lived is given: at least the normal ones when it held a first."""
        happened, self.happened = self.happened, False
        time_ = self.world.board["time"]
        return max(delay, time_["day_seconds"] / time_["hours_per_day"]) if happened and self.slows else delay

    # ---- what was let go

    def remembered(self, person, before, after, day=None):
        self.store.run("insert or replace into memories(person, day, before, after) values(?,?,?,?)",
                       person, self.world.state["day"] if day is None else day, before, after)

    # ---- while the Keeper was gone

    async def digest(self, after, at):
        """What happened after an event, for someone who last looked at that real time."""
        store, state = self.store, self.world.state
        seen = store.rows("select day, hour from events where id <= ? order by id desc limit 1", after)
        now = store.rows("select coalesce(max(id), 0) id from events")[0]["id"]
        def events(kind):
            return [{**e, "data": json.loads(e["data"]) if e["data"] else {}} for e in store.rows(
                "select id, day, hour, actor, text, data from events where kind = ? and id > ? order by id limit 200", kind, after)]
        def count(kind):
            return store.rows("select count(*) n from events where kind = ? and id > ?", kind, after)[0]["n"]
        start = seen[0] if seen else {"day": 1, "hour": self.world.board["time"]["first_hour"]}
        try:
            _, answer = await self.world.machines.hub("GET", "/repos/search?sort=created&order=desc&limit=50")
            repos = [{"full_name": r["full_name"], "description": r["description"]} for r in answer["data"]
                     if datetime.fromisoformat(r["created_at"]).timestamp() > at]
        except Exception:
            repos = None  # the hub did not answer
        return {
            "from": start, "to": {"day": state["day"], "hour": state["hour"]}, "days": state["day"] - start["day"],
            "events": now - after if now > after else 0,
            "births": events("birth"), "deaths": events("death"), "repos": repos, "apps": events("deploy"),
            "docs": [{**e, "doc": e["data"].get("id")} for e in events("publish")],
            "posts": store.rows("select id, day, hour, actor, text from events where kind = 'post' and id > ?"
                                " order by id desc limit 8", after)[::-1],
            "counts": {k: count(k) for k in ("post", "mail", "say", "pay", "publish", "visit")},
            "firsts": store.rows("select * from firsts where event > ? order by event", after),
            "alive": [{"name": p["name"], "age": p["age"], "years": p["years"]} for p in self.world.living()],
        }


def install(app, world, keeper):
    """The Keeper's side of the server; its guard covers these addresses as it does the others."""
    from .web import Refused, number, read
    book, store = world.chronicle, world.store

    async def body(request):
        if request.content_type != "application/json":  # keeps other sites' forms out
            raise Refused(415, "send application/json")
        return await read(request)

    async def firsts(request):
        return web.json_response({"slows": book.slows, "firsts": store.rows("select * from firsts order by day desc, hour desc, rowid desc")})

    async def slow(request):
        on = (await body(request)).get("on")
        if type(on) is not bool:
            raise Refused(400, "on is a boolean")
        world.state["slow_firsts"] = on
        world.save()
        return web.json_response({"slows": on})

    async def gone(request):
        """Since the mark this browser kept, or else the one kept here."""
        mark = store.load("seen", {}).get(keeper)
        if "after" in request.query:
            mark = {"event": number(request, "after", 0), "at": number(request, "at", 0)}
        return web.json_response(await book.digest(mark["event"], mark["at"]) if mark else None)

    async def seen(request):
        event = (await body(request)).get("event")
        if type(event) is not int or not 0 <= event < 2**63:
            raise Refused(400, "event is the number of an event")
        mark = {"event": event, "at": int(time.time())}
        store.save("seen", {**store.load("seen", {}), keeper: mark})
        return web.json_response(mark)

    async def memories(request):
        return web.json_response(store.rows("select person, day, before, after from memories where person = ? order by day desc",
                                            request.match_info["name"]))

    app.add_routes([web.get("/k/firsts", firsts), web.post("/k/firsts/slow", slow), web.get("/k/gone", gone),
                    web.post("/k/seen", seen), web.get("/k/memories/{name}", memories)])
