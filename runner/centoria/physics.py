"""Plain physics on the grid: weight, height, water, fire, lava, air, and a body that can be hurt.

Nothing here simulates; every rule is looked up when someone acts, and once an hour. Physics is the part of the World
between the village and the gifts. MATTER says what stuff does, affect() is the one way anything makes fire, water or
rain happen at a place. A world whose board has no [physics] section works as if this file were not there."""
import re
from collections import deque

from .growth import KILOS, trained
from .land import DIRECTIONS, REACH, bare, far, single, steps
from .village import RECIPES, an, meant

# kg of one; hours it burns; chance an hour that it catches from a burning neighbour; whether it flows, burns, bars the way
MATTER = {
    "grass": {"weight": 2, "burns": 1, "catch": .1},
    "wood": {"weight": 12, "burns": 3, "catch": .25},
    "house": {"burns": 6, "catch": .05, "blocks": True},
    "stone": {"weight": 15, "blocks": True},
    "water": {"weight": 10, "flows": True},
    "lava": {"flows": True, "hot": True, "blocks": True},
    "fire": {"hot": True, "blocks": True},
}
WOODEN = {"fence", "coop", "shelter", "chest", "table", "bridge"}
TREES = {"tree", "fruit_tree", "sapling"}
EFFECTS = ("fire", "water", "rain")  # what affect() knows; another one is a method named affect_NAME
FULL, DEPTH = 10, .7                 # whole health and whole breath; metres of water for each pace from the shore
NEAR = [d for d in DIRECTIONS.values()]
DEFAULTS = {"fall": 3, "climb": 2, "campfire": .06, "dry_after": 2, "flow": 6, "cooled": 3, "rebuild": 8, "catch": {}}


def key(x, z):
    return f"{x},{z}"


def spot_of(k):
    return tuple(map(int, k.split(",")))


def weigh(item):
    """Kilos of a thing; a built one weighs what went into it, a chest also what it holds."""
    kind = item["kind"]
    own = KILOS.get(kind) or sum(KILOS.get(k, 1) * n for k, n in RECIPES[kind][0].items()) if kind in RECIPES else KILOS.get(kind, 1)
    return own + (MATTER["water"]["weight"] if item.get("full") else 0) + sum(weigh(i) for i in item.get("holds", []))


