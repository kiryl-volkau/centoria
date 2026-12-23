"""The village: what people do with their hands, and what lives and grows on the land.

Fields, hens, rabbits, fish, trees that are felled and planted, things that are built, tools that wear out, the
kitchen's store, and what each person knows how to do. Village is the part of the World that has to do with work.
The numbers are in the board's [village] section. Everything here is a fact of the world with a plain rule."""
import re

from .growth import BARRED
from .gifts import metal
from .land import DIRECTIONS, FOOD, REACH, SOLID, alike, bare, far, single, steps

SKILLS = ("farming", "husbandry", "woodwork", "building", "hunting", "fishing", "cooking", "machines")
KNOWS = ("", "a little", "fairly well", "well", "very well", "better than almost anyone")
COOKED = {"omelette", "stew", "roast", "baked fish"}
RAW = {"egg", "grain", "roots", "meat", "fish"}  # half a meal each
FOOD |= COOKED
BLOCKS = {"fence", "coop", "table", "chest", "fire"}  # built things nobody walks through
CROPS = {"grain": 3, "roots": 3}                      # what a ripe plot gives before skill
RIPE, TREE_NIGHTS, REGROW = 2, 3, 2

# what: (materials, skill, pieces of work, how many come of it, what kind of making)
RECIPES = {
    "bread": ({"grain": 1}, "cooking", 0.5, 2, "cook"),
    "omelette": ({"egg": 1}, "cooking", 0.5, 1, "cook"),
    "stew": ({"roots": 1}, "cooking", 0.5, 1, "cook"),
    "roast": ({"meat": 1}, "cooking", 0.5, 2, "cook"),
    "baked fish": ({"fish": 1}, "cooking", 0.5, 1, "cook"),
    "axe": ({"wood": 1, "stone": 1}, "woodwork", 1, 1, "gear"),
    "hoe": ({"wood": 1, "stone": 1}, "woodwork", 1, 1, "gear"),
    "sickle": ({"wood": 1, "stone": 1}, "woodwork", 1, 1, "gear"),
    "snare": ({"wood": 1, "grass": 1}, "woodwork", 0.5, 1, "gear"),
    "fishing line": ({"wood": 1, "grass": 1}, "woodwork", 0.5, 1, "gear"),
    "bucket": ({"wood": 1, "hide": 1}, "woodwork", 1, 1, "gear"),
    "fire": ({"wood": 1}, "building", 0.5, 1, "build"),
    "fence": ({"wood": 1}, "building", 0.5, 1, "build"),
    "path": ({"stone": 1}, "building", 0.5, 1, "build"),
    "table": ({"wood": 2}, "woodwork", 1, 1, "build"),
    "chest": ({"wood": 2}, "woodwork", 1, 1, "build"),
    "bridge": ({"wood": 3}, "building", 2, 1, "build"),
    "coop": ({"wood": 3, "grass": 1}, "building", 2, 1, "build"),
    "shelter": ({"wood": 4, "grass": 2}, "building", 2, 1, "build"),
}
GEAR = {k for k, r in RECIPES.items() if r[4] == "gear"}
SIZE = {"coop": (2, 2), "shelter": (3, 3)}
SAME = {"hen": "chicken", "fowl": "chicken", "cockerel": "chicken", "flock": "chicken", "hare": "rabbit", "log": "wood",
        "timber": "wood", "lumber": "wood", "wheat": "grain", "corn": "grain", "flour": "grain", "hut": "shelter",
        "house": "shelter", "trap": "snare", "rod": "fishing line", "campfire": "fire", "box": "chest", "loaf": "bread",
        "field": "plot", "crop": "plot", "garden": "plot", "vegetable": "roots", "soup": "stew", "nest": "egg"}

WORK = [
    ("work", "Do a piece of work with your hands on something within reach: a tree, a plot, the ground, the grass, an "
             "animal, the water, a snare, rubble, something built. Looking closely at a thing tells what work it allows.",
     {"target": "what you work on", "how": "(optional) dig, sow grain, sow roots, water, harvest, fell, plant, gather, "
                                           "feed, kill, hunt, fish, set, check, take down, dig a channel east, fill a bucket, pour water"}),
    ("make", "Cook, make or build something out of what you carry and what lies within reach.",
     {"what": ", ".join(RECIPES)}),
    ("teach", "Show someone next to you something you know how to do. They learn a part of it.",
     {"to": "who learns", "skill": ", ".join(SKILLS)}),
    ("sell", "Sell something you carry to the kitchen store, for credits.", {"thing": "what you sell"}),
]
BARRED["infant"] |= {"work", "make", "teach", "sell"}


def needs(recipe):
    return " and ".join(f"{n} {k}" for k, n in recipe[0].items())


def an(word):
    return word if word in ("wood", "stone", "grain", "roots", "meat", "fish", "grass", "bread", "stew", "berries",
                            "baked fish") else ("an " if word[0] in "aeiou" else "a ") + word


def meant(wanted, kinds):
    """Which of some kinds a word means, the exact one first."""
    words = " ".join(SAME.get(single(w), w) for w in bare(wanted).split())
    return next((k for k in kinds if single(words) == single(k)), None) or next((k for k in kinds if alike(words, k)), None)


