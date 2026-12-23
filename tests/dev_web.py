"""Serves web.py over a made-up world, so the page and the API can be tried without the simulation.

docker run --rm -p 127.0.0.1:8399:8000 -v "$PWD:/app:ro" python:3.12-slim sh -c "pip install -q aiohttp && python /app/tests/dev_web.py"

Keeper: keeper / keeper. Service tokens: token-mira, token-oren and so on. The world starts paused.
"""
import asyncio
import sys
import tempfile
import time
from pathlib import Path

from aiohttp import web

sys.path.insert(0, str(Path(__file__).parent.parent / "runner"))
from centoria.store import Store  # noqa: E402
from centoria.web import make_app  # noqa: E402


def someone(name, group, place, credits, **more):
    return {"name": name, "group": group, "temperament": "patient, counts things", "model": "fake:4b", "born_day": 1,
            "age": 8, "lifespan": 40, "credits": credits, "place": place, "seat": None, "alive": True,
            "died_day": None, "cause": None, "ate_today": True, "hungry_days": 0, "asleep_until": None, "broke": False, "parents": [], "children": [],
            "wants_child_with": None, "memory": f"I am {name}.\n<b>not markup</b>", "today": ["08:00 woke up"], **more}


class Machines:
    async def repos(self):
        return [{"full_name": "mira/almanac", "owner": "mira", "description": "Weather notes",
                 "updated": "2026-01-02T10:00:00Z", "stars": 1}]


class World:
    def __init__(self, path):
        self.store = Store(path)
        self.machines = Machines()
        people = [
            someone("Mira", "North", "hall", 22, seat="computer-1", children=["Lin"]),
            someone("Tomas", "North", "square", 3, ate_today=False, hungry_days=2, children=["Lin"]),
            someone("Lin", "North", "square", 6, born_day=7, age=2, parents=["Mira", "Tomas"]),
            someone("Oren", "South", "hall", 17, ate_today=False, wants_child_with="Sava"),
            someone("Sava", "South", "library", 9, parents=["Ada"], asleep_until=20),
            someone("Ada", "South", None, 0, alive=False, died_day=7, cause="old age", children=["Sava"])]
        self.state = {
            "world": "dev", "name": "Centoria", "day": 9, "hour": 14, "phase": "day", "paused": True, "delay": 2.0,
            "places": [{"id": "square", "name": "the Square", "computers": []},
                       {"id": "hall", "name": "the Computer Hall", "computers": ["computer-1", "computer-2"]},
                       {"id": "library", "name": "the Library", "computers": []}],
            "seats": {"computer-1": "Mira", "computer-2": None}, "people": {p["name"]: p for p in people},
            "perf": {"hours": 206, "turns": 640, "calls": 1284, "tokens_in": 2100000, "tokens_out": 98000,
                     "call_ms": 2390000, "last_hour_ms": 9400, "started": time.time()},
            "product": {"connected": False, "note": "made-up world"}, "visits": 0,
            "board": {"note": "stays on the server", "time": {"day_seconds": 3600, "hours_per_day": 24}}}
        self.event("say", "Tomas", "Lin, the bread costs three. I have three.", "square")
        self.event("think", "Lin", "The hall has two computers.", "square")
        self.event("run", "Mira", "git push", "hall", {
            "computer": "computer-1", "command": "git push", "output": "main -> main\n<script>alert(1)</script>"})
        self.event("say", "Oren", "Are you nearly done?", "hall")
        self.event("payout", None, "everyone received 6 credits")
        self.store.turn(9, 14, "Mira", "fake:4b", [
            {"role": "system", "content": "You are Mira. You live in Centoria."},
            {"role": "user", "content": "It is day 9, 14:00."},
            {"role": "assistant", "content": "", "tool_calls": [
                {"function": {"name": "run", "arguments": {"command": "git push"}}}]},
            {"role": "tool", "tool_name": "run", "content": "main -> main"}], 2100, 1840, 96)
        for day in range(1, 9):
            self.store.run("insert into days values(?, ?)", day, '{"alive": %d, "births": 0, "deaths": 0, "credits": %d,'
                           ' "meals": 5, "posts": 2, "docs": 1, "repos": 1, "calls": 140, "tokens_out": 11000,'
                           ' "seconds": 212.4}' % (4 + day % 3, 30 + day * 4))

    def owner(self, token):
        return next((n for n, p in self.state["people"].items() if p["alive"] and token == "token-" + n.lower()), None)

    def now(self):
        return self.state["day"], self.state["hour"]

    def event(self, kind, actor, text, place=None, data=None):
        return self.store.event(*self.now(), kind, actor, text, place, data)

    def control(self, paused=None, delay=None, step=False):
        if paused is not None:
            self.state["paused"] = paused
        if delay is not None:
            self.state["delay"] = delay
        if step:
            self.hour()

    async def visit(self, name, place_id, text):
        if place_id not in [p["id"] for p in self.state["places"]] or not text.strip():
            raise ValueError("a visitor speaks some words in a place that exists")
        heard = [p["name"] for p in self.state["people"].values() if p["alive"] and p["place"] == place_id
                 and (p["asleep_until"] is None or self.state["hour"] >= p["asleep_until"])]
        self.state["visits"] += 1
        self.event("visit", name, text, place_id, {"heard": heard})
        replies = []
        for listener in heard:
            await asyncio.sleep(1.5)
            replies.append({"name": listener, "text": f"I am {listener}. I heard: {text}"})
            self.event("say", listener, replies[-1]["text"], place_id, {"to_visitor": True})
        return {"heard": heard, "replies": replies}

    def hour(self):
        self.state["hour"] += 1
        if self.state["hour"] == 24:
            self.state["hour"], self.state["day"] = 0, self.state["day"] + 1
            self.event("day", None, f"day {self.state['day']} began")
        self.state["perf"]["hours"] += 1
        self.event("say", "Sava", f"It is {self.state['hour']}:00.", "library")

    async def live(self, app):
        async def loop():
            while True:
                await asyncio.sleep(1 + self.state["delay"])
                if not self.state["paused"]:
                    self.hour()
        task = asyncio.create_task(loop())
        yield
        task.cancel()


if __name__ == "__main__":
    world = World(Path(tempfile.mkdtemp()) / "world.db")
    app = make_app(world, "keeper", "keeper", "dev-secret")
    app.cleanup_ctx.append(world.live)
    web.run_app(app, port=8000)