class Physics:
    @property
    def ph(self):
        spec = self.board.get("physics")
        return None if spec is None else {**DEFAULTS, **spec}

    # ---- what a world begins with

    def settle(self):
        s = self.state
        if self.ph:
            for k, v in (("burning", []), ("ash", {}), ("channels", {}), ("cooled", {}), ("lost", {}), ("air", {}), ("rained", s["day"])):
                s.setdefault(k, v)
            self.land.climb, self.toll = self.ph["climb"], {}
        super().settle()
        if self.ph:
            self.sound()
            for p in s["people"].values():
                p.setdefault("health", FULL)
                p.setdefault("breath", FULL)

    def embody(self, p):
        super().embody(p)
        p["health"] = p["breath"] = FULL

    def sound(self):
        """How far each tile of water is from the shore; under a cliff it is deep at once."""
        land, ground, elev = self.land, *self.wild
        depth = [[0] * land.w for _ in range(land.d)]
        line = deque((x, z) for z in range(land.d) for x in range(land.w) if ground[z][x] != "w")
        while line:
            x, z = line.popleft()
            for dx, dz in NEAR:
                i, j = x + dx, z + dz
                if 0 <= i < land.w and 0 <= j < land.d and ground[j][i] == "w" and not depth[j][i]:
                    steep = ground[z][x] != "w" and elev[z][x] >= 4
                    depth[j][i] = min(5, max(depth[z][x] + 1, 3 if steep else 1))
                    line.append((i, j))
        land.depth = ["".join(map(str, row)) for row in depth]

    def reshape(self, natural, elev):
        """The ground as fire, water and spades have left it. Called whenever the land is laid out."""
        if not self.ph:
            return super().reshape(natural, elev)
        s, land = self.state, self.land
        for k in s["ash"]:
            x, z = spot_of(k)
            if natural[z][x] in "gd":
                natural[z][x] = "a"
        for k, full in s["channels"].items():
            x, z = spot_of(k)
            if natural[z][x] != "p":  # a bridge lies over it
                natural[z][x], elev[z][x] = "v" if full else "c", max(0, elev[z][x] - 1)
        for k in s["cooled"]:
            x, z = spot_of(k)
            natural[z][x] = "r"
        self.lava = [(x, z) for z in range(land.d) for x in range(land.w) if natural[z][x] == "l"]
        land.hot = {(b["x"], b["z"]) for b in s["burning"] if b["what"] != "house"}
        for b in land.buildings:
            b.setdefault("was", b["style"])
            gone = b["id"] in s["lost"]
            b["style"] = "burnt" if gone else b["was"]
            beds = [t for t in land.things if t["kind"] == "bed" and t["place"] == b["id"]]
            if gone and beds:
                b["beds"] = beds
                land.things = [t for t in land.things if t not in beds]
            elif not gone and b.get("beds"):
                land.things += b.pop("beds")
            for t in beds if gone else ():
                land.at.pop(t["id"], None)
        for t in land.things:
            land.at.setdefault(t["id"], t)

    # ---- weight, strength, health

    def load(self, p):
        return sum(weigh(i) for i in p["held"] + p["tools"])

    def burden(self, p):
        """How much of what someone can carry they carry, from 0 to 1."""
        return min(1, self.load(p) / max(1, self.mod(p, "carry", p["body"]["carries_kg"])))

    def legs(self, p):
        paces = super().legs(p)
        if not self.ph:
            return paces
        return max(5, round(paces * (1 - .5 * max(0, self.burden(p) - .05)) * min(1, .5 + p["health"] / 14)))

    def hurt(self, p, much, cause, words):
        """Takes health; at none left the person dies of the cause."""
        p["health"] = round(max(0, p["health"] - much), 1)
        self.tell([p], words)
        self.event("hurt", p["name"], f"was hurt by {cause}", p["place"], {"cause": cause, "health": p["health"], "x": p["x"], "z": p["z"]})
        if p["health"] <= 0 and p["alive"]:
            self.die(p, cause)

    def heal(self, p, much):
        p["health"] = round(min(FULL, p["health"] + much), 1)

    async def do_eat(self, p, thing=""):
        before = p["ate_today"]
        said = await super().do_eat(p, thing)
        if self.ph and p["ate_today"] and not before:
            self.heal(p, 2)
        return said

    async def do_take(self, p, thing):
        chest = next(iter(self.chests(p)), None) if self.ph and single(bare(thing)) in ("chest", "box", "empty chest") else None
        if not chest:
            return await super().do_take(p, thing)
        if chest["holds"]:
            return "You pull at the chest and it does not move. It is too heavy with what it holds."
        if len(p["held"]) >= self.hands(p):
            return f"Your hands are full: {', '.join(p['carrying'])}."
        if not self.lifts(p, "chest"):
            return "The chest is too heavy for you" + (" with what you carry." if p["held"] else ".")
        self.state["structures"].remove(chest)
        self.changed()
        self.state["things_made"] += 1
        self.hold(p, {"id": self.state["things_made"], "kind": "chest", "made": chest["text"][0].lower() + chest["text"][1:].rstrip("."),
                      "by": chest["by"], "day": chest["day"], "hands": [p["name"]]})
        self.tell([p], "You lifted the empty chest.")
        self.event("take", p["name"], "lifted an empty chest", p["place"], {"kind": "chest", "x": p["x"], "z": p["z"]})
        return "You lifted the empty chest and carry it."

    async def do_drop(self, p, thing):
        if not (self.ph and "chest" in p["carrying"] and meant(thing, p["carrying"]) == "chest"):
            return await super().do_drop(p, thing)
        site = None if self.room(p) else self.site(p, "chest")
        if not site:
            return "There is no free ground beside you for the chest."
        item = self.let_go(p, "chest")
        self.new_structure("chest", site[0], site[1], item.get("by", p["name"]), item.get("day", self.state["day"]))
        self.changed()
        self.tell([p], "You put down the chest.")
        self.event("drop", p["name"], "put down a chest", p["place"], {"kind": "chest", "x": p["x"], "z": p["z"]})
        return "You put down the chest."

    # ---- height and water: a walk, tile by tile

    def water_at(self, x, z):
        """Metres of water on a tile."""
        g = self.land.ground[z][x]
        return int(self.land.depth[z][x]) * DEPTH if g == "w" else .5 if g == "v" else 0

    def deep(self, p, tile=None):
        """Whether someone has to swim there: the water reaches their chest."""
        return not self.over_water(p) and self.water_at(*(tile or self.spot(p))) > .75 * p["body"]["height_cm"] / 100

    def swims(self, p):
        """How many paces of deep water someone has in them."""
        dive = self.mod(p, "dive", 0)
        return max(1, p["body"]["stamina"] * 2.2 * (1 + dive) * (.6 + .4 * p["health"] / FULL) - self.load(p) / 3)

    def drop_to(self, a, b):
        return self.land.elev[a[1]][a[0]] - self.land.elev[b[1]][b[0]]

    def plunge(self, p, heading, dx, dz, n):
        """Someone who stands at the edge of water, lava or a drop and still goes that way goes straight on."""
        land, me = self.land, self.spot(p)
        inside = lambda t: 0 <= t[0] < land.w and 0 <= t[1] < land.d
        first = me[0] + dx, me[1] + dz
        if not self.ph or self.over_water(p) or not inside(first) or first in land.walls or first in land.solid or self.room(p):
            return None
        wet = lambda t: land.ground[t[1]][t[0]] == "w"
        if not (wet(first) or wet(me) or land.ground[first[1]][first[0]] == "l" or self.drop_to(me, first) > land.climb):
            return None
        line = [me]
        while len(line) <= n:
            t = line[-1][0] + dx, line[-1][1] + dz
            if not inside(t) or t in land.walls or t in land.solid or self.drop_to(t, line[-1]) > land.climb:
                break
            line.append(t)
        if len(line) == 1:
            return None
        return {"name": f"the spot {len(line) - 1} paces {heading}", "x": line[-1][0], "z": line[-1][1], "reach": 0, "room": "any",
                "line": [list(t) for t in line]}

    def aim(self, p, wanted, count=None):
        goal = super().aim(p, wanted, count)
        kinds = {"water": "wv", "sea": "w", "shore": "w", "pond": "w", "channel": "cv", "lava": "l"}.get(bare(wanted))
        if not self.ph or not isinstance(goal, str) or not kinds or self.room(p):
            return goal
        tile = self.nearest_ground(p, kinds)
        return {"name": f"the {bare(wanted)}", "x": tile[0], "z": tile[1], "reach": 2 if kinds == "l" else 1, "room": "any"} if tile else goal

    def nearest_ground(self, p, kinds):
        (x, z), n, land = self.spot(p), self.eyes(p), self.land
        found = [(i, j) for j in range(max(0, z - n), min(land.d, z + n + 1)) for i in range(max(0, x - n), min(land.w, x + n + 1))
                 if land.ground[j][i] in kinds]
        return min(found, key=lambda t: steps(t, (x, z)), default=None)

    def way_for(self, p, goal, others):
        if not self.ph:
            return super().way_for(p, goal, others)
        line, me = [tuple(t) for t in goal.get("line", [])], self.spot(p)
        if me in line:
            return line[line.index(me):]
        if line:
            goal.pop("line")
        path = super().way_for(p, goal, others)
        if path or self.over_water(p):
            return path
        return self.land.way(me, (goal["x"], goal["z"]), goal["reach"], *([] if goal["room"] == "any" else [goal["room"]]),
                             taken=others, wet=2)  # no way on dry ground: through the water

    def stretch(self, p, path):
        """As much of a path as the hour, the breath and the ground allow: the tiles, the paces it took, whether it broke off."""
        if not self.ph:
            return super().stretch(p, path)
        room, used, part, breath, toll = self.legs(p) - p["stride"], 0, path[:1], p["breath"], []
        land, over = self.land, self.over_water(p)
        for a, b in zip(path, path[1:]):
            drop, deep = self.drop_to(a, b), self.deep(p, b)
            cost = 1 + max(0, -drop) + (2 if deep else 1 if self.water_at(*b) and not over else 0)
            if used + cost > room and (used or p["stride"]):
                break
            used += cost
            part.append(b)
            if land.ground[b[1]][b[0]] == "l":
                toll.append(("lava", 0))
                break
            if drop > self.ph["fall"]:
                toll.append(("splash" if self.water_at(*b) > 1 else "fall", drop))
                break
            if deep:
                before, breath = breath, breath - FULL / self.swims(p)
                if not any(k == "swam" for k, _ in toll):
                    toll.append(("swam", 0))
                if breath <= 0:
                    toll.append(("drowned", 0))
                    break
                if before > 3.5 >= breath:  # they notice, and stop: what next is theirs to say
                    toll.append(("tired", 0))
                    break
        p["breath"], self.toll[p["name"]] = round(max(0, breath), 1), toll
        return part, used, any(k != "swam" for k, _ in toll)

    def travel(self, p):
        before = self.spot(p)
        did = super().travel(p)
        if not self.ph or self.spot(p) == before:
            return did
        n, said = len(p["path"]) - 1, []
        trained(p, "strength", self.burden(p) * n / 200)
        for kind, drop in self.toll.pop(p["name"], []):
            if kind == "swam":
                trained(p, "stamina", n / 60)
                said.append("Where the water was over your depth, you swam.")
                self.tell([p], said[-1])
            elif kind == "tired":
                said.append(self.in_water(p))
                self.tell([p], said[-1])
            elif kind == "drowned":
                said.append("The water closed over you.")
                self.die(p, "drowning")
            elif kind == "lava":
                said.append("You stepped into the lava.")
                self.die(p, "lava")
            else:
                soft = kind == "splash"
                said.append(f"The ground ended, and you fell {drop} paces down" + (" into the water." if soft else ". You struck the ground hard."))
                self.hurt(p, (drop - self.ph["fall"]) * (1 if soft else 3), "a fall", said[-1])
        return "\n".join([did, *said])

    def posture(self, p):
        now = super().posture(p)
        return "swimming" if self.ph and now in ("standing", "walking") and self.deep(p) else now

    # ---- affect(): the one way fire, water or rain comes to a place

    def affect(self, what, x=0, z=0, radius=0, by=None):
        """Makes something happen on the tiles within radius of a place (None: the whole land). Returns what it did, in words."""
        if not self.ph:
            return []
        if what not in EFFECTS:
            raise ValueError(f"nothing is known of {what}")
        return getattr(self, "affect_" + what)(lambda t: radius is None or steps(t, (x, z)) <= radius, by, whole=radius is None)

    def affect_fire(self, inside, by, whole):
        did = []
        for z in range(self.land.d):
            for x in range(self.land.w):
                name = inside((x, z)) and self.ignite(x, z, by)
                if name:
                    did.append(f"{name} caught fire")
        if did:
            self.changed()
        return did

    def affect_water(self, inside, by, whole):
        s, did = self.state, []
        wet = [b for b in s["burning"] if inside((b["x"], b["z"]))]
        ids = {b["id"] for b in wet if b["id"]}
        if wet:
            s["burning"] = [b for b in s["burning"] if b not in wet and b["id"] not in ids]
            did += dict.fromkeys(f"the fire on {b['name']} went out" for b in wet)
        fires = [b for b in s["structures"] if b["kind"] == "fire" and inside((b["x"], b["z"]))]
        for b in fires:
            s["structures"].remove(b)
            did.append("a fire went out")
        for plot in s["plots"]:
            if any(inside(t) for t in self.tiles_of(plot)) and not plot["wet"] and (plot["crop"] or not whole):
                plot["wet"] = True
                did.append("the ground of a plot is wet")
        if not whole:
            for t in [t for t in self.lava if inside(t)]:
                self.cool(t)
                did.append("lava turned to stone")
        if did:
            self.changed()
        return did

    def affect_rain(self, inside, by, whole):
        s = self.state
        if whole:
            s["rained"] = s["day"]
        did = self.affect_water(inside, by, True)  # rain is too thin to cool lava
        for k, full in s["channels"].items():
            if not full and inside(spot_of(k)):
                s["channels"][k] = 1
                did.append("water stands in a channel")
        self.changed()
        return did

    def witness(self, x, z, text):
        """Something happened that whoever is awake and sees the place sees."""
        for p in self.living():
            if self.awake(p) and steps(self.spot(p), (x, z)) <= self.eyes(p) and not self.room(p):
                self.tell([p], f"{text}, {far(self.spot(p), (x, z))}.")

    # ---- fire

    def fuel(self, x, z):
        """What could burn on a tile: (matter, id, name, its tiles), or None."""
        s, land = self.state, self.land
        for b in s["structures"]:
            if b["kind"] in WOODEN and (x, z) in self.tiles_of(b):
                return "wood", b["id"], an(b["kind"]), self.tiles_of(b)
        tree = self.trees.get((x, z))
        if tree:
            return "wood", tree["id"], an(tree["name"]), [(x, z)]
        house = land.rooms.get((x, z))
        if house:
            b = next(b for b in land.buildings if b["id"] == house)
            return ("house", b["id"], b["name"], [(x, z)]) if b["style"] == "wood" else None
        if land.ground[z][x] in "gd" and key(x, z) not in s["cut"] and s["day"] - s["rained"] >= self.ph["dry_after"] and not any(
                0 <= x + i < land.w and 0 <= z + j < land.d and land.ground[z + j][x + i] in "wv" for i, j in NEAR):
            return "grass", None, "the dry grass", [(x, z)]
        return None

    @property
    def trees(self):
        return {(t["x"], t["z"]): t for t in self.land.things if t["kind"] in TREES}

    def ignite(self, x, z, by=None):
        """Sets fire to what is on a tile. Returns its name, or None when nothing there burns or it burns already."""
        s, fuel = self.state, self.fuel(x, z)
        if not fuel or any((b["x"], b["z"]) == (x, z) or fuel[1] and b["id"] == fuel[1] for b in s["burning"]):
            return None
        what, id, name, tiles = fuel
        first = not any(steps((b["x"], b["z"]), (x, z)) <= 3 for b in s["burning"])
        s["burning"] += [{"x": i, "z": j, "what": what, "id": id, "name": name, "left": MATTER[what]["burns"]} for i, j in tiles]
        if id or first:
            self.event("fire", by, f"{name} caught fire", None, {"x": x, "z": z, "what": what, "id": id})
            self.witness(x, z, f"{name[0].upper() + name[1:]} caught fire")
        return name

    def burn(self, campfires=True):
        """An hour of every fire: it may reach what lies next to it, and what has burnt long enough is gone."""
        s, ph = self.state, self.ph
        sources = [(b["x"], b["z"], 1) for b in s["burning"]] + [(x, z, 1) for x, z in self.lava]
        sources += [(b["x"], b["z"], ph["campfire"]) for b in s["structures"] if b["kind"] == "fire" and campfires]
        if not sources:
            return
        chances = {k: ph["catch"].get(k, m["catch"]) for k, m in MATTER.items() if "catch" in m}
        caught = []
        for x, z, strong in sources:
            for dx, dz in NEAR:
                t = x + dx, z + dz
                if 0 <= t[0] < self.land.w and 0 <= t[1] < self.land.d and self.land.ground[t[1]][t[0]] not in "wvlhrsa":
                    fuel = self.fuel(*t)
                    if fuel and self.rng.random() < chances[fuel[0]] * strong:
                        caught.append(t)
        for b in s["burning"]:
            b["left"] -= 1
        done = [b for b in s["burning"] if b["left"] <= 0]
        s["burning"] = [b for b in s["burning"] if b["left"] > 0]
        for b in done:
            self.consume(b)
        for t in caught:
            self.ignite(*t)
        if done or caught:
            self.changed()

    def consume(self, b):
        """What is left when something has burnt: ash, and for a house the walls."""
        s, day = self.state, self.state["day"]
        if b["what"] == "house":
            if b["id"] not in s["lost"]:
                s["lost"][b["id"]] = {"day": day, "wood": 0}
                self.event("fire", None, f"{b['name']} burnt down to the walls", b["id"], {"x": b["x"], "z": b["z"], "id": b["id"]})
                self.tell(self.living(), f"{b['name'][0].upper() + b['name'][1:]} burnt down to the walls.")
            return
        s["ash"][key(b["x"], b["z"])] = day
        s["cut"].pop(key(b["x"], b["z"]), None)
        if not b["id"]:
            return
        thing = next((t for t in s["structures"] if t["id"] == b["id"]), None)
        tree = self.land.at.get(b["id"])
        if thing:
            s["structures"].remove(thing)
        elif tree and tree["kind"] in TREES and s["felled"].get(b["id"]) != "gone":
            s["felled"][b["id"]] = "gone"
            s["fruit"].pop(b["id"], None)
        else:
            return
        self.event("fire", None, f"{b['name']} burnt to ash", None, {"x": b["x"], "z": b["z"], "id": b["id"]})
        self.witness(b["x"], b["z"], f"{b['name'][0].upper() + b['name'][1:]} burnt to ash")

    # ---- water and lava

    def flow(self):
        """An hour of water: it runs along channels that lie no higher, dries where nothing feeds it, and hardens lava."""
        s, land, ch = self.state, self.land, self.state["channels"]
        level = lambda k: land.elev[spot_of(k)[1]][spot_of(k)[0]]
        before = dict(ch)
        fed, line = {}, deque()
        for k in ch:
            x, z = spot_of(k)
            if any(0 <= x + i < land.w and 0 <= z + j < land.d and land.ground[z + j][x + i] == "w" and land.elev[z + j][x + i] >= level(k)
                   for i, j in NEAR):
                fed[k] = 1
                line.append(k)
        while line:
            k = line.popleft()
            x, z = spot_of(k)
            for i, j in NEAR:
                n = key(x + i, z + j)
                if n in ch and n not in fed and level(n) <= level(k):
                    fed[n] = fed[k] + 1
                    line.append(n)
        reached = max((fed[k] for k in fed if before[k]), default=0) + self.ph["flow"]
        for k in ch:
            ch[k] = fed[k] if k in fed and (before[k] or fed[k] <= reached) else before[k] if s["rained"] == s["day"] else 0
        for t in [t for t in self.lava if any(key(t[0] + i, t[1] + j) in ch and ch[key(t[0] + i, t[1] + j)] for i, j in NEAR)]:
            self.cool(t)
        for k in [k for k, d in s["cooled"].items() if s["day"] - d >= self.ph["cooled"]]:
            del s["cooled"][k]  # it breaks open again
        if {k: bool(v) for k, v in ch.items()} != {k: bool(v) for k, v in before.items()} or len(self.lava) != self.lava_was:
            self.changed()
        self.lava_was = len(self.lava)
        self.soak()

    lava_was = -1

    def soak(self):
        """Plots next to water are wet."""
        land = self.land
        for plot in self.state["plots"]:
            plot["wet"] = plot["wet"] or any(
                0 <= x + i < land.w and 0 <= z + j < land.d and land.ground[z + j][x + i] in "wv" for x, z in self.tiles_of(plot) for i, j in NEAR)

    def cool(self, tile):
        """Lava that meets water is stone, and some of it breaks off."""
        s, (x, z) = self.state, tile
        s["cooled"][key(x, z)] = s["day"]
        self.lava = [t for t in self.lava if t != tile]
        side = next(((x + i, z + j) for n in (1, 2, 3) for i in range(-n, n + 1) for j in range(-n, n + 1)
                     if self.land.free(x + i, z + j) and (x + i, z + j) not in self.lava), tile)
        for _ in range(2):
            s["things_made"] += 1
            s["items"].append({"id": s["things_made"], "kind": "stone", "hands": [], "x": side[0], "z": side[1],
                               "made": f"made where water met lava on day {s['day']}"})
        self.event("lava", None, "water met lava, and it turned to stone", None, {"x": x, "z": z})
        self.witness(x, z, "The lava hissed under the water and turned to stone")

    # ---- the end of an hour, and the night

    def stir(self):
        super().stir()
        if self.ph:
            self.flow()
            self.burn()
            self.breathe()

    def shelter_of(self, p):
        return next((b for b in self.state["structures"] if b["kind"] == "shelter" and self.spot(p) in self.tiles_of(b)), None)

    def closed(self, b):
        """Whether no air comes in from outside: nothing walkable leads out from under the roof."""
        seen = set(self.tiles_of(b))
        line = deque(seen)
        while line:
            x, z = line.popleft()
            for dx, dz in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                t = x + dx, z + dz
                if t not in seen and self.land.free(*t, True):
                    if len(seen) > 40:
                        return False
                    seen.add(t)
                    line.append(t)
        return True

    def air_of(self, p):
        """The air where someone is, from 0 to 10."""
        place = self.room(p) or (self.shelter_of(p) or {}).get("id")
        return self.state["air"].get(place, FULL)

    def breathe(self):
        """What water, smoke, heat and fire did to everyone in this hour."""
        s, air = self.state, self.state["air"]
        fires = {(b["x"], b["z"]) for b in s["structures"] if b["kind"] == "fire"}
        smoky = {b["id"] for b in s["burning"] if b["what"] == "house"} | {
            b["id"] for b in s["structures"] if b["kind"] == "shelter" and fires & set(self.tiles_of(b)) and self.closed(b)}
        for place in smoky | set(air):
            air[place] = max(0, air.get(place, FULL) - 4) if place in smoky else air[place] + 5
        s["air"] = {k: n for k, n in air.items() if n < FULL}
        hot = {(b["x"], b["z"]) for b in s["burning"]}
        for p in self.living():
            me = self.spot(p)
            carried = p["stage"] == "infant" and any(o is not p and o["stage"] != "infant" and steps(self.spot(o), me) <= 1 for o in self.living())
            if self.deep(p) and not carried:
                p["breath"] = round(p["breath"] - 20 / p["body"]["stamina"], 1) if self.awake(p) and s["phase"] == "day" else 0
                if p["breath"] <= 0:
                    p["breath"] = 0
                    self.tell([p], "The water closed over you.")
                    self.die(p, "drowning")
                    continue
                self.tell([p], self.in_water(p))
            else:
                p["breath"] = FULL
            if self.air_of(p) < 4:
                p["breath"] = self.air_of(p)
                self.hurt(p, 2, "smoke", "The smoke is so thick that you cough and cannot get your breath. Your chest hurts.")
            if p["alive"] and me in hot:
                self.hurt(p, 3, "fire", "The fire is on you. Your skin burns.")
            elif p["alive"] and self.land.ground[me[1]][me[0]] == "h":
                self.hurt(p, 1, "heat", "The rock burnt your feet through the soles.")

    def grow(self):
        if not self.ph:
            return super().grow()
        s = self.state
        for _ in range(3):
            self.burn(campfires=False)
        self.breathe_night()
        super().grow()
        s["ash"] = {k: d for k, d in s["ash"].items() if s["day"] - d < 2}  # new grass, a night sooner than on a cut meadow
        self.flow()
        self.changed()
        for p in self.living():
            self.heal(p, 3 if not p["hungry_days"] else 1)
            if self.room(p) in s["lost"]:
                p["stiff"] = p["stage"] != "infant"
                self.tell([p], "You slept between burnt walls, without a roof, and woke stiff and cold.")

    def breathe_night(self):
        for p in self.living():
            if self.deep(p):
                self.die(p, "drowning")

    # ---- work with earth, water and fire

    def able(self, p):
        now = super().able(p)
        if self.ph and not p["seat"] and p["stage"] != "infant":
            now["take"] = now["take"] or len(p["held"]) < self.hands(p) and bool(self.chests(p))
        return now

    async def do_work(self, p, target, how=""):
        said = f"{bare(str(how).replace('_', ' '))} {bare(str(target).replace('_', ' '))}"
        says = lambda words: re.search(rf"\b({words})", said)
        if self.ph and not self.room(p):
            if says("channel|ditch|trench|canal"):
                return self.dig_channel(p, said)
            if says("fill|draw") and says("bucket|water"):
                return self.fill(p)
            if says("pour|empty|put out|douse|quench|extinguish|beat") or says("water") and says("fire|flame|lava|burning"):
                return self.pour(p, said)
            house = self.burnt_near(p)
            if house and says("rebuild|repair|mend|build|roof|" + re.escape(bare(house["name"]))):
                return self.rebuild(p, house)
        return await super().do_work(p, target, how)

    def dig_channel(self, p, said):
        """Three paces of channel in one direction, beginning where someone stands."""
        way = next((d for d in sorted(DIRECTIONS, key=len, reverse=True) if re.search(rf"\b{d}", said)), None)
        if not way:
            return "A channel runs in one direction from where you stand, three paces for a piece of work. No direction was named."
        (x, z), (dx, dz), land, new = self.spot(p), DIRECTIONS[way], self.land, []
        for _ in range(12):
            if not (0 <= x < land.w and 0 <= z < land.d) or len(new) == 3:
                break
            if land.ground[z][x] not in "cvw":
                if (land.ground[z][x] not in "gdspa" or (x, z) in land.solid or (x, z) in land.rooms
                        or self.lies_on(x, z) or any(steps((x, z), b["door"]) <= 1 for b in land.buildings)):
                    break
                new.append((x, z))
            x, z = x + dx, z + dz
        if not new:
            return f"The ground to the {way} cannot be dug: rock, a floor or something that stands there is in the way."
        tired = self.spend(p, "farming", 1, "hoe")
        if tired:
            return tired
        for t in new:
            self.state["channels"][key(*t)] = 0
            self.state["ash"].pop(key(*t), None)
        self.changed()
        return self.did(p, "farming", "dig", f"dug {len(new)} paces of channel to the {way}", id="channel", tiles=[list(t) for t in new])

    def fill(self, p):
        bucket = self.gear(p, "bucket")
        if not bucket:
            return "You have no bucket on your belt."
        well = any(t["kind"] == "well" and self.near_thing(p, t) for t in self.land.things)
        if not well and not self.water_near(p):
            return "There is no water within your reach."
        bucket["full"] = True
        return self.did(p, None, "fill", "filled a bucket with water")

    def pour(self, p, said):
        me, bucket = self.spot(p), next((t for t in p["tools"] if t.get("full")), None)
        near = lambda tiles, n: min((t for t in tiles if steps(t, me) <= n), key=lambda t: steps(t, me), default=None)
        burning = [(b["x"], b["z"]) for b in self.state["burning"]]
        fire = near(burning, 3) or near([(b["x"], b["z"]) for b in self.state["structures"] if b["kind"] == "fire"], REACH)
        if not bucket:
            grass = near([(b["x"], b["z"]) for b in self.state["burning"] if b["what"] == "grass"], REACH)
            if not grass:
                return "You have no bucket of water" + (", and this fire is too big to beat out by hand." if fire else ".")
            tired = self.spend(p, "building", 1)
            if tired:
                return tired
            if self.rng.random() < .6:
                self.state["burning"] = [b for b in self.state["burning"] if (b["x"], b["z"]) != grass]
                self.changed()
                return self.did(p, None, "put out", f"beat out a patch of burning grass, {far(me, grass)}")
            return self.did(p, None, "put out", "beat at the burning grass, and it burns on")
        lava = near(self.lava, 3)
        plot = next((b for b in self.state["plots"] if self.near_thing(p, b)), None)
        at = lava if "lava" in said and lava else fire or lava or plot and (plot["x"], plot["z"]) or me
        tired = self.spend(p, None, .3)
        if tired:
            return tired
        bucket["full"] = False
        did = self.affect("water", *at, 1, p["name"])
        return self.did(p, None, "pour", f"poured out a bucket of water, {far(me, at)}" + (f"; {', '.join(dict.fromkeys(did))}" if did else ""),
                        at=list(at))

    def burnt_near(self, p):
        return next((b for b in self.land.buildings if b["id"] in self.state["lost"]
                     and b["x"] - 2 <= p["x"] <= b["x"] + b["w"] + 1 and b["z"] - 2 <= p["z"] <= b["z"] + b["d"] + 1), None)

    def rebuild(self, p, house):
        if not any(i["kind"] == "wood" for i, _ in self.at_hand(p)):
            return f"The roof and beds of {house['name']} are gone. To put them back takes wood, and there is none at hand."
        tired = self.spend(p, "building", 1)
        if tired:
            return tired
        self.use_up(p, ["wood"])
        lost, need = self.state["lost"][house["id"]], self.ph["rebuild"]
        lost["wood"] += 1
        if lost["wood"] < need:
            return self.did(p, "building", "rebuild", f"put a load of wood into the roof of {house['name']}; {need - lost['wood']} more will close it")
        del self.state["lost"][house["id"]]
        self.changed()
        return self.did(p, "building", "rebuild", f"closed the roof of {house['name']}; it is a house again", id=house["id"])

    def spend(self, p, skill, pieces, tool=None):
        if skill:
            return super().spend(p, skill, pieces, tool)
        if self.left(p) + .01 < pieces:
            return "You are too tired for that this hour."
        p["worked"] = round(p["worked"] + pieces, 2)
        return None

    def water_near(self, p, n=REACH):
        """As before, and also "channel"."""
        near = super().water_near(p, n)
        if near or not self.ph:
            return near
        land = self.land
        return "channel" if any(0 <= p["x"] + i < land.w and 0 <= p["z"] + j < land.d and land.ground[p["z"] + j][p["x"] + i] == "v"
                                for i in range(-n, n + 1) for j in range(-n, n + 1)) else None

    def fish(self, p):
        return "Nothing lives in the channel." if self.water_near(p) == "channel" else super().fish(p)

    # ---- what someone feels and sees of it

    def in_water(self, p):
        b = p["breath"]
        return ("You are swimming; the water is deeper than you are tall. " + (
            "You swim easily." if b > 7 else "Your arms are growing heavy." if b > 3.5 else
            "The water keeps closing over your mouth; your chest burns and your arms hardly move."))

    def feels(self, p):
        x, z, land, lines = p["x"], p["z"], self.land, []
        h = p["health"]
        if h < 8:
            lines.append("You are bruised, and it aches when you move." if h >= 5 else
                         "You are badly hurt. Every step is pain." if h >= 2 else "You are so badly hurt that the world goes dark at the edges.")
        if self.burden(p) > .5:
            lines.append("What you carry is heavy, and you walk slower for it.")
        if self.deep(p):
            lines.append(self.in_water(p))
        elif self.water_at(x, z) and not self.over_water(p):
            lines.append("You stand in water to the knees." if self.water_at(x, z) < .3 * p["body"]["height_cm"] / 100 else "You stand in water to the waist.")
        air = self.air_of(p)
        if air < FULL:
            lines.append("Smoke fills this place; your eyes run and every breath hurts." if air < 4 else "There is smoke in the air in here.")
        if self.room(p):
            if any(b["id"] == self.room(p) for b in self.state["burning"]):
                lines.append("The house is burning around you.")
            elif self.room(p) in self.state["lost"]:
                lines.append("Only burnt walls are left of this house. It has no roof and no beds.")
            return lines
        if land.ground[z][x] == "h":
            lines.append("The rock under you is so hot that it burns through your soles.")
        edges = {}
        for name, (dx, dz) in DIRECTIONS.items():
            t = x + dx, z + dz
            if not (0 <= t[0] < land.w and 0 <= t[1] < land.d) or t in land.rooms:
                continue
            drop = self.drop_to((x, z), t)
            if drop > land.climb:
                edges.setdefault(f"the ground ends in a drop of {drop} paces" + (", with deep water below" if self.water_at(*t) > 1 else ""), []).append(name)
            elif land.ground[t[1]][t[0]] == "w" and not self.water_at(x, z):
                edges.setdefault("deep water begins" if self.deep(p, t) else "shallow water begins", []).append(name)
            elif land.ground[t[1]][t[0]] == "l":
                edges.setdefault("lava glows, a step away", []).append(name)
        lines += [f"Next to you, {' and '.join(names[:3])}, {what}." for what, names in edges.items()]
        me, eyes = (x, z), self.eyes(p)
        lava = min(self.lava, key=lambda t: steps(t, me), default=None)
        if lava and steps(lava, me) <= eyes:
            lines.append(f"Lava glows in the rock, {far(me, lava)}. " + ("Its heat is hard to bear." if steps(lava, me) <= 3 else "You feel its warmth on your face."))
        fires = sorted((b for b in self.state["burning"] if steps((b["x"], b["z"]), me) <= eyes), key=lambda b: steps((b["x"], b["z"]), me))
        if fires:
            names = list(dict.fromkeys(b["name"] for b in fires))[:4]
            lines.append(f"Fire: {', '.join(names)} {'is' if len(names) == 1 else 'are'} burning, the nearest flames {far(me, (fires[0]['x'], fires[0]['z']))}.")
        return lines

    def around(self, p, room=10):
        lines = super().around(p, room)
        if not self.ph or not p["alive"]:
            return lines
        if any(t.get("full") for t in p["tools"]):
            lines.append("The bucket on your belt is full of water.")
        return lines[:1] + self.feels(p) + lines[1:]

    def close(self, p, t):
        said = super().close(p, t)
        if self.ph and "temperament" in t and t["health"] < 8:
            said += " Bruised." if t["health"] >= 5 else " Badly hurt."
        if self.ph and t.get("kind") == "chest" and t in self.state["structures"]:
            said += " Empty, it can be lifted." if not t["holds"] else " It is too heavy to lift with what is in it."
        return said

    async def do_look(self, p, at=""):
        said = await super().do_look(p, at)
        wanted = bare(at)
        if not self.ph or not said.startswith("You see no"):
            return said
        if re.search("lava|burning rock", wanted):
            t = min(self.lava, key=lambda t: steps(t, self.spot(p)), default=None)
            if t and steps(t, self.spot(p)) <= self.eyes(p):
                return f"Lava, {far(self.spot(p), t)}. It is melted rock and glows. What falls in is gone. Water turns it to stone."
        if re.search("water|sea|pond|channel", wanted):
            t = self.nearest_ground(p, "wv")
            if t:
                return f"Water, {far(self.spot(p), t)}. It is {'deeper than you are tall' if self.deep(p, t) else 'shallow there'}. It runs into any channel that lies no higher."
        if re.search("fire|flame|smoke|ash", wanted):
            lines = [line for line in self.feels(p) if line.startswith("Fire:")]
            return lines[0] + " Water and rain put it out." if lines else said
        return said

    def lessons(self):
        return super().lessons() + ([("harm", "Deep water, high edges, fire and lava can hurt, and can kill.", [])] if self.ph else [])

    def facts_grown(self, p):
        return super().facts_grown(p) + ([
            "- Everything has a weight. Whoever carries much walks slower; a chest with things in it cannot be lifted. Walking uphill takes longer.",
            "- A fall from a high edge hurts, and from a very high one kills. Food and sleep mend a hurt body.",
            "- Near the shore water can be waded. Further out it has to be swum, and swimming takes strength, more of it with a load. "
            "Whoever has none left in deep water drowns.",
            "- Water runs into channels dug into the ground, never uphill, and a plot next to water stays wet. A bucket on the belt can be "
            "filled and poured out.",
            "- Fire can pass to dry grass, trees and wooden things next to it, and to wooden houses. Water and rain put it out. Grass comes "
            "back sooner on ash. In a closed place a fire makes the air bad to breathe.",
            "- Lava kills whoever steps into it. Where water meets it, it turns to stone.",
        ] if self.ph else [])
