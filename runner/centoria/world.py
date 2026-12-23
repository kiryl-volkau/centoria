"""The world: it keeps the board true. Who is where, who has what, who is alive, what hour it is.
Nothing here tells an inhabitant what to do; it states facts and applies consequences."""
import asyncio
import re
import secrets
import time
import random

from pathlib import Path

from .mind import describe

ROOT = Path(__file__).resolve().parents[2]


def tool(name, about, /, **params):
    return {"type": "function", "function": {
        "name": name, "description": about,
        "parameters": {"type": "object", "required": [k for k, v in params.items() if not v.startswith("(optional)")],
                       "properties": {k: {"type": "integer" if k in ("amount", "hours") else "string", "description": v}
                                      for k, v in params.items()}}}}


TOOLS = [
    tool("say", "Say something aloud. Everyone awake in the same place hears it. Once an hour.", text="what you say"),
    tool("go", "Walk to another place.", place="the place"),
    tool("eat", "Buy a meal and eat it."),
    tool("pay", "Give some of your credits to someone, wherever they are.", to="who receives them",
         amount="how many credits", note="(optional) what it is for"),
    tool("sit", "Sit down at a free computer in the place you are in.", computer="(optional) which computer"),
    tool("run", "Run a shell command on the computer you are sitting at and see its output.", command="the command"),
    tool("leave", "Get up from the computer."),
    tool("have_child", "Have a child. You give the child some of your credits.", name="the child's name"),
    tool("sleep", "Sleep. This ends your hour. Hours asleep cost nothing.",
         hours="(optional) how many hours to sleep; without it, until morning"),
    tool("wait", "Do nothing more this hour and stay awake."),
]
MEAL_ONLY = [t for t in TOOLS if t["function"]["name"] in ("eat", "sleep")]
ANSWER = [t for t in TOOLS if t["function"]["name"] in ("say", "wait")]


