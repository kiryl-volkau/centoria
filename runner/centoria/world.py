"""The world: it keeps the board true. Who is where, who has what, who is alive, what hour it is.
Nothing here tells an inhabitant what to do; it states facts and applies consequences."""
import asyncio
import re
import secrets
import time
import random

from pathlib import Path

from . import past
from .growth import BARRED, STATS, Lives, old
from .land import Bodies, Land
from .chronicle import Chronicle
from .machines import KEYS, cut
from .village import WORK, Village
from .physics import Physics
from .gifts import Gifts
from .mind import Halt, fitted

ROOT = Path(__file__).resolve().parents[2]


def tool(name, about, /, **params):
    return {"type": "function", "function": {
        "name": name, "description": about,
        "parameters": {"type": "object", "required": [k for k, v in params.items() if not v.startswith("(optional)")],
                       "properties": {k: {"type": "integer" if k in ("amount", "hours", "line", "paces") else "string", "description": v}
                                      for k, v in params.items()}}}}


TOOLS = [
    tool("say", "Say something aloud. Everyone awake within hearing hears it. Once an hour.", text="what you say"),
    tool("go", "Walk to a place you know, to a person or thing in sight, or in a compass direction.",
         place="the place, person or thing, or north, northeast, east, southeast, south, southwest, west, northwest",
         paces="(optional) how many paces, when it is a direction; without it, 20"),
    tool("look", "Look around: who and what is in sight, the ground, the places you know. Or look closely at one thing "
                 "or person in sight.", at="(optional) the one thing or person"),
    tool("take", "Pick up something within reach, or buy something from the store in the kitchen.", thing="what you take"),
    tool("drop", "Put down something you carry.", thing="what you put down"),
    tool("give", "Hand something you carry to someone near you.", to="who receives it", thing="what you hand over"),
    tool("eat", "Eat food you carry, or buy a meal in the kitchen and eat it.", thing="(optional) which food"),
    tool("inscribe", "Cut a line of words into a stone or another thing you stand next to. It stays there.",
         on="the thing", text="the words"),
    tool("ring", "Ring the bell you stand next to. It is heard over the whole land."),
    tool("pay", "Give some of your credits to someone, wherever they are.", to="who receives them",
         amount="how many credits", note="(optional) what it is for"),
    tool("sit", "Sit down at a free computer that you stand next to.", computer="(optional) which computer"),
    tool("have_child", "Have a child. You give the child some of your credits.", name="the child's name"),
    tool("sleep", "Sleep. This ends your hour. Hours asleep cost nothing.",
         hours="(optional) how many hours to sleep; without it, until morning"),
    tool("wait", "Do nothing more this hour and stay awake."),
]
TOOLS += [tool(name, about, **params) for name, about, params in WORK]
# Open to someone sitting at a computer. Each person has one terminal on each computer, and it stays as they left it.
COMPUTER = [
    tool("run", "Run a shell command in your terminal and see its output.", command="the command"),
    tool("write", "Write a file. The whole content is given here; a file of that name is replaced.",
         file="its name", content="everything the file will contain"),
    tool("open", "See the text of a file, a directory or a web address.", target="a file name, a directory or http://...",
         line="(optional) the line of the file to start from"),
    tool("type", "Type into the program that is running in your terminal; Enter follows the text.",
         text="the text", key="(optional) a key pressed after the text in place of Enter, such as ctrl+c, escape, tab, up"),
    tool("screen", "See your terminal's screen as it is now."),
    tool("leave", "Get up from the computer."),
]
AT_COMPUTER = {t["function"]["name"] for t in COMPUTER} - {"leave"}
TOOLS += COMPUTER
MEAL_ONLY = [t for t in TOOLS if t["function"]["name"] in ("go", "take", "eat", "sleep")]
ANSWER = [t for t in TOOLS if t["function"]["name"] in ("say", "wait")]


def recent(lines, room=7000, whole=8):
    """A day's lines, the older ones shortened once the day has grown long."""
    if sum(map(len, lines)) <= room:
        return lines
    return [line if len(line) <= 140 else line[:140] + " ..." for line in lines[:-whole]] + lines[-whole:]