class Village:
    # ---- what a world begins with

    @property
    def village(self):
        return {"work_per_hour": 3, "tool_uses": 12, "chickens": 0, "warrens": [], "rabbits": 3, "fish": 0, "till": 20,
                "chest_holds": 12, "hungry_flock": 4, "store": {}, "plots": [], **self.board.get("village", {})}

    def settle(self):
        s, v, land = self.state, self.village, self.land
        if not hasattr(self, "wild"):
            self.wild = [row[:] for row in land.natural], [row[:] for row in land.elev]
        fresh = "plots" not in s
        for key, value in (("animals", []), ("plots", []), ("structures", []), ("cut", {}), ("felled", {}), ("planted", []),
                           ("fish", v["fish"]), ("made_here", 0),
                           ("store", {"till": v["till"], "stock": {k: g.get("stock", 0) for k, g in v["store"].items()}})):
            s.setdefault(key, value)
        if fresh:
            for x, z, crop, stage in v["plots"]:
                self.new_plot(x, z, v.get("plots_by", "the First"), crop or None, stage)
            if v.get("coop"):
                x, z = v["coop"]
                self.new_structure("coop", x, z, v.get("coop_by", "the First"), 0)
                for _ in range(v["chickens"]):
                    self.new_animal("chicken", x, z)
            for x, z in v["warrens"]:
                for _ in range(v["rabbits"]):
                    self.new_animal("rabbit", x, z)
        for id, name, spot in (("coop", "the coop", v.get("coop")), ("field", "the field", (v["plots"] or [None])[0])):
            if spot and not self.mark(id):
                land.landmarks.append({"id": id, "name": name, "x": spot[0], "z": spot[1], "radius": 4, "reach": 1,
                                       "room": None, "known": True})
        self.lay()
        super().settle()
        for p in s["people"].values():
            self.enskill(p)
        if fresh and v.get("coop"):
            for _ in range(3):
                self.lay_egg()

    def embody(self, p):
        super().embody(p)
        self.enskill(p)
        if not p["parents"]:  # a founder; a newborn knows nothing yet
            home = next((h for h in self.board["places"] if h["id"] == p["group"]), {})
            first = next((i for i in self.board["inhabitants"] if i["name"] == p["name"]), {})
            p["skills"].update({k: float(n) for k, n in {**home.get("skills", {}), **first.get("skills", {})}.items()})

    def enskill(self, p):
        p.setdefault("skills", {})
        for skill in SKILLS:
            p["skills"].setdefault(skill, 0.0)
        for key, value in (("tools", []), ("worked", 0), ("half", None), ("stiff", False)):
            if p.get(key) is None:
                p[key] = value

    def number(self, kind):
        self.state["made_here"] += 1
        return f"{kind.replace(' ', '-')}-{self.state['made_here']}"

    def new_plot(self, x, z, by, crop=None, stage="dug"):
        plot = {"id": self.number("plot"), "kind": "plot", "name": "plot", "x": x, "z": z, "w": 2, "d": 2, "crop": crop,
                "stage": stage, "grown": {"green": 1, "ripe": RIPE}.get(stage, 0), "wet": False, "by": by, "day": self.state["day"]}
        self.state["plots"].append(plot)
        return plot

    def new_structure(self, kind, x, z, by, day, w=1, d=1, **more):
        w, d = SIZE.get(kind, (w, d))
        made = {"id": self.number(kind), "kind": kind, "name": kind, "x": x, "z": z, "w": w, "d": d, "by": by, "day": day,
                "text": f"Built by {by}" + (f" on day {day}." if day > 0 else " before the first day."), **more}
        if kind == "chest":
            made["holds"] = []
        self.state["structures"].append(made)
        return made

    def new_animal(self, kind, x, z, state="walking"):
        animal = {"id": self.number(kind), "kind": kind, "name": kind, "x": x, "z": z, "home": [x, z], "state": state,
                  "fed": self.state["day"], "born": self.state["day"]}
        self.state["animals"].append(animal)
        self.wander(animal)
        return animal

    def lay(self):
        """Puts on the land what people have changed: fields, trees, bridges, what is built."""
        s, land = self.state, self.land
        natural, land.elev = [row[:] for row in self.wild[0]], [row[:] for row in self.wild[1]]
        for tree in s["planted"]:
            if tree["id"] not in land.at:
                land.things.append(dict(tree))
                land.at[tree["id"]] = land.things[-1]
            land.at[tree["id"]].update(tree)
        for id, left in s["felled"].items():
            if id in land.at and left == "gone":
                land.things.remove(land.at.pop(id))
            elif id in land.at:
                land.at[id].update(kind="stump", name="stump")
        land.solid = {(t["x"], t["z"]) for t in land.things if t["kind"] in SOLID}
        for plot in s["plots"]:
            for x, z in self.tiles_of(plot):
                natural[z][x] = "f"
        for b in s["structures"]:
            for x, z in self.tiles_of(b):
                if b["kind"] in ("path", "bridge"):
                    natural[z][x], land.elev[z][x] = "p", max(1, land.elev[z][x])
                elif b["kind"] in BLOCKS:
                    land.solid.add((x, z))
        self.reshape(natural, land.elev)
        land.natural = natural
        if "feet" in s:
            land.show(s["feet"], s["rubble"])

    def reshape(self, natural, elev):
        """What physics.py changes on the ground."""

    def changed(self):
        self.lay()
        self.state["land_version"] += 1

    @staticmethod
    def tiles_of(t):
        return [(t["x"] + i, t["z"] + j) for i in range(t.get("w", 1)) for j in range(t.get("d", 1))]

    # ---- strength and skill

    def level(self, p, skill):
        return int(p.get("skills", {}).get(skill, 0) + 1e-6)

    def practice(self, p, skill, much=0.25):
        before = self.level(p, skill)
        much *= 2 if p["stage"] == "child" else 1
        p["skills"][skill] = round(min(5.0, p["skills"][skill] + much / (1 + before / 2)), 3)
        if self.level(p, skill) > before:
            self.tell([p], f"You now know {skill} {KNOWS[self.level(p, skill)]}.")

    def left(self, p):
        n = self.village["work_per_hour"]
        n = {"infant": 0, "child": 1, "elder": n - 1}.get(p["stage"], n - bool(p["stiff"]))
        return round(n - p["worked"], 2)

    def gear(self, p, kind):
        return next((t for t in p["tools"] if t["kind"] == kind), None)

    def spend(self, p, skill, pieces, tool=None):
        """Takes the strength for a piece of work. Returns why not, or None. A tool halves it and wears."""
        held = tool and self.gear(p, tool)
        cost = round(pieces * (1 - 0.1 * self.level(p, skill)) * (0.5 if held else 1), 2)
        if self.left(p) + 0.01 < cost:
            whole = p["worked"] == 0
            return ("That is more than you have the strength for in an hour" + (f" without {an(tool)}" if tool and not held else "") + "."
                    if whole else "You are too tired for that this hour.")
        p["worked"] = round(p["worked"] + cost, 2)
        if held:
            self.wear(p, held)
        return None

    def wear(self, p, tool):
        tool["left"] -= 1
        if tool["left"] <= 0:
            p["tools"].remove(tool)
            self.tell([p], f"Your {tool['kind']} broke.")

    def did(self, p, skill, verb, text, much=0.25, **data):
        """The end of a piece of work: it is remembered, logged, and makes the hands a little better at it."""
        if not p["seat"]:
            p["doing"] = "working"
        self.tell([p], "You " + text + ".")
        self.event("work", p["name"], text, p["place"], {"verb": verb, "skill": skill, "x": p["x"], "z": p["z"], **data})
        if skill:
            self.practice(p, skill, much)
        return "You " + text + "."

    def goods(self, p, kind, count, made):
        """New things into the hands, and onto the ground when the hands are full."""
        down = 0
        for _ in range(count):
            self.state["things_made"] += 1
            item = {"id": self.state["things_made"], "kind": kind, "made": f"{made} by {p['name']} on day {self.state['day']}",
                    "hands": [p["name"]]}
            if kind in GEAR:
                item["left"] = self.mod(p, "tool_life", self.village["tool_uses"] + 2 * self.level(p, "woodwork"))
            if kind in GEAR or len(p["held"]) < self.hands(p) and self.lifts(p, kind):
                self.hold(p, item)
            else:
                self.state["items"].append({**item, "x": p["x"], "z": p["z"]})
                down += 1
        return f"{down} of it lies at your feet" if down and down < count else "it lies at your feet" if down else "you carry it"

    def walk_on(self, p):
        p["worked"] = 0
        super().walk_on(p)

    def count(self, day, hour, kind, actor, text, data, only=None):
        super().count(day, hour, kind, actor, text, data, only)
        p = self.state["people"].get(actor)
        if p and p.get("skills") and only is None and kind == "run" and data.get("action", "run") in ("run", "type", "write"):
            self.practice(p, "machines", 0.05)

    # ---- hands, belt and chest

    def hold(self, p, item):
        if item["kind"] in GEAR:
            p["tools"].append(item)
        else:
            super().hold(p, item)

    def let_go(self, p, thing):
        kind = meant(thing, [i["kind"] for i in p["held"]] + [t["kind"] for t in p["tools"]])
        if kind in GEAR:
            tool = self.gear(p, kind)
            p["tools"].remove(tool)
            return tool
        return super().let_go(p, kind or thing)

    def bury(self, p):
        self.state["items"] += [{**t, "x": p["x"], "z": p["z"]} for t in p["tools"]]
        p["tools"] = []
        return super().bury(p)

    def near_thing(self, p, t, n=REACH):
        return self.room(p) == self.room(t) and min(steps(self.spot(p), tile) for tile in self.tiles_of(t)) <= n

    def chests(self, p):
        return [b for b in self.state["structures"] if b["kind"] == "chest" and self.near_thing(p, b)]

    def reachable(self, p):
        found = [(k, t) for k, t in super().reachable(p) if t is not self.land.kitchen]
        return found + [(i["kind"], i) for c in self.chests(p) for i in c["holds"]]

    def stock(self, kind):
        return self.state["store"]["stock"].get(kind, 0)

    def price(self, kind):
        return self.village["store"].get(kind, {}).get("costs", self.board["economy"]["meal_price"])

    def larder(self):
        """What a meal in the kitchen is made of today: the first ready food in the store."""
        return next((k for k in ("bread", *sorted(COOKED)) if self.stock(k) > 0), None)

    def buys(self, p):
        return super().buys(p) and bool(self.larder())

    def wares(self, p):
        """What someone could buy from the store where they stand."""
        if not self.in_kitchen(p) or p["stage"] == "infant":
            return []
        return [k for k, n in self.state["store"]["stock"].items() if n > 0 and self.price(k) <= p["credits"]]

    def able(self, p):
        now, busy = super().able(p), p["stage"] == "infant" or bool(p["seat"])
        strong = not busy and self.left(p) > 0.2
        near = [o for o in self.living() if o is not p and self.awake(o) and o["stage"] != "infant" and self.within(p, o, 3)]
        eats = any(k in FOOD | RAW for k in p["carrying"]) or self.buys(p)
        carries = bool(p["carrying"] or p["tools"])
        return {**now, "take": now["take"] or len(p["held"]) < self.hands(p) and bool(self.wares(p))
                or not busy and any(b["kind"] == "snare" and self.near_thing(p, b) for b in self.state["structures"]),
                "drop": carries, "eat": not p["ate_today"] and eats,
                "give": carries and (bool(self.chests(p)) or any(o is not p and self.within(p, o, 3) for o in self.living())),
                "work": strong and not self.room(p), "make": strong and bool(self.makeable(p)),
                "teach": strong and any(self.level(p, k) > self.level(o, k) for o in near for k in SKILLS),
                "sell": not busy and self.in_kitchen(p) and any(k in self.village["store"] for k in p["carrying"])}

    async def do_take(self, p, thing):
        if self.at_rubble(p) and re.search("rubble|load|boulder", bare(thing)) or (
                self.at_rubble(p) and re.search("rock|stone", bare(thing))
                and not any(k == "stone" for k, _ in self.reachable(p))):
            return self.quarry(p)
        snare = next((b for b in self.state["structures"] if b["kind"] == "snare" and self.near_thing(p, b)), None)
        if snare and alike(thing, "snare") or snare and snare["state"] == "caught" and meant(thing, ["rabbit", "meat"]):
            return self.check(p, snare)
        kind = meant(thing, [k for k, _ in self.reachable(p)])
        if not kind and self.in_kitchen(p):
            wanted = meant(thing, list(self.state["store"]["stock"])) or (alike(thing, "bread") and self.larder())
            if wanted:
                return self.buy(p, wanted)
        for chest in self.chests(p):  # out of the chest first
            item = next((i for i in chest["holds"] if i["kind"] == kind), None)
            if item and len(p["held"]) < self.hands(p) and not any(
                    i["kind"] == kind and self.within(p, i, REACH) for i in self.state["items"]):
                chest["holds"].remove(item)
                self.state["items"].insert(0, {**item, "x": p["x"], "z": p["z"]})
        laid = kind == "egg" and any(i["kind"] == "egg" and i["hands"] == [] and self.within(p, i, REACH) for i in self.state["items"])
        result = await super().do_take(p, kind or thing)
        if laid and result.startswith("You took"):
            self.practice(p, "husbandry", 0.1)
        return result

    def buy(self, p, kind):
        cost, store = self.price(kind), self.state["store"]
        if p["stage"] == "infant":
            return "The counter is too high for you."
        if self.stock(kind) <= 0:
            return f"There is no {kind} in the kitchen's store."
        if p["credits"] < cost:
            return f"{kind.capitalize()} costs {cost} credits. You have {p['credits']}."
        if kind not in GEAR and len(p["held"]) >= self.hands(p):
            return f"Your hands are full: {', '.join(p['carrying'])}."
        if kind not in GEAR and not self.lifts(p, kind):
            return f"The {kind} is too heavy for you" + (" with what you carry." if p["held"] else ".")
        p["credits"] -= cost
        store["till"] += cost
        store["stock"][kind] -= 1
        self.goods(p, kind, 1, "bought in the kitchen")
        words = f"{kind} for {cost} credits"
        self.tell([p], f"You bought {words}.")
        self.event("take", p["name"], f"bought {words}", p["place"], {"kind": kind, "cost": cost, "x": p["x"], "z": p["z"]})
        return f"You bought {words}. You have {p['credits']} credits. The store has {self.stock(kind)} left."

    async def do_sell(self, p, thing):
        store, goods = self.state["store"], self.village["store"]
        if not self.in_kitchen(p):
            return "The store is in the kitchen."
        kind = meant(thing, [k for k in p["carrying"] if k in goods])
        if not kind:
            return f"You carry no {bare(thing)} that the store buys. It buys: " + ", ".join(goods) + "."
        pays = goods[kind].get("pays", 1)
        if store["till"] < pays:
            return f"The store pays {pays} for {kind}, and there are {store['till']} credits in its till."
        self.let_go(p, kind)
        store["till"] -= pays
        store["stock"][kind] = self.stock(kind) + 1
        p["credits"] += pays
        p["stats"]["credits_earned"] = p["stats"].get("credits_earned", 0) + pays
        words = f"sold {kind} to the kitchen store for {pays} credit{'s' * (pays != 1)}"
        self.tell([p], f"You {words}.")
        self.event("sell", p["name"], words, p["place"], {"kind": kind, "pays": pays, "x": p["x"], "z": p["z"]})
        return f"You {words}. You have {p['credits']} credits. The store has {self.stock(kind)} now."

    async def do_give(self, p, to, thing):
        if self.in_kitchen(p) and re.search("kitchen|store", bare(to)):
            return await self.do_sell(p, thing)
        chests = self.chests(p) if meant(to, ["chest"]) else []
        kind = meant(thing, p["carrying"] + [t["kind"] for t in p["tools"]])
        if chests and kind:
            chest = next((c for c in chests if len(c["holds"]) < self.village["chest_holds"]), None)
            if not chest:
                return "The chest is full."
            chest["holds"].append(self.let_go(p, kind))
            self.tell([p], f"You put {kind} into the chest.")
            self.event("drop", p["name"], f"put {kind} into a chest", p["place"], {"kind": kind, "x": p["x"], "z": p["z"]})
            return f"You put {kind} into the chest. It holds: {', '.join(i['kind'] for i in chest['holds'])}."
        other = self.find(to)
        if kind in GEAR and other and other["alive"] and other is not p and self.within(p, other, 3) and other["stage"] != "infant":
            tool = self.let_go(p, kind)
            self.hold(other, {**tool, "hands": tool["hands"] + [other["name"]]})
            self.tell([p], f"You gave {other['name']} {an(kind)}.")
            self.tell([other], f"{p['name']} gave you {an(kind)}.")
            self.event("give", p["name"], f"gave {other['name']} {an(kind)}", p["place"], {"to": other["name"], "kind": kind})
            return f"You gave {other['name']} {an(kind)}."
        return await super().do_give(p, to, kind or thing)

    async def do_eat(self, p, thing=""):
        if p["ate_today"]:
            return "You have already eaten today."
        mine, price = [k for k in p["carrying"] if k in FOOD] + [k for k in p["carrying"] if k in RAW], self.board["economy"]["meal_price"]
        kind = meant(thing, mine) if thing else None
        meal = self.larder()
        if not kind and mine and not (thing and re.search("meal", bare(thing)) and self.buys(p)):
            kind = mine[0]
        if not kind:
            if not self.in_kitchen(p) or p["stage"] == "infant":
                return await super().do_eat(p, thing)
            if not meal:
                return "The kitchen's store has nothing ready to eat."
            if p["credits"] < price:
                return f"A meal costs {price} credits. You have {p['credits']}."
            p["credits"] -= price
            self.state["store"]["till"] += price
            self.state["store"]["stock"][meal] -= 1
        else:
            self.let_go(p, kind)
        half = kind in RAW and p["half"] != self.state["day"] and not self.stomach(p, kind)
        what = f"a meal ({price} credits)" if not kind else f"raw {kind}" if kind in RAW else kind
        if not p["seat"]:
            p["doing"] = "eating"
        if half:
            p["half"] = self.state["day"]
        else:
            p["ate_today"], p["hungry_days"] = True, 0
            self.state["tally"]["meals"] += 1
        self.tell([p], f"You ate {what}." + (" It was half a meal." if half else ""))
        self.event("eat", p["name"], f"ate {what}", p["place"], {"x": p["x"], "z": p["z"], "half": half})
        return f"You ate {what}." + (" Raw, it is half a meal; you are still hungry." if half else f" You have {p['credits']} credits.")

    # ---- making and building

    def at_hand(self, p):
        """What someone could use up in making: what they hold, what lies within reach, what a chest beside them holds."""
        return ([(i, p["held"]) for i in p["held"]]
                + [(i, self.state["items"]) for i in self.state["items"] if self.within(p, i, REACH)]
                + [(i, c["holds"]) for c in self.chests(p) for i in c["holds"]])

    def hearth(self, p):
        return self.in_kitchen(p) or any(b["kind"] == "fire" and self.near_thing(p, b) for b in self.state["structures"])

    def makeable(self, p):
        kinds, inside = [i["kind"] for i, _ in self.at_hand(p)], bool(self.room(p))
        return [what for what, r in ((k, self.recipe(p, k)) for k in RECIPES) if all(kinds.count(k) >= n for k, n in r[0].items())
                and (r[4] != "cook" or self.hearth(p)) and (r[4] != "build" or not inside)]

    async def do_make(self, p, what):
        kind = meant(what, list(RECIPES)) or next((k for k, r in RECIPES.items() if r[4] == "cook" and any(alike(what, m) for m in r[0])), None)
        if not kind:
            return f"Nobody here knows how to make {bare(what)}. What people make: {', '.join(RECIPES)}."
        recipe = self.recipe(p, kind)
        materials, skill, pieces, count, sort = recipe
        have = [i["kind"] for i, _ in self.at_hand(p)]
        if any(have.count(k) < n for k, n in materials.items()):
            return (f"{an(kind).capitalize()} takes {needs(recipe)}, in the hands or within reach. "
                    f"At hand there is: {', '.join(have) or 'nothing'}.")
        if sort == "cook" and not self.hearth(p):
            return "Food is cooked at a fire or at the hearth in the kitchen. There is neither beside you."
        site = None
        if sort == "build":
            if self.room(p):
                return "There is no room to build that in here."
            site = self.site(p, kind)
            if not site:
                return "There is no water beside you to lay a bridge over." if kind == "bridge" else f"There is no free ground beside you for {an(kind)}."
        tired = self.spend(p, skill, pieces, "axe" if sort == "build" and "wood" in materials and pieces >= 2 else None)
        if tired:
            return tired
        for k, n in materials.items():
            for _ in range(n):
                item, where = next((i, w) for i, w in self.at_hand(p) if i["kind"] == k)
                where.remove(item)
        p["carrying"] = [i["kind"] for i in p["held"]]
        used = needs(recipe)
        if sort == "build":
            x, z, w, d = site
            made = self.new_structure(kind, x, z, p["name"], self.state["day"], w, d)
            self.changed()
            text = f"built {an(kind)} out of {used}, {far(self.spot(p), (x, z))}"
            data = {"id": made["id"]}
        else:
            count += self.level(p, "cooking") // 2 if kind in ("bread", "roast") else 0
            where = self.goods(p, kind, count, "cooked" if sort == "cook" else "made")
            text = f"made {f'{count} {kind}' if count > 1 else an(kind)} out of {used}; " + ("it hangs on your belt" if sort == "gear" else where)
            data = {}
        if not p["seat"]:
            p["doing"] = "working"
        self.tell([p], "You " + text + ".")
        self.event("make", p["name"], text, p["place"], {"kind": kind, "x": p["x"], "z": p["z"], **data})
        self.practice(p, skill, 0.25 * max(1, pieces))
        return "You " + text + "."

    def site(self, p, kind):
        """Free ground beside someone for a thing to stand on: x, z, w, d. A bridge lies over water."""
        land, (px, pz) = self.land, self.spot(p)
        inside = lambda x, z: 0 <= x < land.w and 0 <= z < land.d
        if kind == "bridge":
            shore = sorted(((px + i, pz + j) for i in (-1, 0, 1) for j in (-1, 0, 1)), key=lambda t: steps(t, (px, pz)))
            for sx, sz in (t for t in shore if land.free(*t)):
                for dx, dz in ((0, -1), (1, 0), (0, 1), (-1, 0)):
                    run = [(sx + dx * n, sz + dz * n) for n in (1, 2, 3)]
                    wet = [t for t in run if inside(*t) and land.ground[t[1]][t[0]] == "w"]
                    if wet and wet[0] == run[0]:
                        x, z = min(t[0] for t in wet), min(t[1] for t in wet)
                        return x, z, max(t[0] for t in wet) - x + 1, max(t[1] for t in wet) - z + 1
            return None
        if kind == "path":
            return (px, pz, 1, 1) if land.ground[pz][px] in "gdsf" and not self.lies_on(px, pz) else None
        w, d = SIZE.get(kind, (1, 1))
        doors = [b["door"] for b in land.buildings]
        people = {self.spot(o) for o in self.living()}

        def fits(x, z):
            tiles = [(x + i, z + j) for i in range(w) for j in range(d)]
            return all(inside(*t) and land.free(*t) and t not in land.rooms and land.ground[t[1]][t[0]] in "gds"
                       and (kind == "shelter" or t not in people) and (
                           not self.lies_on(*t) or kind == "fire" and self.lies_on(*t)["kind"] == "shelter")
                       and all(steps(t, door) > 2 for door in doors) for t in tiles)
        spots = [(px + i, pz + j) for i in range(-4, 5) for j in range(-4, 5)]
        spot = next((t for t in sorted(spots, key=lambda t: steps(t, (px, pz))) if fits(*t)
                     and min(steps((px, pz), (t[0] + i, t[1] + j)) for i in range(w) for j in range(d)) <= 2), None)
        return spot and (*spot, w, d)

    def lies_on(self, x, z):
        """The plot, built thing, young tree or stump on a tile."""
        return next((t for t in self.state["plots"] + self.state["structures"] if (x, z) in self.tiles_of(t)), None) or next(
            (t for t in self.land.things if t["kind"] in ("sapling", "stump") and (t["x"], t["z"]) == (x, z)), None)

    # ---- teaching

    async def do_teach(self, p, to, skill):
        other, known = self.find(bare(to)), meant(skill, SKILLS) or next(
            (k for k in SKILLS if len(bare(skill)) > 2 and k[:4] == bare(skill)[:4]), None)
        if not known:
            return "What people can teach: " + ", ".join(k for k in SKILLS if self.level(p, k)) + "."
        if not other or not other["alive"] or other is p or not self.within(p, other, 3):
            return f"{bare(to).capitalize()} is not beside you."
        if not self.awake(other):
            return f"{other['name']} is asleep."
        if other["stage"] == "infant":
            return f"{other['name']} is too small to follow what you show."
        mine, theirs = p["skills"][known], other["skills"][known]
        if self.level(p, known) < 1:
            return f"You do not know {known} well enough to show it to anyone."
        if theirs >= mine:
            return f"{other['name']} knows {known} as well as you do."
        tired = self.spend(p, known, 1)
        if tired:
            return tired
        before = self.level(other, known)
        other["skills"][known] = round(min(mine, theirs + self.mod(other, "learn", self.mod(p, "teach", {"child": 1.0, "youth": 0.75}.get(other["stage"], 0.5)))), 3)
        now = self.level(other, known)
        state = f" {other['name']} now knows it {KNOWS[now]}." if now > before else f" {other['name']} has begun to understand it."
        self.tell([p], f"You showed {other['name']} {known}.{state}")
        self.tell([other], f"{p['name']} showed you {known}." + (f" You now know it {KNOWS[now]}." if now > before else " You begin to understand it."))
        self.event("teach", p["name"], f"taught {other['name']} {known}", p["place"],
                   {"to": other["name"], "skill": known, "level": now, "x": p["x"], "z": p["z"]})
        return f"You showed {other['name']} {known}.{state}"

    # ---- work on the land

    def workable(self, p):
        """What lies within reach of someone's hands, nearest first."""
        found = [t for t in self.land.things if t["kind"] in ("tree", "fruit_tree", "stump", "sapling")]
        found += self.state["plots"] + self.state["structures"]
        near = [t for t in found if self.near_thing(p, t)]
        near += [a for a in self.state["animals"] if self.within(p, a, 6 if a["kind"] == "rabbit" else 3)]
        return sorted(near, key=lambda t: min(steps(self.spot(p), tile) for tile in self.tiles_of(t)))

    async def do_work(self, p, target, how=""):
        if self.room(p):
            return "There is nothing in here to work on."
        wanted, how = bare(str(target).replace("_", " ")), bare(str(how).replace("_", " "))
        said = f"{how} {wanted}"
        says = lambda words: re.search(rf"\b({words})", said)
        near = self.workable(p)
        of = lambda *kinds: next((t for t in near if t["kind"] in kinds), None)
        t = next((t for t in near if wanted in (t["id"], t["name"], t.get("crop"))), None)
        kind = meant(wanted, ["plot", "chicken", "rabbit", "snare", "tree", "stump", "sapling", *BLOCKS, "bridge", "path", "shelter"])
        t = t or kind and (of(kind) or kind == "tree" and of("fruit_tree")) or None
        plots = [x for x in near if x["kind"] == "plot"]
        fits = lambda *stages: next((x for x in plots if x["stage"] in stages), None)

        if says("take down|dismantle|remove|tear") and t and t in self.state["structures"]:
            return self.take_down(p, t)
        if says("teach"):
            return "Showing someone how to do something is teaching them."
        if says("fish") and not says("fishing line"):
            return self.fish(p)
        if says("sow|seed|plant") and not says("sapling|tree|apple|berr|cone") and (plots or says("grain|root")):
            plot = t if t in plots and t["stage"] == "dug" else fits("dug")
            return self.sow(p, plot, said) if plot else "There is no dug, empty plot within your reach." + self.nearest(p, "dug plot")
        if says("plant|sow"):
            return self.plant(p, said)
        if says("harvest|reap|dig up|pull") and plots:
            plot = t if t in plots and t["stage"] == "ripe" else fits("ripe")
            return self.harvest(p, plot) if plot else "Nothing on the plots within your reach is ripe. " + self.about(p, plots[0]) + self.nearest(p, "ripe plot")
        if says("water") and plots:
            return self.water(p, t if t in plots else plots[0])
        if says("feed") and of("chicken"):
            return self.feed_flock(p)
        if t and t["kind"] == "chicken" or says("chicken|hen") and of("chicken"):
            if says("kill|slaughter|butcher|catch|wring"):
                return self.kill(p, t if t and t["kind"] == "chicken" else of("chicken"))
            return self.feed_flock(p) if says("feed") else self.about(p, of("chicken")) + (
                self.nearest(p, "egg") if says("gather|collect|pick|egg|check|harvest") else "")
        if says("rabbit|hunt|chase") and not says("snare|trap"):
            return self.hunt(p, of("rabbit")) if of("rabbit") else "There is no rabbit within six paces of you." + self.nearest(p, "rabbit")
        if says("snare|trap"):
            return self.check(p, of("snare")) if of("snare") and not says("set|lay") else self.set_snare(p)
        if says("rubble|quarry|rock|stone"):
            return self.quarry(p) if self.at_rubble(p) else "There is no rubble within your reach."
        if says("fell|chop|cut") and not says("grass|hay") or t and t["kind"] in ("tree", "stump"):
            tree = t if t and t["kind"] in ("tree", "fruit_tree", "stump", "sapling") else of("tree", "fruit_tree")
            return self.fell(p, tree) if tree else "There is no tree within your reach." + self.nearest(p, "tree")
        if says("grass|hay|weed"):
            return self.cut_grass(p)
        if t and t["kind"] == "plot":
            if says("dig|till|hoe") and t["stage"] != "dug":
                return "It is already sown. " + self.about(p, t)
            return self.harvest(p, t) if t["stage"] == "ripe" else self.about(p, t)
        if says("dig|till|hoe|plough|plow") or wanted in ("ground", "soil", "earth", "land"):
            return self.dig(p)
        if t and t["kind"] in ("fruit_tree", "chest"):
            return self.about(p, t)
        loose = meant(wanted, [k for k, _ in self.reachable(p)])
        if loose:
            return f"There is {loose} within your reach. It takes no work; it can be taken."
        return (self.about(p, t) if t else f"There is no {wanted} within your reach to work on. Within reach: "
                + (", ".join(dict.fromkeys(x["name"] for x in near)) or "the ground and what grows on it") + "." + self.nearest(p, wanted))

    def nearest(self, p, wanted):
        """Where the nearest thing of a kind is that someone can see, in words, or nothing."""
        words = [single(w) for w in wanted.split() if w not in ("of", "the", "a", "an", "on", "ground")]
        for n, label, t in self.seen(p):
            if n and words and all(w in map(single, re.findall(r"\w+", label)) for w in words):
                spot = min(self.tiles_of(t), key=lambda tile: steps(self.spot(p), tile))
                return f" The nearest {wanted} in sight is {far(self.spot(p), spot)}."
        return ""

    def dig(self, p):
        site = self.site_for_plot(p)
        if not site:
            return "There is no open grass beside you, two paces by two, to dig."
        tired = self.spend(p, "farming", 1.5, "hoe")
        if tired:
            return tired
        self.new_plot(*site, p["name"])
        self.changed()
        return self.did(p, "farming", "dig", f"dug a plot, {far(self.spot(p), site)}")

    def site_for_plot(self, p):
        px, pz = self.spot(p)
        doors = [b["door"] for b in self.land.buildings]
        ok = lambda x, z: (self.land.free(x, z) and self.land.ground[z][x] == "g" and (x, z) not in self.land.rooms
                           and not self.lies_on(x, z) and all(steps((x, z), door) > 2 for door in doors))
        spots = sorted(((px + i, pz + j) for i in range(-3, 3) for j in range(-3, 3)), key=lambda t: steps(t, (px, pz)))
        return next((t for t in spots if all(ok(t[0] + i, t[1] + j) for i in (0, 1) for j in (0, 1))), None)

    def use_up(self, p, kinds):
        """One thing of these kinds out of what is at hand; what it was, or None."""
        for kind in kinds:
            for item, where in self.at_hand(p):
                if item["kind"] == kind:
                    where.remove(item)
                    p["carrying"] = [i["kind"] for i in p["held"]]
                    return kind
        return None

    def sow(self, p, plot, said):
        crops = [c for c in CROPS if alike(said, c)] or list(CROPS)
        if not any(i["kind"] in crops for i, _ in self.at_hand(p)):
            return f"To sow takes one {' or one '.join(crops)} at hand, as seed. You have none."
        tired = self.spend(p, "farming", 0.5)
        if tired:
            return tired
        crop = self.use_up(p, crops)
        plot.update(crop=crop, stage="sown", grown=0, wet=False, sown_by=p["name"], sown=self.state["day"])
        self.state["land_version"] += 1
        return self.did(p, "farming", "sow", f"sowed {crop} on a plot", id=plot["id"])

    def water(self, p, plot):
        near_well = any(t["kind"] == "well" and steps(self.spot(p), (t["x"], t["z"])) <= 14 for t in self.land.things)
        if not (near_well or self.gear(p, "bucket") or self.water_near(p, 6)):
            return "The well is too far from here to carry water in the hands. A bucket carries it any distance."
        tired = self.spend(p, "farming", 0.5, "bucket")
        if tired:
            return tired
        wet = [x for x in self.state["plots"] if x["crop"] and steps((plot["x"], plot["z"]), (x["x"], x["z"])) <= 3] or [plot]
        for x in wet:
            x["wet"] = True
        return self.did(p, "farming", "water", f"watered {len(wet)} plot{'s' * (len(wet) != 1)}", id=plot["id"])

    def harvest(self, p, plot):
        tired = self.spend(p, "farming", 0.6, "sickle")
        if tired:
            return tired
        crop, n = plot["crop"], CROPS[plot["crop"]] + self.level(p, "farming") // 2 + self.extra(p, "farming")
        where = self.goods(p, crop, n, "harvested")
        plot.update(crop=None, stage="dug", grown=0, wet=False)
        self.state["land_version"] += 1
        return self.did(p, "farming", "harvest", f"harvested {n} {crop}; {where}", kind=crop, count=n, id=plot["id"])

    def cut_grass(self, p):
        cut = self.state["cut"]
        spot = next(((p["x"] + i, p["z"] + j) for i in range(-2, 3) for j in range(-2, 3)
                     if 0 <= p["z"] + j < self.land.d and 0 <= p["x"] + i < self.land.w
                     and self.land.ground[p["z"] + j][p["x"] + i] == "g" and f"{p['x'] + i},{p['z'] + j}" not in cut), None)
        if not spot:
            return "There is no long grass left within your reach. Cut grass grows back in two nights."
        tired = self.spend(p, "farming", 0.4, "sickle")
        if tired:
            return tired
        cut[f"{spot[0]},{spot[1]}"] = self.state["day"]
        where = self.goods(p, "grass", 1, "cut")
        return self.did(p, "farming", "gather", f"cut a bundle of grass; {where}", 0.05, kind="grass")

    def fell(self, p, tree):
        if tree["kind"] == "stump":
            tired = self.spend(p, "woodwork", 1.5, "axe")
            if tired:
                return tired
            self.state["felled"][tree["id"]] = "gone"
            self.changed()
            return self.did(p, "woodwork", "clear", "dug out a stump", 0.1)
        if tree["kind"] == "sapling":
            return "It is a sapling, too thin for wood."
        tired = self.spend(p, "woodwork", 2, "axe")
        if tired:
            return tired
        name, wild, n = tree["name"], tree["kind"] == "tree", (1 if tree.get("variety") == "bush" else 3) + self.level(p, "woodwork") // 2 + self.extra(p, "woodwork")
        self.state["felled"][tree["id"]] = self.state["day"]
        self.state["fruit"].pop(tree["id"], None)
        self.changed()
        where = self.goods(p, "wood", n, "cut")
        if wild:
            self.state["things_made"] += 1
            self.state["items"].append({"id": self.state["things_made"], "kind": "seed", "made": "fallen from a felled tree",
                                        "hands": [], "x": p["x"], "z": p["z"]})
        return self.did(p, "woodwork", "fell", f"felled {an(name)} and cut {n} wood from it; {where}", 0.5, id=tree["id"], count=n)

    def plant(self, p, said):
        grows = {"seed": ("tree", "tree"), "apple": ("fruit_tree", "apple tree"), "berries": ("fruit_tree", "berry bush")}
        kinds = [k for k in grows if alike(said, k)] or list(grows)
        if not any(i["kind"] in kinds for i, _ in self.at_hand(p)):
            return "A tree grows from a tree seed, an apple or berries. You have none at hand. Seeds fall from felled trees."
        spot = self.site(p, "sapling")
        if not spot:
            return "There is no free ground beside you for a tree."
        tired = self.spend(p, "farming", 0.5)
        if tired:
            return tired
        kind, name = grows[self.use_up(p, kinds)]
        more = {"fruit": "apple", "most": 3, "regrow": 0.5} if name == "apple tree" else {
            "fruit": "berries", "most": 2, "regrow": 0.5, "variety": "bush"} if name == "berry bush" else {}
        tree = {"id": self.number("planted"), "kind": "sapling", "name": f"{name} sapling" if name != "tree" else "sapling", "x": spot[0],
                "z": spot[1], "grows": kind, "becomes": name, "nights": 0, "by": p["name"], "day": self.state["day"], **more}
        self.state["planted"].append(tree)
        self.changed()
        return self.did(p, "farming", "plant", f"planted {an(name)}, {far(self.spot(p), spot[:2])}", id=tree["id"])

    def quarry(self, p):
        tired = self.spend(p, "building", 0.5)
        if tired:
            return tired
        self.state["rubble"] -= 1
        left = self.state["rubble"]
        if self.land.show(self.state["feet"], left):
            self.state["land_version"] += 1
        where = self.goods(p, "stone", 1, "broken out of the rubble")
        self.practice(p, "building", 0.05)
        p["doing"] = "working"
        self.tell([p], f"You broke a stone out of the rubble; {left} loads are left.")
        self.event("clear", p["name"], f"took a stone out of the rubble; {left} loads are left", p["place"],
                   {"left": left, "x": p["x"], "z": p["z"]})
        return f"You broke a stone out of the rubble; {where}. {left} loads are left."

    def take_down(self, p, t):
        if t["kind"] == "chest" and t["holds"]:
            return "The chest holds things."
        tired = self.spend(p, "building", 1)
        if tired:
            return tired
        if t["kind"] == "snare":
            return self.check(p, t)
        self.state["structures"].remove(t)
        self.changed()
        back = {k: n // 2 or n for k, n in RECIPES[t["kind"]][0].items() if k in ("wood", "stone")} if t["kind"] != "fire" else {}
        for k, n in back.items():
            self.goods(p, k, n, "saved")
        return self.did(p, "building", "take down", f"took down {an(t['kind'])} built by {t['by']}", 0.05, id=t["id"], by=t["by"])

    # ---- animals

    def feed_flock(self, p):
        if not any(i["kind"] in ("grass", "grain") for i, _ in self.at_hand(p)):
            return "Chickens eat grain and cut grass. You have neither at hand."
        tired = self.spend(p, "husbandry", 0.3)
        if tired:
            return tired
        food = self.use_up(p, ["grass", "grain"])
        flock = [a for a in self.state["animals"] if a["kind"] == "chicken" and steps(self.spot(p), (a["x"], a["z"])) <= 10]
        for a in flock:
            a["fed"], a["state"] = self.state["day"], "eating"
        return self.did(p, "husbandry", "feed", f"fed {food} to {len(flock)} chickens", count=len(flock))

    def kill(self, p, bird):
        tired = self.spend(p, "husbandry", 0.5)
        if tired:
            return tired
        if self.rng.random() > self.mod(p, "luck:husbandry", 0.6 + 0.1 * self.level(p, "husbandry")):
            self.wander(bird)
            return self.did(p, "husbandry", "catch", "ran after a chicken, and it got away", 0.1)
        self.state["animals"].remove(bird)
        where = self.goods(p, "meat", 1 if bird["state"] == "chick" else 2, "from a chicken killed")
        return self.did(p, "husbandry", "kill", f"caught and killed a chicken; there is meat, and {where}", id=bird["id"])

    def hunt(self, p, rabbit):
        tired = self.spend(p, "hunting", 1)
        if tired:
            return tired
        if self.rng.random() > self.mod(p, "luck:hunting", 0.12 + 0.13 * self.level(p, "hunting")):
            for _ in range(3):
                self.wander(rabbit, 5)
            rabbit["state"] = "fleeing"
            return self.did(p, "hunting", "hunt", "chased a rabbit, and it was faster", 0.2)
        return self.did(p, "hunting", "hunt", "ran down a rabbit; " + self.skin(p, rabbit), 0.4)

    def skin(self, p, rabbit=None):
        if rabbit:
            self.state["animals"].remove(rabbit)
        where = self.goods(p, "meat", 1, "from a rabbit taken")
        self.goods(p, "hide", 1, "from a rabbit taken")
        return f"there is meat and a hide, and {where}"

    def set_snare(self, p):
        snare = self.gear(p, "snare")
        if not snare:
            return f"You have no snare. A snare is made from {needs(RECIPES['snare'])}."
        spot = self.site(p, "snare")
        if not spot:
            return "There is no free ground beside you for a snare."
        tired = self.spend(p, "hunting", 0.3)
        if tired:
            return tired
        p["tools"].remove(snare)
        self.new_structure("snare", spot[0], spot[1], p["name"], self.state["day"], state="set", left=snare["left"],
                           made=None, skill=self.mod(p, "snare", self.level(p, "hunting")))
        return self.did(p, "hunting", "set", f"set a snare in the grass, {far(self.spot(p), spot[:2])}")

    def check(self, p, snare):
        caught = snare["state"] == "caught"
        self.state["structures"].remove(snare)
        self.state["things_made"] += 1
        tool = {"id": self.state["things_made"], "kind": "snare", "made": f"set by {snare['by']} on day {snare['day']}",
                "hands": [p["name"]], "left": snare["left"] - caught}
        if tool["left"] > 0:
            self.hold(p, tool)
        if caught:
            return self.did(p, "hunting", "check", f"found a rabbit in the snare set by {snare['by']} and took both; {self.skin(p)}", 0.4)
        return self.did(p, "hunting", "check", f"found the snare set by {snare['by']} empty and took it up", 0.05)

    def water_near(self, p, n=REACH):
        """Whether water lies within n paces: "pond", "sea" or None."""
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                x, z = p["x"] + i, p["z"] + j
                if 0 <= x < self.land.w and 0 <= z < self.land.d and self.land.ground[z][x] == "w":
                    return "sea" if self.land.called(x, z) == "the sea" else "pond"
        return None

    def fish(self, p):
        water = self.water_near(p)
        if not water:
            return "There is no water within your reach."
        if water == "pond" and self.state["fish"] <= 0:
            return "Nothing moves in the pond. There are no fish in it now."
        line = self.gear(p, "fishing line")
        tired = self.spend(p, "fishing", 1)
        if tired:
            return tired
        chance = (0.55 if line else self.mod(p, "dive", 0.12)) + 0.1 * self.level(p, "fishing") - (0.1 if water == "sea" else 0)
        if line:
            self.wear(p, line)
        where = "the " + water
        if self.rng.random() > chance:
            return self.did(p, "fishing", "fish", f"fished in {where} {'with a line' if line else 'with bare hands'} and caught nothing", 0.2)
        self.state["fish"] -= water == "pond"
        return self.did(p, "fishing", "fish", f"caught a fish in {where}; {self.goods(p, 'fish', 1, 'caught')}", 0.35)

    def wander(self, a, far_=2):
        x, z = a["x"] + self.rng.randint(-far_, far_), a["z"] + self.rng.randint(-far_, far_)
        roam = 7 if a["kind"] == "chicken" else 9
        if steps((x, z), a["home"]) > roam:
            x, z = a["x"] + (a["home"][0] > a["x"]) - (a["home"][0] < a["x"]), a["z"] + (a["home"][1] > a["z"]) - (a["home"][1] < a["z"])
        if self.land.free(x, z) and (x, z) not in self.land.rooms:
            a["x"], a["z"] = x, z

    def stir(self):
        """The end of an hour: animals move about, and a rabbit may walk into a snare."""
        for a in self.state["animals"]:
            if a["state"] != "chick":
                a["state"] = "walking"
            self.wander(a, 3 if a["kind"] == "rabbit" else 2)
        self.spring(0.06)

    def spring(self, chance):
        for b in self.state["structures"]:
            if b["kind"] != "snare" or b["state"] != "set":
                continue
            rabbit = next((a for a in self.state["animals"] if a["kind"] == "rabbit" and steps((a["x"], a["z"]), (b["x"], b["z"])) <= 18), None)
            if rabbit and self.rng.random() < chance * (1 + 0.4 * b["skill"]):
                self.state["animals"].remove(rabbit)
                b["state"] = "caught"

    def lay_egg(self):
        coops = [b for b in self.state["structures"] if b["kind"] == "coop"]
        for coop in coops:
            around = [(x, z) for x in range(coop["x"] - 1, coop["x"] + 3) for z in range(coop["z"] - 1, coop["z"] + 3) if self.land.free(x, z)]
            if around and sum(i["kind"] == "egg" and i["hands"] == [] for i in self.state["items"]) < 6 * len(coops):
                x, z = self.rng.choice(around)
                self.state["things_made"] += 1
                self.state["items"].append({"id": self.state["things_made"], "kind": "egg", "hands": [], "x": x, "z": z,
                                            "made": f"laid by the coop on day {self.state['day']}"})
                return

    def grow(self):
        """The night of the village."""
        super().grow()
        s, day, chance = self.state, self.state["day"], self.rng.random
        for plot in s["plots"]:
            if plot["crop"] and plot["stage"] != "ripe":
                plot["grown"] += 1 if plot["wet"] else 0.5
                plot["stage"] = "ripe" if plot["grown"] >= RIPE else "green" if plot["grown"] >= 0.5 else "sown"
            plot["wet"] = False
        for tree in s["planted"]:
            if tree["kind"] == "sapling" and tree["id"] not in s["felled"]:
                tree["nights"] += 1
                if tree["nights"] >= TREE_NIGHTS and (tree["x"], tree["z"]) not in {self.spot(p) for p in self.living()}:
                    tree["kind"], tree["name"] = tree["grows"], tree["becomes"]
                    if tree["kind"] == "fruit_tree":
                        s["fruit"][tree["id"]] = 1
        s["cut"] = {k: d for k, d in s["cut"].items() if day - d < REGROW}
        s["structures"] = [b for b in s["structures"] if b["kind"] != "fire"]  # it burnt out
        coops = [b for b in s["structures"] if b["kind"] == "coop"]
        for a in [a for a in s["animals"] if a["kind"] == "chicken"]:
            if a["state"] == "chick" and day - a["born"] >= 2:
                a["state"] = "walking"
            hungry = day - a["fed"]
            if hungry > self.village["hungry_flock"] and chance() < 0.15:
                s["animals"].remove(a)
                self.event("animal", None, "a chicken starved", None, {"id": a["id"], "x": a["x"], "z": a["z"]})
            elif a["state"] != "chick" and chance() < (0.75 if hungry <= 2 else 0.4):
                self.lay_egg()
        flock = [a for a in s["animals"] if a["kind"] == "chicken"]
        for coop, i in zip(coops, range(len(coops))):  # they roost where there is room
            for a in flock[i * 6:(i + 1) * 6]:
                a["home"] = [coop["x"], coop["z"]]
        egg = next((i for i in s["items"] if i["kind"] == "egg" and i["hands"] == []), None)
        if len(flock) > 1 and egg and len(flock) < 6 * len(coops) and chance() < 0.4:
            s["items"].remove(egg)
            self.new_animal("chicken", coops[0]["x"], coops[0]["z"], "chick")
        for x, z in self.village["warrens"]:
            here = [a for a in s["animals"] if a["kind"] == "rabbit" and a["home"] == [x, z]]
            if 2 <= len(here) < 2 * self.village["rabbits"] and chance() < 0.4:
                self.new_animal("rabbit", x, z)
        self.spring(0.45)
        if 0 < s["fish"] < self.village["fish"]:
            s["fish"] += 1
        kept = []
        for i in s["items"]:  # food left lying in the open spoils on the third night
            if i["kind"] in FOOD | RAW and not self.land.rooms.get((i["x"], i["z"])):
                i["nights"] = i.get("nights", 0) + 1
                if i["nights"] >= 3:
                    continue
            kept.append(i)
        s["items"] = kept
        roofs = {t for b in s["structures"] if b["kind"] == "shelter" for t in self.tiles_of(b)}
        for p in self.living():
            p["stiff"] = not self.room(p) and self.spot(p) not in roofs and p["stage"] != "infant"
            if p["stiff"]:
                self.tell([p], "You slept on the open ground and woke stiff and cold, with less strength for the day.")
        self.changed()

    # ---- what someone sees of it

    def yard(self):
        return self.state["animals"] + self.state["plots"] + self.state["structures"]

    def seen(self, p):
        found = super().seen(p)
        for t in self.yard():
            n = min(steps(self.spot(p), tile) for tile in self.tiles_of(t))
            if n <= self.eyes(p) and not self.room(p):
                found.append((n, self.label(p, t), t))
        return sorted(found, key=lambda f: f[0])

    def label(self, p, t):
        kind = t["kind"]
        if kind == "plot":
            return {"dug": "a dug plot, empty", "sown": f"a plot sown with {t['crop']}", "green": f"a plot of green {t['crop']}",
                    "ripe": f"a plot of ripe {t['crop']}"}[t["stage"]]
        if kind == "snare" and "state" in t:
            return "a snare with a rabbit in it" if t["state"] == "caught" else "a snare"
        if kind == "chicken":
            return "a chick" if t["state"] == "chick" else "a chicken"
        if kind in ("rabbit", "tree", "stump", "sapling", *BLOCKS, "bridge", "path", "shelter") and "text" not in t or t in self.state["structures"]:
            return an(t["name"])
        if kind == "kitchen":
            ready = sum(self.stock(k) for k in ("bread", *COOKED))
            return f"the kitchen (a meal costs {self.board['economy']['meal_price']} credits; {ready or 'no'} meals are left in its store)"
        return super().label(p, t)

    def beside(self, p):
        return [t for t in super().beside(p) if t["kind"] not in ("stump", "sapling")] + [
            b for b in self.state["structures"] if b["kind"] not in ("snare", "fire") and self.near_thing(p, b, 1)]

    def about(self, p, t):
        """What a thing allows and what that takes: plain facts."""
        kind = t["kind"]
        if kind == "plot":
            nights = RIPE - t["grown"]
            return {
                "dug": "It is dug and empty. It can be sown with one grain or one of roots.",
                "sown": "", "green": "",
                "ripe": f"The {t['crop']} is ripe. It can be harvested with bare hands, or with less effort with a sickle.",
            }[t["stage"]] or (f"The {t['crop']} ripens in about {max(1, round(nights))} night{'s' * (round(nights) > 1)} if it is "
                              "watered each day, and twice as long if not. " + ("It is wet today." if t["wet"] else "It is dry today."))
        if kind == "chicken":
            hungry = self.state["day"] - t["fed"]
            return ("It lays eggs by the coop, which can be picked up. It eats grain and cut grass. It can be caught and killed for meat. "
                    + ("It was fed today." if not hungry else f"Nobody has fed it for {hungry} day{'s' * (hungry != 1)}"
                       + (", and it is thin." if hungry > 2 else ".")))
        return {
            "tree": "It can be felled for wood: with bare hands that takes most of an hour, with an axe half as much. Its seed grows into another.",
            "fruit_tree": "Its fruit can be picked and grows back slowly. It can be felled for wood. A new one grows from its fruit.",
            "stump": "It can be dug out of the ground.",
            "sapling": f"It will be a grown {t.get('becomes', 'tree')} in {max(1, TREE_NIGHTS - t.get('nights', 0))} nights. Planted by {t.get('by')} on day {t.get('day')}.",
            "rabbit": "It is quick. It can be chased, and seldom caught; a snare set nearby can catch one while nobody is there. It gives meat and a hide.",
            "snare": f"Set by {t.get('by')} on day {t.get('day')}. It can be checked and taken up.",
            "coop": "Chickens roost in it, six to a coop, and lay around it.",
            "chest": f"It holds {', '.join(i['kind'] for i in t.get('holds', [])) or 'nothing'}. Things can be put in and taken out; food in it does not spoil.",
            "fire": "Food can be cooked at it. It burns out in the night.",
            "shelter": "A roof on four posts with room to lie under. Whoever sleeps under it wakes rested.",
            "well": "Its water reaches plots within 14 paces.",
            "rockfall": "Stones can be broken out of the rubble, one at a time.",
        }.get(kind, "")

    def close(self, p, t):
        if "temperament" in t:
            knows = [f"{k} {KNOWS[self.level(t, k)]} ({metal(self.level(t, k))})" for k in SKILLS if self.level(t, k)]
            return super().close(p, t) + (f" Knows {', '.join(knows)}." if knows else "")
        kind = t["kind"]
        if kind == "kitchen":
            goods = [f"{k} {self.price(k)} ({n} left)" for k, n in self.state["store"]["stock"].items() if n]
            pays = [f"{k} {g.get('pays', 1)}" for k, g in self.village["store"].items()]
            return (f"The kitchen, {self.distance(p, 'kitchen')}. It has a hearth, where food can be cooked, and a store. The store sells, in credits: "
                    f"{', '.join(goods) or 'nothing now'}. It pays: {', '.join(pays)}. In its till are {self.state['store']['till']} credits.")
        if kind == "plot" or kind in ("tree", "fruit_tree", "stump", "sapling", "chicken", "rabbit") and "made" not in t:
            spot = min(self.tiles_of(t), key=lambda tile: steps(self.spot(p), tile))
            made = f" Dug by {t['by']}." if kind == "plot" else ""
            return f"{(self.label(p, t) or t['name']).capitalize()}, {far(self.spot(p), spot)}.{made} {self.about(p, t)}".strip()
        if t in self.state["structures"]:
            written = [f'"{m["text"]}" ({m["by"]}, day {m["day"]})' for m in self.state["marks"].get(t["id"], [])]
            return " ".join(x for x in (f"{self.label(p, t).capitalize()}, {far(self.spot(p), (t['x'], t['z']))}.", t["text"] if kind != "snare" else "",
                                        self.about(p, t), "Written on it: " + "; ".join(written) + "." if written else "") if x)
        if "made" in t and t["kind"] in GEAR:
            return super().close(p, t) + f" Good for about {t['left']} more uses."
        more = self.about(p, t) if "made" not in t else ""
        return super().close(p, t) + (" " + more if more else "")

    def around(self, p, room=14):
        lines = super().around(p, room)
        if p["stage"] == "infant":
            return lines
        if p["tools"]:
            lines.append("On your belt: " + ", ".join(t["kind"] for t in p["tools"]) + ".")
        if p["half"] == self.state["day"] and not p["ate_today"]:
            lines.append("You have eaten half a meal today.")
        if not p["seat"]:
            left = self.left(p)
            lines.append("You have no strength left for work this hour." if left <= 0.2 else
                         f"You have strength for about {max(1, round(left))} piece{'s' * (round(left) > 1)} of work this hour.")
            made = self.makeable(p)
            if made:
                lines.append("What is at hand is enough to make: " + ", ".join(made) + ".")
        return lines

    # ---- what people know about all this

    def kitchen_words(self):
        return super().kitchen_words() + (" They come out of its store, which holds what people have brought or cooked, and "
                                          "nothing else fills it." if self.village["store"] else "") if self.land.kitchen else ""

    def portrait(self, p):
        knows = [f"{k} {KNOWS[self.level(p, k)]} ({metal(self.level(p, k))})" for k in SKILLS if self.level(p, k)]
        return super().portrait(p) + (f" You know {', '.join(knows)}." if knows else "")

    def lessons(self):
        """What a child is shown of all this, after the nearest needs."""
        return super().lessons() + [
            ("village", "Food grows in the field, and chickens lay eggs by the coop. Raw food is half a meal, cooked food a whole one.",
             [m["id"] for m in self.land.landmarks if m["id"] in ("field", "coop")]),
            ("work", "A child can do one piece of work an hour, and learns quickly from someone who shows how.", [])]

    def facts_grown(self, p):
        v = self.village
        cooked = "; ".join(f"{k}: {needs(r)}" for k, r in RECIPES.items() if r[4] == "cook")
        gear = "; ".join(f"{k}: {needs(r)}" for k, r in RECIPES.items() if r[4] == "gear")
        built = "; ".join(f"{k}: {needs(r)}" for k, r in RECIPES.items() if r[4] == "build")
        return super().facts_grown(p) + [
            "- The settlement stands on an island. The sea lies around it on every side.",
            "- People live off the land with their hands. Chickens lay eggs and eat grain and cut grass. Rabbits live out past the "
            "posts. There are fish in the pond and the sea. Ground can be dug into plots, sown with grain or roots, watered and, some "
            "nights later, harvested. Trees give wood and grow from seed. The rockfall gives stone.",
            f"- Work takes strength: a grown person has it for about {v['work_per_hour']} pieces of work an hour. Tools hang on the belt, "
            "make their work lighter or likelier to succeed, and wear out.",
            "- Raw egg, grain, roots, meat and fish are half a meal each; cooked at the kitchen hearth or at a fire they are whole "
            "meals. Food left lying in the open spoils in three nights.",
            f"- What things are made of. Food, at a hearth or fire: {cooked}. Tools: {gear}. Built outdoors: {built}.",
            "- The kitchen store buys and sells for credits. Looking closely at the kitchen shows its prices.",
            "- Whoever does a thing gets better at it, and whoever knows a thing can teach it. Children learn fastest.",
        ]