class World:
    def __init__(self, world, board, store, mind, machines, log=print):
        self.id, self.board, self.store, self.mind, self.machines, self.log = world, board, store, mind, machines, log
        self.rng = random.Random(board.get("seed"))
        self.wake = asyncio.Event()
        self.step = False
        self.spoke = set()
        self.directives = {}  # test scenarios only; refused outside test worlds
        self.tokens = store.load("tokens", {})
        self.state = store.load("world")

    # ---- founding

    async def found(self):
        if self.state:
            for token, name in self.tokens.items():
                await self.machines.add_person(name, token)
            return
        b, places, computers = self.board, [], 0
        for p in b["places"]:
            mine = [f"computer-{computers + i + 1}" for i in range(p.get("computers", 0))]
            computers += len(mine)
            places.append({"id": p["id"], "name": p["name"], "computers": mine})
        self.state = {
            "world": self.id, "name": b["name"], "day": 1, "hour": b["time"]["first_hour"], "phase": "day",
            "paused": True, "delay": b["time"]["day_seconds"] / b["time"]["hours_per_day"], "places": places,
            "seats": {c: None for p in places for c in p["computers"]}, "people": {},
            "product": {"connected": False, "note": "no operator configuration"}, "visits": 0,
            "tally": self.tally(),
            "perf": {"hours": 0, "turns": 0, "calls": 0, "tokens_in": 0, "tokens_out": 0, "call_ms": 0,
                     "last_hour_ms": 0, "last_hour_turns": 0, "started": time.time()},
            "board": b,
        }
        for i in b["inhabitants"]:
            home = next(p for p in b["places"] if p["id"] == i["home"])
            mates = [o["name"] for o in b["inhabitants"] if o["home"] == i["home"] and o is not i]
            origin = (f"Your home is {home['name']}" + (", which you share with " + " and ".join(mates) if mates else "")
                      + ". " + home.get("about", "")).strip()
            person = await self.born(i["name"], i["traits"], i["age"], i.get("credits", b["economy"]["starting_credits"]),
                                     i["home"], origin=origin, model=i.get("model"))
            person["memory"] = " ".join((home.get("upbringing", "") + " " + i.get("memory", "")).split())
            if home.get("keeps"):  # a household that owns an organization on the hub
                await self.machines.add_owner(home["keeps"], i["name"])
        for item in b.get("imports", []):  # open-source software from outside, brought in once
            try:
                await self.machines.bring(item["from"], item["into"])
            except Exception as e:
                self.event("error", None, f"{item['into']} was not brought in: {e}")
        for book in b.get("books", []):  # what the library holds before anyone alive wrote anything
            self.store.run("insert into docs(day, hour, author, title, text) values(0, ?, ?, ?, ?)",
                           b["time"]["first_hour"], book["author"], book["title"], (ROOT / book["file"]).read_text())
        self.event("day", None, f"{b['name']} begins.")
        self.save()

    def tally(self):
        return {"births": 0, "deaths": 0, "meals": 0, "turns": 0, "calls": 0, "tokens_out": 0, "started": time.time()}

    async def born(self, name, traits, age, credits, home, origin="", parents=(), model=None):
        s = self.state
        person = {
            "name": name, "group": home, "temperament": ", ".join(traits), "origin": origin,
            "model": model or self.rng.choice(self.board["mind"]["models"]),
            "born_day": s["day"] - age, "age": age, "lifespan": self.board["life"]["lifespan"],
            "credits": credits, "place": home, "seat": None, "alive": True, "died_day": None, "cause": None,
            "ate_today": False, "hungry_days": 0, "asleep_until": None, "broke": False, "waits": False,
            "parents": list(parents), "children": [],
            "memory": "", "today": [],
        }
        s["people"][name] = person
        token = secrets.token_hex(16)
        self.tokens[token] = name
        self.store.save("tokens", self.tokens)
        await self.machines.add_person(name, token)
        return person

    # ---- small helpers

    def save(self):
        self.store.save("world", self.state)

    def now(self):
        return self.state["day"], self.state["hour"]

    def owner(self, token):
        person = self.state["people"].get(self.tokens.get(token))
        return person["name"] if person and person["alive"] else None

    def event(self, kind, actor, text, place=None, data=None):
        return self.store.event(self.state["day"], self.state["hour"], kind, actor, text, place, data)

    def control(self, paused=None, delay=None, step=False):
        s = self.state
        if paused is not None and paused != s["paused"]:
            s["paused"] = bool(paused)
            self.event("keeper", None, "The keeper paused the world." if paused else "The keeper let the world run.")
        if delay is not None:
            s["delay"] = max(0.0, float(delay))
        if step:
            self.step = True
        self.wake.set()

    def living(self):
        return [p for p in self.state["people"].values() if p["alive"]]

    def find(self, name):
        wanted = str(name or "").strip().lower()
        return next((p for p in self.state["people"].values() if p["name"].lower() == wanted), None)

    def place(self, place_id):
        return next(p for p in self.state["places"] if p["id"] == place_id)

    def awake(self, p):
        if p["broke"] and p["credits"] < self.board["economy"]["turn_cost"]:
            return False
        return p["alive"] and (p["asleep_until"] is None or self.state["hour"] >= p["asleep_until"])

    def here(self, person):
        return [p for p in self.living() if p["place"] == person["place"] and p is not person]

    def tell(self, people, line):
        stamp = f"{self.state['hour']:02d}:00 "
        for p in people:
            if p["alive"]:
                p["today"] = (p["today"] + [stamp + line[:700]])[-60:]

    def unread(self, name):
        return self.store.rows("select count(*) n from mail where recipient=? and unread=1", name)[0]["n"]

    def possible(self, p, tools=TOOLS):
        """The actions open to someone right now. A mind's reply is constrained to these."""
        eco, life, seats = self.board["economy"], self.board["life"], self.state["seats"]
        open_now = {
            "say": p["name"] not in self.spoke,
            "eat": not p["ate_today"] and p["credits"] >= eco["meal_price"],
            "pay": p["credits"] > 0 and len(self.living()) > 1,
            "sit": not p["seat"] and any(not seats[c] for c in self.place(p["place"])["computers"]),
            "run": bool(p["seat"]),
            "leave": bool(p["seat"]),
            "have_child": (p["age"] >= life["adult_age"] and p["credits"] >= eco["child_gift"]
                           and len(self.living()) < life["population_cap"]),
        }
        return [t for t in tools if open_now.get(t["function"]["name"], True)]

    # ---- what an inhabitant is shown

    def facts(self, p, acting=True):
        b, s = self.board, self.state
        t, life, eco = b["time"], b["life"], b["economy"]
        last = t["first_hour"] + t["hours_per_day"]
        places = "; ".join(pl["name"] + (f" ({len(pl['computers'])} computers)" if pl["computers"] else "")
                           for pl in s["places"])
        lines = [
            f"You are {p['name']}, a person living in {s['name']}. This is your own life. You are not an assistant, "
            "and nobody is waiting for an answer from you.",
            f"Your temperament: {p['temperament']}.",
            p["origin"],
            f"How things are in {s['name']}:",
            f"- A day runs from {t['first_hour']:02d}:00 to {last:02d}:00. At night everyone sleeps.",
            f"- An hour awake costs {eco['turn_cost']} credit. Sleeping costs nothing. A person without credits "
            "sleeps until credits arrive.",
            f"- A meal costs {eco['meal_price']} credits and lasts the day. A person who goes "
            f"{life['starve_after']} days in a row without a meal dies.",
            f"- Every morning each person receives {eco['dawn_allowance']} credits. Anyone can pay anyone any "
            "amount, for anything.",
            f"- People here live {life['lifespan']} days and then die.",
            f"- Places: {places}. You hear, and are heard by, only the people awake in the same place.",
            "- One person can sit at a computer at a time. A computer reaches the settlement's services: the hub, "
            "where repositories of code and files are kept; the feed, for public posts and replies; mail, for "
            "private letters; the library, for books. Typing help at a computer lists the commands. What people "
            "put on the services stays there after they die.",
            f"- A person at least {life['adult_age']} day old can have a child by giving it {eco['child_gift']} "
            f"credits. No more than {life['population_cap']} people can be alive at once.",
            f"- Each night you rewrite your memory, in at most {b['mind']['memory_words']} words. In the morning "
            "you know only what is written there, and what the world shows you.",
        ]
        if acting:
            lines += ["You live by choosing actions. Each reply of yours is one action, written as JSON. After each "
                      "action you are shown what happened and can choose another. The actions:", describe(TOOLS)]
        return "\n".join(line for line in lines if line)

    def sight(self, p):
        s, eco = self.state, self.board["economy"]
        fed = "You have eaten today." if p["ate_today"] else (
            "You have not eaten today." + (f" You have gone {p['hungry_days']} days without a meal."
                                           if p["hungry_days"] else ""))
        here = self.here(p)
        where = self.place(p["place"])["name"] + (f", sitting at {p['seat']}" if p["seat"] else "")
        lines = [
            f"Day {s['day']}, {s['hour']:02d}:00. You are {p['age']} days old. You have {p['credits']} credits. {fed}",
            f"You are in {where}. " + ("Also here: " + ", ".join(o["name"] for o in here) + "."
                                       if here else "Nobody else is here."),
        ]
        for pl in s["places"]:
            if pl["id"] != p["place"]:
                names = [o["name"] for o in self.living() if o["place"] == pl["id"]]
                lines.append(f"In {pl['name']}: " + (", ".join(names) if names else "nobody") + ".")
        asleep = [o["name"] for o in self.living() if not self.awake(o)]
        if asleep:
            lines.append("Asleep now: " + ", ".join(asleep) + ".")
        if s["seats"]:
            lines.append("Computers: " + ", ".join(f"{c}: {who or 'free'}" for c, who in s["seats"].items()) + ".")
        unread = self.unread(p["name"])
        if unread:
            lines.append(f"There are {unread} unread letters for you in the mail.")
        lines += ["", "What you remember from before today:", p["memory"] or "(nothing)", "",
                  "Today so far:", "\n".join(p["today"]) or "(nothing yet)", "",
                  "Possible now: " + ", ".join(t["function"]["name"] for t in self.possible(p)) + "."]
        if p["name"] in self.directives:
            assert self.id.startswith("test"), "directives exist only in test worlds"
            lines += ["", "Test instruction (exists only in a test world): " + self.directives[p["name"]]]
        return "\n".join(lines)

    # ---- an hour of one life

    async def turn(self, name):
        """One waking hour. Returns False when the person slept through it."""
        p, perf, tally, eco = self.state["people"][name], self.state["perf"], self.state["tally"], self.board["economy"]
        if not self.awake(p):
            return False
        p["asleep_until"] = None
        tools = TOOLS
        if not p["ate_today"] and eco["meal_price"] <= p["credits"] < eco["meal_price"] + eco["turn_cost"]:
            tools = MEAL_ONLY  # the hour is free, so that someone hungry can still eat
            self.tell([p], f"You have {p['credits']} credits: enough for a meal, not for an hour awake as well. "
                           "This hour only eat and sleep are possible.")
        elif p["credits"] < eco["turn_cost"]:
            if p["seat"]:
                await self.do_leave(p)
            if not p.get("broke"):
                p["broke"] = True
                self.event("sleep", name, "has no credits and sleeps", p["place"])
            return False
        else:
            p["credits"] -= eco["turn_cost"]
        p["broke"] = p["waits"] = False
        messages = [{"role": "system", "content": self.facts(p)}, {"role": "user", "content": self.sight(p)}]
        ms = tokens_in = tokens_out = 0
        try:
            for _ in range(self.board["mind"]["steps_per_hour"]):
                if not self.awake(p):
                    break
                open_now = self.possible(p, tools)
                answer = await self.mind.chat(p["model"], messages, open_now, actor=name)
                ms, tokens_in, tokens_out = ms + answer["ms"], tokens_in + answer["tokens_in"], tokens_out + answer["tokens_out"]
                perf["calls"] += 1
                tally["calls"] += 1
                messages.append(answer["message"])  # the action alone; a mind's other text is never kept
                if not answer["calls"]:
                    self.event("error", name, "answered with something that is not an action")
                    break
                for fn, args in answer["calls"]:
                    result = await self.act(p, fn, args if isinstance(args, dict) else {}, open_now)
                    left = ", ".join(t["function"]["name"] for t in self.possible(p, tools))
                    messages.append({"role": "user", "content": f"{result}\nPossible now: {left}."})
                if p["waits"]:
                    break
        except Exception as e:  # one mind failing must not stop the world
            self.event("error", name, f"{type(e).__name__}: {e}")
        perf["turns"] += 1
        perf["tokens_in"] += tokens_in
        perf["tokens_out"] += tokens_out
        perf["call_ms"] += ms
        tally["tokens_out"] += tokens_out
        tally["turns"] += 1
        self.store.turn(self.state["day"], self.state["hour"], name, p["model"], messages, ms, tokens_in, tokens_out)
        self.save()
        return True

    async def act(self, p, fn, args, tools=TOOLS):
        action = getattr(self, "do_" + fn, None)
        if not action or not any(t["function"]["name"] == fn for t in tools):
            self.event("error", p["name"], f"asked for an action that does not exist now: {fn}")
            return f"There is no such action now: {fn}."
        try:
            return await action(p, **{k: v for k, v in args.items() if v not in (None, "")})
        except TypeError:
            return f"That is not how {fn} is used."

    async def do_say(self, p, text):
        if p["name"] in self.spoke:
            return "You have already spoken this hour."
        self.spoke.add(p["name"])
        text, here = str(text).strip()[:600], [o for o in self.here(p) if self.awake(o)]
        self.event("say", p["name"], text, p["place"], {"heard": [o["name"] for o in here]})
        self.tell(here, f'{p["name"]} said: "{text}"')
        self.tell([p], f'You said: "{text}"' + ("" if here else " Nobody was there to hear it."))
        return "Heard by: " + ", ".join(o["name"] for o in here) + "." if here else "Nobody else is here."

    async def do_go(self, p, place):
        wanted = str(place).strip().lower()
        target = next((pl for pl in self.state["places"]
                       if wanted in (pl["id"], pl["name"].lower()) or wanted in pl["name"].lower()), None)
        if not target:
            return "There is no such place. Places: " + ", ".join(pl["name"] for pl in self.state["places"]) + "."
        if target["id"] == p["place"]:
            return f"You are already in {target['name']}."
        if p["seat"]:
            await self.do_leave(p)
        self.tell(self.here(p), f"{p['name']} left for {target['name']}.")
        p["place"] = target["id"]
        here = self.here(p)
        self.tell(here, f"{p['name']} arrived.")
        self.tell([p], f"You went to {target['name']}.")
        self.event("go", p["name"], f"went to {target['name']}", p["place"])
        return f"You are in {target['name']}. " + ("Here: " + ", ".join(o["name"] for o in here) + "."
                                                   if here else "Nobody else is here.")

    async def do_eat(self, p):
        price = self.board["economy"]["meal_price"]
        if p["ate_today"]:
            return "You have already eaten today."
        if p["credits"] < price:
            return f"A meal costs {price} credits. You have {p['credits']}."
        p["credits"] -= price
        p["ate_today"], p["hungry_days"] = True, 0
        self.state["tally"]["meals"] += 1
        self.tell([p], f"You ate a meal for {price} credits.")
        self.event("eat", p["name"], f"ate a meal ({price} credits)", p["place"])
        return f"You ate. You have {p['credits']} credits."

    async def do_pay(self, p, to, amount, note=""):
        other = self.find(to)
        try:
            amount = int(amount)
        except (TypeError, ValueError):
            return "The amount has to be a whole number of credits."
        if not other or not other["alive"] or other is p:
            return f"There is nobody alive called {to} to pay."
        if amount <= 0 or amount > p["credits"]:
            return f"You have {p['credits']} credits."
        p["credits"] -= amount
        other["credits"] += amount
        note = f" ({str(note)[:200]})" if note else ""
        self.tell([other], f"{p['name']} paid you {amount} credits{note}.")
        self.tell([p], f"You paid {other['name']} {amount} credits{note}.")
        self.event("pay", p["name"], f"paid {other['name']} {amount} credits{note}", p["place"],
                   {"to": other["name"], "amount": amount})
        return f"Paid. You have {p['credits']} credits."

    async def do_sit(self, p, computer=None):
        seats, mine = self.state["seats"], self.place(p["place"])["computers"]
        if p["seat"]:
            return f"You are already sitting at {p['seat']}."
        if not mine:
            return "There are no computers in this place."
        free = [c for c in mine if not seats[c]]
        if computer and str(computer).strip().lower() in mine:
            free = [c for c in free if c == str(computer).strip().lower()]
        if not free:
            return "No computer is free. " + ", ".join(f"{c}: {seats[c] or 'free'}" for c in mine) + "."
        seats[free[0]] = p["name"]
        p["seat"] = free[0]
        self.tell(self.here(p), f"{p['name']} sat down at {free[0]}.")
        self.tell([p], f"You sat down at {free[0]}.")
        self.event("sit", p["name"], f"sat down at {free[0]}", p["place"])
        try:
            screen = await self.machines.run(free[0], p["name"], "help")
        except Exception as e:
            screen = f"The computer did not respond: {e}"
        return f"You are sitting at {free[0]}. Its screen shows:\n{screen}"

    async def do_leave(self, p):
        if not p["seat"]:
            return "You are not sitting at a computer."
        seat, p["seat"] = p["seat"], None
        self.state["seats"][seat] = None
        self.tell(self.here(p), f"{p['name']} got up from {seat}.")
        self.tell([p], f"You got up from {seat}.")
        self.event("leave", p["name"], f"got up from {seat}", p["place"])
        return f"You got up. {seat} is free."

    async def do_run(self, p, command):
        if not p["seat"]:
            return "You are not sitting at a computer."
        command = str(command)
        try:
            output = await self.machines.run(p["seat"], p["name"], command)
        except Exception as e:
            output = f"The computer did not respond: {e}"
        self.event("run", p["name"], command[:500], p["place"],
                   {"computer": p["seat"], "command": command, "output": output})
        self.tell([p], f"At {p['seat']} you ran: {command[:200]}\n{output[:400]}")
        return output or "(no output)"

    async def do_have_child(self, p, name):
        life, gift = self.board["life"], self.board["economy"]["child_gift"]
        name = str(name).strip().capitalize()
        if p["age"] < life["adult_age"]:
            return f"A parent has to be at least {life['adult_age']} day old."
        if len(self.living()) >= life["population_cap"]:
            return f"{life['population_cap']} people are alive. There is no room for another."
        if p["credits"] < gift:
            return f"A child receives {gift} credits from its parent. You have {p['credits']}."
        if not re.fullmatch(r"[A-Z][a-z]{1,11}", name) or self.find(name):
            return "A child's name is one word of letters that nobody here has had before."
        p["credits"] -= gift
        p["children"].append(name)
        traits = self.rng.sample(life["traits"], 3)
        child = await self.born(name, traits, 0, gift, p["group"], parents=[p["name"]],
                                origin=f"You were born here, in {self.place(p['group'])['name']}. Your parent is {p['name']}.")
        self.state["tally"]["births"] += 1
        self.tell([child], f"You were born. Your parent is {p['name']}.")
        self.tell([o for o in self.living() if o is not child], f"{name} was born, child of {p['name']}.")
        self.event("birth", name, f"was born to {p['name']}", child["place"], {"parents": [p["name"]]})
        return f"{name} is born. You have {p['credits']} credits."

    async def do_wait(self, p):
        p["waits"] = True
        return "The hour passes."

    async def do_sleep(self, p, hours=None):
        last = self.board["time"]["first_hour"] + self.board["time"]["hours_per_day"]
        try:
            until = min(last, self.state["hour"] + max(1, int(hours)))
        except (TypeError, ValueError):
            until = last
        if p["seat"]:
            await self.do_leave(p)
        p["asleep_until"] = until
        self.tell([p], "You slept." if until >= last else f"You slept until {until:02d}:00.")
        self.event("sleep", p["name"], "sleeps until morning" if until >= last else f"sleeps until {until:02d}:00",
                   p["place"])
        return "You sleep."

    # ---- a visitor from outside

    async def visit(self, name, place_id, text):
        """A person from outside speaks in a place. Those awake there hear it and may answer at once,
        outside the world's hours and at no cost to them. The record marks both sides."""
        name, text = " ".join(str(name).split())[:40] or "Visitor", str(text).strip()[:600]
        place = next((pl for pl in self.state["places"] if pl["id"] == place_id), None)
        if not place or not text:
            raise ValueError("a visitor speaks some words in a place that exists")
        heard = [p for p in self.living() if p["place"] == place_id and self.awake(p)]
        self.state["visits"] = self.state.get("visits", 0) + 1
        self.event("visit", name, text, place_id, {"heard": [p["name"] for p in heard]})
        self.tell(heard, f'{name}, a visitor from outside {self.state["name"]}, said: "{text}"')

        async def answer(p):
            messages = [{"role": "system", "content": self.facts(p)},
                        {"role": "user", "content": self.sight(p) + f"\n\n{name} is standing here now. "
                         "Speaking with a visitor takes none of your hour."}]
            try:
                reply = await self.mind.chat(p["model"], messages, ANSWER, actor=p["name"])
            except Exception as e:
                self.event("error", p["name"], f"{type(e).__name__}: {e}")
                return None
            said = next((a.get("text") for fn, a in reply["calls"] if fn == "say"), None)
            self.store.turn(self.state["day"], self.state["hour"], p["name"], p["model"],
                            messages + [reply["message"]], reply["ms"], reply["tokens_in"], reply["tokens_out"])
            if not said:
                return None
            said = str(said).strip()[:600]
            self.event("say", p["name"], said, place_id, {"to_visitor": True, "heard": [o["name"] for o in heard if o is not p]})
            self.tell([o for o in heard if o is not p], f'{p["name"]} said: "{said}"')
            self.tell([p], f'You said: "{said}"')
            return {"name": p["name"], "text": said}

        replies = [r for r in await asyncio.gather(*(answer(p) for p in heard)) if r]
        self.save()
        return {"heard": [p["name"] for p in heard], "replies": replies}

    # ---- the night, and the morning after

    async def remember(self, p):
        words = self.board["mind"]["memory_words"]
        ask = (f"Day {self.state['day']} is over and you are falling asleep.\n\n"
               f"What you remembered this morning:\n{p['memory'] or '(nothing)'}\n\n"
               f"Today:\n" + ("\n".join(p["today"]) or "(nothing happened)") +
               f"\n\nWrite your memory as you will have it tomorrow, in plain words, at most {words} of them. "
               "Tomorrow you will know only what is written there, and what the world shows you.")
        messages = [{"role": "system", "content": self.facts(p, acting=False)}, {"role": "user", "content": ask}]
        try:
            answer = await self.mind.chat(p["model"], messages, actor=p["name"], max_tokens=int(words * 2.2))
        except Exception as e:
            self.event("error", p["name"], f"{type(e).__name__}: {e}")
            return
        messages.append(answer["message"])
        kept = " ".join(answer["content"].split(" ")[:int(words * 1.3)])
        if kept.strip():
            p["memory"] = kept
        perf, tally = self.state["perf"], self.state["tally"]
        perf["calls"] += 1
        perf["tokens_in"] += answer["tokens_in"]
        perf["tokens_out"] += answer["tokens_out"]
        perf["call_ms"] += answer["ms"]
        tally["calls"] += 1
        tally["tokens_out"] += answer["tokens_out"]
        self.store.turn(self.state["day"], self.state["hour"], p["name"], p["model"], messages, answer["ms"],
                        answer["tokens_in"], answer["tokens_out"])
        self.event("memory", p["name"], p["memory"], p["place"])

    def die(self, p, cause):
        p["alive"], p["died_day"], p["cause"] = False, self.state["day"], cause
        if p["seat"]:
            self.state["seats"][p["seat"]], p["seat"] = None, None
        self.state["tally"]["deaths"] += 1
        self.event("death", p["name"], f"died of {cause}, aged {p['age']} days", p["place"], {"cause": cause})
        self.tell(self.living(), f"{p['name']} died of {cause}, aged {p['age']} days.")

    async def night(self):
        s, b = self.state, self.board
        s["phase"] = "night"
        for p in self.living():
            if p["seat"]:
                s["seats"][p["seat"]], p["seat"] = None, None
        await asyncio.gather(*(self.remember(p) for p in self.living()))
        tally = s["tally"]
        try:
            repos = len(await self.machines.repos())
        except Exception:
            repos = None
        count = lambda table: self.store.rows(f"select count(*) n from {table}")[0]["n"]
        self.store.run("insert or replace into days(day, stats) values(?, json(?))", s["day"], __import__("json").dumps({
            "alive": len(self.living()), "births": tally["births"], "deaths": tally["deaths"],
            "credits": sum(p["credits"] for p in self.living()), "meals": tally["meals"],
            "posts": count("posts"), "docs": count("docs"), "mail": count("mail"), "repos": repos,
            "turns": tally["turns"], "calls": tally["calls"], "tokens_out": tally["tokens_out"],
            "seconds": round(time.time() - tally["started"], 1)}))
        s["tally"] = self.tally()
        s["day"] += 1
        s["hour"] = b["time"]["first_hour"]
        for p in self.living():
            p["age"] += 1
            p["hungry_days"] = 0 if p["ate_today"] else p["hungry_days"] + 1
            p["ate_today"], p["today"], p["asleep_until"] = False, [], None
        for p in self.living():
            if p["age"] >= p["lifespan"]:
                self.die(p, "old age")
            elif p["hungry_days"] >= b["life"]["starve_after"]:
                self.die(p, "hunger")
        living = self.living()
        if not living:
            s["phase"], s["paused"] = "extinct", True
            self.event("day", None, f"Day {s['day']}. Nobody is left alive.")
            return
        share = b["economy"]["dawn_allowance"]
        for p in living:
            p["credits"] += share
        self.tell(living, f"Morning. You received {share} credits.")
        self.event("day", None, f"Day {s['day']} begins. {len(living)} alive; each received {share} credits.")
        s["phase"] = "day"

    async def hour(self):
        """One hour for everyone awake. Time moves only when the hour is complete, so a slow model ages nobody."""
        s, last = self.state, self.board["time"]["first_hour"] + self.board["time"]["hours_per_day"]
        started = time.monotonic()
        self.spoke.clear()
        names = [p["name"] for p in self.living()]
        self.rng.shuffle(names)
        turns = sum(await asyncio.gather(*(self.turn(n) for n in names)))
        acted = turns > 0
        s["perf"]["hours"] += 1
        s["perf"]["last_hour_turns"] = turns
        s["hour"] += 1
        if not acted and not any(self.awake(p) and p["credits"] >= self.board["economy"]["turn_cost"]
                                 for p in self.living()):
            s["hour"] = last  # everyone sleeps: go straight to the night
        if s["hour"] >= last:
            await self.night()
        s["perf"]["last_hour_ms"] = int((time.monotonic() - started) * 1000)
        self.save()
        return acted

    async def live(self):
        while True:
            while (self.state["paused"] or self.state["phase"] == "extinct") and not self.step:
                self.wake.clear()
                self.save()
                await self.wake.wait()
            self.step = False
            if self.state["phase"] == "extinct":
                continue
            started = time.monotonic()
            acted = await self.hour()
            rest = self.state["delay"] - (time.monotonic() - started)
            if acted and rest > 0:  # delay = real seconds an hour takes; 0 = as fast as the machine allows
                self.wake.clear()
                try:
                    await asyncio.wait_for(self.wake.wait(), rest)
                except asyncio.TimeoutError:
                    pass