class World(Gifts, Physics, Village, Bodies, Lives):
    def __init__(self, world, board, store, mind, machines, log=print):
        self.id, self.board, self.store, self.mind, self.machines, self.log = world, board, store, mind, machines, log
        self.rng = random.Random(board.get("seed"))
        self.wake = asyncio.Event()
        self.resumed = asyncio.Event()  # unset while minds wait for the keeper: see think()
        self.resumed.set()
        self.step = False
        self.spoke = set()
        self.help = ""  # what "help" prints on the computers
        self.directives = {}  # test scenarios only; refused outside test worlds
        self.tokens = store.load("tokens", {})
        self.state = store.load("world")
        self.land = Land(self.state["board"] if self.state and "land" in self.state["board"] else board)
        self.visitor = {"x": self.land.spawn[0], "z": self.land.spawn[1], "present": False}
        machines.clock = self.clock  # what the commands date and git on the computers go by
        self.chronicle = Chronicle(self)  # the Keeper's own records
        self.listen()  # and the count of what each person has done

    # ---- founding

    async def found(self):
        if self.state:
            self.settle()
            self.lives()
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
        self.settle()
        for i in b["inhabitants"]:
            home = next(p for p in b["places"] if p["id"] == i["home"])
            person = await self.born(i["name"], i["traits"], i["years"], i.get("credits", b["economy"]["starting_credits"]),
                                     i["home"], origin=home.get("about", ""), model=i.get("model"))
            person["grew"] = i.get("grew", "")
            person["memory"] = " ".join((home.get("upbringing", "") + " " + i.get("memory", "")).split())
            if home.get("keeps"):  # a household that owns an organization on the hub
                await self.machines.add_owner(home["keeps"], i["name"])
        await past.found(self)  # the dead, and what they left on the hub and the feed
        self.settle()  # and the stones with their names
        self.lives()
        for item in b.get("imports", []):  # open-source software from outside, brought in once
            try:
                await self.machines.bring(item["from"], item["into"])
            except Exception as e:
                self.event("error", None, f"{item['into']} was not brought in: {e}")
        for book in b.get("books", []):  # what the library holds before anyone alive wrote anything
            self.store.run("insert into docs(day, hour, author, title, text) values(?, ?, ?, ?, ?)",
                           book.get("day", 0), b["time"]["first_hour"], book["author"], book["title"], (ROOT / book["file"]).read_text())
        self.event("day", None, f"{b['name']} begins.")
        self.save()

    def tally(self):
        return {"births": 0, "deaths": 0, "meals": 0, "turns": 0, "calls": 0, "tokens_out": 0, "started": time.time()}

    async def born(self, name, traits, years, credits, home, origin="", parents=(), model=None):
        s = self.state
        person = {
            "name": name, "group": home, "temperament": ", ".join(traits), "origin": origin,
            "model": model or self.rng.choice(self.board["mind"]["models"]),
            "lifespan": self.board["life"]["lifespan"], "span": self.draw_span(), "grew": "", "stats": dict.fromkeys(STATS, 0),
            "credits": credits, "place": home, "seat": None, "alive": True, "died_day": None, "cause": None,
            "ate_today": False, "hungry_days": 0, "asleep_until": None, "broke": False, "waits": False,
            "parents": list(parents), "children": [],
            "memory": "", "today": [],
        }
        person["years"] = years
        self.endow(person, traits)
        self.set_years(person, years)
        s["people"][name] = person
        self.embody(person)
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

    @property
    def day_one(self):
        """The first midnight of the world, in seconds since 1970: the day it was founded."""
        return int(self.state["perf"]["started"]) // 86400 * 86400

    def clock(self):
        day, hour = self.now()
        return day, hour, self.day_one + (day - 1) * 86400 + hour * 3600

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
        if paused is False:
            self.resumed.set()
        if delay is not None:
            s["delay"] = max(0.0, float(delay))
        if step:
            self.step = True
        self.wake.set()

    async def think(self, p, messages, tools=None, max_tokens=300):
        """Ask someone's mind. When a paid mind cannot be asked, the world stops in the middle of the hour and says why;
        nobody loses the hour, or the night's memory. It goes on from there when the keeper lets the world run."""
        refused = 0
        while True:
            try:
                return await self.mind.chat(p["model"], messages, tools, actor=p["name"], max_tokens=max_tokens)
            except Halt as e:
                refused += not e.budget
                if refused > 1:  # the provider refuses this one call again: it is an error like any other
                    raise
                if self.resumed.is_set():
                    self.resumed.clear()
                    self.state["paused"] = True
                    self.event("keeper", None, f"The world paused itself: {e}.")
                    self.save()
            await self.resumed.wait()

    def living(self):
        return [p for p in self.state["people"].values() if p["alive"]]

    def find(self, name):
        wanted = str(name or "").strip().lower()
        return next((p for p in self.state["people"].values() if p["name"].lower() == wanted), None)

    def place(self, place_id):
        return next(p for p in self.state["places"] if p["id"] == place_id)

    def awake(self, p):
        if p["broke"] and p["credits"] < self.cost(p):
            return False
        return p["alive"] and (p["asleep_until"] is None or self.state["hour"] >= p["asleep_until"])

    def tell(self, people, line):
        stamp = f"{self.state['hour']:02d}:00 "
        for p in people:
            if p["alive"]:
                p["today"] = (p["today"] + [stamp + line[:700]])[-60:]

    def unread(self, name):
        return self.store.rows("select count(*) n from mail where recipient=? and unread=1", name)[0]["n"]

    def possible(self, p, tools=TOOLS):
        """The actions open to someone right now. A mind's reply is constrained to these."""
        eco, life = self.board["economy"], self.board["life"]
        barred = BARRED[p["stage"]]
        open_now = {
            "say": p["name"] not in self.spoke,
            **self.able(p),
            "pay": p["credits"] > 0 and len(self.living()) > 1,
            **{t["function"]["name"]: bool(p["seat"]) for t in COMPUTER},
            "have_child": p["credits"] >= eco["child_gift"] and len(self.living()) < life["population_cap"],
        }
        return [t for t in tools if t["function"]["name"] not in barred and open_now.get(t["function"]["name"], True)] + (
            self.powers(p) if tools is TOOLS else [])

    def repertoire(self, p):
        """Everything someone of this stage can ever do: away from a computer, and at one."""
        barred = BARRED[p["stage"]]
        return ([t for t in TOOLS if t not in COMPUTER and t["function"]["name"] not in barred] + self.powers(p, now=False),
                [] if "sit" in barred else COMPUTER)

    # ---- what an inhabitant is shown

    def sight(self, p, tools=TOOLS):
        lines = [self.bearing(p), *self.around(p), *self.little_ones(p)]
        unread = self.unread(p["name"])
        if unread and p["stage"] != "infant":
            lines.append(f"There are {unread} unread letters for you in the mail.")
        lines += ["", "What you remember of your life before this morning:", p["memory"] or "(nothing)", "",
                  "Today so far:", "\n".join(recent(p["today"])) or "(nothing yet)", ""]
        if p["seat"]:
            lines += [f"The commands on {p['seat']}:", self.help, "", p.get("screen") or "Your terminal is empty.", ""]
        lines += [
                  "You can now: " + ", ".join(t["function"]["name"] for t in (tools if tools is ANSWER else self.possible(p, tools))) + "."]
        if p["name"] in self.directives:
            assert self.id.startswith("test"), "directives exist only in test worlds"
            lines += ["", "Test instruction (exists only in a test world): " + self.directives[p["name"]]]
        return "\n".join(lines)

    # ---- an hour of one life

    async def turn(self, name):
        """One waking hour. Returns False when the person slept through it."""
        p, perf, tally, eco = self.state["people"][name], self.state["perf"], self.state["tally"], self.board["economy"]
        cost = self.cost(p)
        if not self.awake(p):
            return False
        p["asleep_until"] = None
        tools = TOOLS
        if not p["ate_today"] and eco["meal_price"] <= p["credits"] < eco["meal_price"] + cost:
            tools = MEAL_ONLY  # the hour is free, so that someone hungry can still eat
            self.tell([p], f"You have {p['credits']} credits: enough for a meal, not for an hour awake as well. "
                           "You are too weak for anything but walking, finding food and sleep.")
        elif p["credits"] < cost:
            if p["seat"]:
                await self.do_leave(p)
            if not p.get("broke"):
                p["broke"] = True
                self.event("sleep", name, "has no credits and sleeps", p["place"])
            return False
        else:
            p["credits"] -= cost
        p["broke"] = p["waits"] = False
        self.walk_on(p)
        messages = [{"role": "system", "content": self.facts(p)}, {"role": "user", "content": self.sight(p)}]
        ms = tokens_in = tokens_out = 0
        steps, desk = self.board["mind"]["steps_per_hour"], self.desk["steps_per_hour"] + self.level(p, "machines")
        desk = self.mod(p, "computer_steps", desk)
        if p["stage"] == "infant":
            steps = min(steps, 3)
        try:
            if p["seat"]:
                await self.learn_help(p)
                messages[1]["content"] = self.sight(p)
            while self.awake(p) and (steps > 0 or p["seat"] and desk > 0):
                open_now = [t for t in self.possible(p, tools) if t["function"]["name"] == "leave"
                            or (desk if t["function"]["name"] in AT_COMPUTER else steps) > 0]
                answer = await self.think(p, fitted(messages), open_now, max_tokens=1200 if p["seat"] else 300)
                ms, tokens_in, tokens_out = ms + answer["ms"], tokens_in + answer["tokens_in"], tokens_out + answer["tokens_out"]
                perf["calls"] += 1
                tally["calls"] += 1
                messages.append(answer["message"])  # the action alone; a mind's other text is never kept
                if answer.get("cut") and not answer["calls"]:
                    steps, desk = (steps, desk - 1) if p["seat"] and desk > 0 else (steps - 1, desk)
                    messages[-1] = {"role": "user", "content": "It was too much to do in one go. You lost the thread "
                                                               "halfway, and nothing came of it."}
                    continue
                if not answer["calls"]:
                    self.event("error", name, "answered with something that is not an action")
                    break
                for fn, args in answer["calls"]:
                    if p["seat"] and fn in AT_COMPUTER:
                        desk -= 1
                        if desk < self.mod(p, "computer_steps", 0):  # more than the hour holds for others
                            self.show(p, "computer_steps")
                    else:
                        steps -= 1
                    result = await self.act(p, fn, args if isinstance(args, dict) else {}, open_now)
                    left = ", ".join(n for n in (t["function"]["name"] for t in self.possible(p, tools))
                                     if n == "leave" or (desk if n in AT_COMPUTER else steps) > 0)
                    messages.append({"role": "user", "content": f"{result}\n\nYou can now: {left}."})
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
            return f"As things are, you cannot {fn.replace('_', ' ')}."
        try:
            return await self.chronicle.watch(p, fn, action(p, **{k: v for k, v in args.items() if v not in (None, "")}))
        except TypeError:
            return f"You began to {fn.replace('_', ' ')} without knowing quite what or how, and nothing came of it."

    async def do_say(self, p, text):
        if p["name"] in self.spoke:
            return "You have already spoken this hour."
        self.spoke.add(p["name"])
        text = self.utter(p, text)
        if not text:
            return "Your mouth opens, but you do not have the words yet."
        here = self.hearers(p, text)
        self.event("say", p["name"], text, p["place"], {"heard": [o["name"] for o in here], "x": p["x"], "z": p["z"]})
        visitor = self.visitor_near(p)
        self.tell(here, f'{p["name"]} said: "{text}"')
        self.tell([p], f'You said: "{text}"' + ("" if here or visitor else " Nobody was there to hear it."))
        heard = [o["name"] for o in here] + ["the visitor"] * visitor
        return "Heard by: " + ", ".join(heard) + "." if heard else "Nobody was near enough to hear it."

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
        seats, mine, near = self.state["seats"], self.place(p["place"])["computers"], self.desks(p)
        if p["seat"]:
            return f"You are already sitting at {p['seat']}."
        if p["stage"] == "infant":
            return "The chair is too high for you."
        if not mine:
            return "There is no computer here."
        free, wanted = [c for c in near if not seats[c]], str(computer or "").strip().lower()
        if wanted in mine:
            free = [c for c in free if c == wanted]
        if not free:
            return "There is no free seat beside you. " + "; ".join(
                f"{c}, {self.distance(p, c)}: {seats[c] + ' sits there' if seats[c] else 'free'}" for c in mine) + "."
        self.stand(p, *self.land.at[free[0]]["seat"])
        seats[free[0]] = p["name"]
        p["seat"] = free[0]
        self.tell(self.here(p), f"{p['name']} sat down at {free[0]}.")
        self.tell([p], f"You sat down at {free[0]}.")
        self.event("sit", p["name"], f"sat down at {free[0]}", p["place"])
        await self.learn_help(p)
        try:
            screen = self.screen(p, await self.machines.terminal(free[0], p["name"], "look", 1))
        except Exception as e:
            self.event("error", p["name"], f"{type(e).__name__}: {e}")
            screen = "The screen stays dark."
        return f"You are sitting at {free[0]}. The command help prints this:\n{self.help}\n\n{screen}"

    async def learn_help(self, p):
        if not self.help:
            try:
                text = await self.machines.run(p["seat"], p["name"], "help", whole=True)
                self.help = text if "library" in text else ""
            except Exception as e:
                self.event("error", p["name"], f"{type(e).__name__}: {e}")

    async def do_leave(self, p):
        if not p["seat"]:
            return "You are not sitting at a computer."
        seat, p["seat"] = p["seat"], None
        self.state["seats"][seat] = None
        self.tell(self.here(p), f"{p['name']} got up from {seat}.")
        self.tell([p], f"You got up from {seat}.")
        self.event("leave", p["name"], f"got up from {seat}", p["place"])
        return f"You got up. {seat} is free."

    @property
    def desk(self):
        return {"steps_per_hour": 12, "command_seconds": 60, **self.board.get("computer", {})}

    def screen(self, p, t):
        """A terminal in words: what is on its screen and what state it is in."""
        lines = [t["screen"]] if t["screen"] else []
        if t["state"] == "closed":
            lines.append("[The terminal has closed. The next command opens a new one.]")
        elif t["state"] == "idle":
            lines.append((f"[finished with error code {t['code']}" if t["code"] else "[ready") +
                         ("" if t["screen"] or t["code"] else "; the screen is empty") + f"; directory {t['where']}]")
        else:
            lines.append(f"[{t['program']} is still running in the terminal. type reaches it; the key ctrl+c stops it. "
                         "A command that ends with & runs in the background.]")
        p["screen"] = "Your terminal shows:\n" + cut("\n".join(lines), 700)
        return "\n".join(lines)

    async def use(self, p, action, label, work, kept=300, **data):
        """One action at a computer: do it, record it, and return what the person sees."""
        if not p["seat"]:
            return "You are not sitting at a computer."
        seat = p["seat"]
        try:
            output = await work(seat)
        except (FileNotFoundError, ValueError) as e:
            output = str(e)
        except Exception as e:
            self.event("error", p["name"], f"{type(e).__name__}: {e}")
            output = f"{seat} froze for a while, and nothing came of it."
        self.event("run", p["name"], label[:500], p["place"],
                   {"computer": seat, "action": action, "command": label, "output": output, **data})
        self.tell([p], f"At {seat}: {label[:160]}\n{output if len(output) <= kept else output[:kept] + ' ...'}")
        return output

    async def do_run(self, p, command):
        asked = re.fullmatch(r"\s*open\s+(['\"]?)([^;|&<>]+?)\1\s*", str(command))
        if asked:  # the same word, said to the terminal
            return await self.do_open(p, asked[2])

        async def work(seat):
            t = await self.machines.terminal(seat, p["name"], "run", self.desk["command_seconds"], command=str(command))
            shown = self.screen(p, t)
            return "The command was not run, because another program is running.\n" + shown if t["state"] == "busy" else shown
        return await self.use(p, "run", str(command), work)

    async def do_type(self, p, text="", key=""):
        async def work(seat):
            wanted = str(key).strip().lower().replace("control", "ctrl").replace("-", "+").replace(" ", "")
            pressed = "Enter" if not wanted else KEYS.get(wanted)
            if wanted.startswith("ctrl+") and len(wanted) == 6 and wanted[5].isalpha():
                pressed = "C-" + wanted[5]
            if not pressed:
                raise ValueError(f"There is no key {key}. Keys: ctrl+ and a letter, {', '.join(KEYS)}.")
            return self.screen(p, await self.machines.terminal(seat, p["name"], "type", 20, text=str(text), key=pressed))
        return await self.use(p, "type", "typed: " + " ".join(x for x in (str(text), f"<{key}>" if key else "") if x), work)

    async def do_screen(self, p):
        async def work(seat):
            return self.screen(p, await self.machines.terminal(seat, p["name"], "look", 10))
        return await self.use(p, "screen", "looked at the screen", work)

    async def do_write(self, p, file, content=""):
        content = str(content)
        content += "" if content.endswith("\n") else "\n"

        async def work(seat):
            path = await self.machines.write_file(seat, p["name"], str(file), content)
            lines = content.count("\n")
            return (f"{path} is written: {lines} line{'s' * (lines != 1)}, {len(content)} characters. "
                    f"It is on {seat} alone, in your own files.")
        return await self.use(p, "write", f"wrote {file}", work, content=content[:20000])

    async def do_open(self, p, target, line=1):
        async def work(seat):
            kind, title, text = await self.machines.open(seat, p["name"], str(target).strip())
            if kind == "dir":
                return f"The directory {title} holds:\n{cut(text.rstrip()) or '(nothing)'}"
            if "\0" in text:
                return f"{title} is not a text file."
            rows = text.splitlines()
            try:
                start = min(max(1, int(line)), max(1, len(rows)))
            except (TypeError, ValueError):
                start = 1
            shown, size = [], 0
            for n, row in enumerate(rows[start - 1:], start):
                size += len(row[:1000]) + 6
                if size > self.mod(p, "read", 3500) and shown:
                    break
                if size > 3500 and shown:
                    self.show(p, "read")
                shown.append(f"{n:4} {row[:1000]}" if kind == "file" else row[:1000])
            last = start + len(shown) - 1
            part = "" if start == 1 and last >= len(rows) else f", lines {start} to {last} of {len(rows)}"
            return f"{title}{part}:\n" + ("\n".join(shown) or "(empty)")
        return await self.use(p, "open", f"opened {target}", work, kept=500)

    async def do_have_child(self, p, name):
        life, gift = self.board["life"], self.board["economy"]["child_gift"]
        name = str(name).strip().capitalize()
        if p["stage"] != "adult":
            return (f"A parent has to be at least {self.growth['adult']} years old and younger than {self.growth['elder']}. "
                    f"You are {p['years']}.")
        if len(self.living()) >= life["population_cap"]:
            return f"{life['population_cap']} people are alive, and the settlement has no room for another."
        if p["credits"] < gift:
            return f"A child receives {gift} credits from its parent. You have {p['credits']}."
        if not re.fullmatch(r"[A-Z][a-z]{1,11}", name) or self.find(name):
            return "A child's name is one word of letters that nobody here has had before."
        p["credits"] -= gift
        p["children"].append(name)
        child = await self.born(name, (), 0, gift, p["group"], parents=[p["name"]],
                                origin=f"You were born here, in {self.place(p['group'])['name']}.")
        child["known"] = [p["group"]]  # the rest of the world it has yet to see
        self.hear(child, f"{name} {p['name']}")
        self.stand(child, *self.beside_someone(p))
        self.state["tally"]["births"] += 1
        self.tell([child], f"{p['name']}, your parent, named you {name}.")
        self.tell([o for o in self.living() if o is not child], f"{name} was born, child of {p['name']}.")
        self.event("birth", name, f"was born to {p['name']}", child["place"], {"parents": [p["name"]]})
        twin = await self.twin(p, child)
        return (f"{name} is born" + (f", and {twin['name']} with {name}: two children" if twin else "") + f". You have {p['credits']} credits.")

    async def do_wait(self, p):
        p["waits"] = True
        return "The hour passes."

    async def do_sleep(self, p, hours=None):
        last = self.board["time"]["first_hour"] + self.board["time"]["hours_per_day"]
        try:
            until = min(last, self.state["hour"] + max(1, int(hours)))
        except (TypeError, ValueError):
            until = last
        if p["stage"] in ("infant", "child"):  # the small nap, and wake again
            until = min(until, self.state["hour"] + 1 + (p["stage"] == "child"))
        if p["seat"]:
            await self.do_leave(p)
        self.lie_down(p)
        p["asleep_until"] = until
        self.tell([p], "You slept." if until >= last else f"You slept until {until:02d}:00.")
        self.event("sleep", p["name"], "sleeps until morning" if until >= last else f"sleeps until {until:02d}:00",
                   p["place"])
        return "You sleep."

    # ---- a visitor from outside

    async def visit(self, name, place_id, text):
        """A person from outside speaks, in a place or, without one, where their avatar stands. Those awake within
        hearing may answer at once, outside the world's hours and at no cost. The record marks both sides."""
        name, text = " ".join(str(name).split())[:40] or "Visitor", str(text).strip()[:600]
        if not text or place_id and not any(pl["id"] == place_id for pl in self.state["places"]):
            raise ValueError("a visitor speaks some words in a place that exists")
        if place_id:
            heard = [p for p in self.living() if p["place"] == place_id and self.awake(p)]
        else:
            x, z = round(self.visitor["x"]), round(self.visitor["z"])
            heard = [p for p in self.living() if self.overhears(p, x, z) and self.awake(p)]
            place_id = self.land.rooms.get((x, z), "land")
        self.state["visits"] = self.state.get("visits", 0) + 1
        self.event("visit", name, text, place_id, {"heard": [p["name"] for p in heard]})
        self.tell(heard, f'{name}, a visitor from outside {self.state["name"]}, said: "{text}"')

        self.guest = name
        x, z = self.visitor["x"], self.visitor["z"]
        spoken_to = min(heard, key=lambda p: max(abs(p["x"] - x), abs(p["z"] - z)), default=None)

        async def answer(p):
            open_now = ANSWER[:1] if p is spoken_to else ANSWER  # whoever stands nearest is the one spoken to, and answers
            messages = [{"role": "system", "content": self.facts(p, acting=False)},
                        {"role": "user", "content": self.sight(p, ANSWER) + f'\n\n{name}, a visitor from outside, stands here and '
                         f'has just said to those here: "{text}" You are {p["name"]}, {old(p["years"])}, of {self.mark(p["group"])["name"]}'
                         f'{", born " + str(p["years"]) + " years ago" if p["years"] > 1 else ""}. '
                         'Speaking with a visitor takes none of your hour.'}]
            try:
                reply = await self.mind.chat(p["model"], messages, open_now, actor=p["name"])
            except Exception as e:
                self.event("error", p["name"], f"{type(e).__name__}: {e}")
                return None
            said = next((a.get("text") for fn, a in reply["calls"] if fn == "say"), None)
            self.store.turn(self.state["day"], self.state["hour"], p["name"], p["model"],
                            messages + [reply["message"]], reply["ms"], reply["tokens_in"], reply["tokens_out"])
            if not said:
                return None
            said = self.utter(p, said)
            if not said:  # someone small, who has not heard those words yet
                return None
            self.event("say", p["name"], said, place_id, {"to_visitor": True, "heard": [o["name"] for o in heard if o is not p]})
            self.tell([o for o in heard if o is not p], f'{p["name"]} said: "{said}"')
            self.tell([p], f'You said: "{said}"')
            return {"name": p["name"], "text": said}

        replies = [r for r in await asyncio.gather(*(answer(p) for p in heard)) if r]
        self.save()
        return {"heard": [p["name"] for p in heard], "replies": replies, "said": replies}

    # ---- the night, and the morning after

    async def remember(self, p):
        words = self.board["mind"]["memory_words"]
        common = {"infant": min(words, 30), "child": words // 2}.get(p["stage"], words)
        words = int(self.mod(p, "memory_words", common))
        ask = (f"Night has come and you are falling asleep. You are {old(p['years'])}.\n\n"
               f"What you remembered of your life until this morning:\n{p['memory'] or '(nothing)'}\n\n"
               f"Today:\n" + ("\n".join(p["today"]) or "(nothing happened)") +
               f"\n\nWhat of all this do you keep? Say it to yourself in short, plain sentences, at most {words} "
               "words: who people are to you, what happened and how old you were then. On waking you will be older, and will know "
               "only what you kept and what you see around you.")
        messages = [{"role": "system", "content": self.facts(p, acting=False)}, {"role": "user", "content": ask}]
        try:
            answer = await self.think(p, messages, max_tokens=int(words * 2.2))
        except Exception as e:
            self.event("error", p["name"], f"{type(e).__name__}: {e}")
            return
        messages.append(answer["message"])
        said = re.sub(r"(?im)^\W*(note|disclaimer|word count)\b.*$", "", answer["content"])  # remarks about the text are no memory
        kept = " ".join(said.split(" ")[:int(words * 1.3)])
        if kept.strip():
            kept = self.keeps(p, kept, common)
            self.chronicle.remembered(p["name"], p["memory"], kept)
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
        self.count_years(p)
        p["alive"], p["died_day"], p["died_hour"], p["cause"] = False, *self.now(), cause
        if p["seat"]:
            self.state["seats"][p["seat"]], p["seat"] = None, None
        self.state["tally"]["deaths"] += 1
        self.event("death", p["name"], f"died of {cause}, aged {p['years']} years", p["place"], {"cause": cause, "years": p["years"]})
        self.tell(self.living(), f"{p['name']} died of {cause}, aged {p['years']} years. {self.bury(p)}")
        self.closing = asyncio.ensure_future(self.machines.retire(p["name"]))

    async def night(self):
        s, b = self.state, self.board
        last = s["hour"]
        s["phase"] = "night"
        for p in self.living():
            if p["seat"]:
                s["seats"][p["seat"]], p["seat"] = None, None
            self.lie_down(p)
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
            p["hungry_days"] = 0 if p["ate_today"] else p["hungry_days"] + 1
            p["stats"]["hungry_days"] += not p["ate_today"]
            self.rest(p)
            # Whoever died as the last hour ended is news in the morning too.
            p["today"] = [line for line in p["today"] if line.startswith(f"{last:02d}:00 ") and " died of " in line]
            p["ate_today"], p["asleep_until"] = False, None
        for p in self.living():
            if self.starves(p):
                self.die(p, "hunger")
        self.grow()
        living = self.living()
        if not living:
            s["phase"], s["paused"] = "extinct", True
            self.event("day", None, f"Day {s['day']}. Nobody is left alive.")
            return
        for p in living:
            share = self.share(p)
            p["credits"] += share
            self.tell([p], f"Morning. You received {share} credits." if share else "Morning.")
        self.event("day", None, f"Day {s['day']} begins. {len(living)} alive; each received "
                                f"{b['economy']['dawn_allowance']} credits, a child {self.growth['child_share']}.")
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
        if not acted and not any(self.awake(p) and p["credits"] >= self.cost(p) for p in self.living()):
            s["hour"] = last  # everyone sleeps: go straight to the night
        self.pass_years()
        self.stir()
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
            rest = self.chronicle.delay(self.state["delay"]) - (time.monotonic() - started)
            if acted and rest > 0:  # delay = real seconds an hour takes; 0 = as fast as the machine allows
                self.wake.clear()
                try:
                    await asyncio.wait_for(self.wake.wait(), rest)
                except asyncio.TimeoutError:
                    pass
