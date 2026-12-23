"""The land: a square of tiles made from the board, and what bodies do on it.

Land is the ground, the buildings and the things that never move; the same board always gives the same land.
Bodies is the part of the World that has to do with where people are: walking, seeing, hearing, food, graves.
One tile is one step. x grows east, z grows south."""
import heapq
import math
import random
import re

from .growth import WORDS, old

DIRECTIONS = {"north": (0, -1), "northeast": (1, -1), "east": (1, 0), "southeast": (1, 1),
              "south": (0, 1), "southwest": (-1, 1), "west": (-1, 0), "northwest": (-1, -1)}
SOLID = {"computer", "kitchen", "table", "tree", "fruit_tree", "well", "shrine", "sign", "crate", "lamp",
         "post", "bell"}
GROUND = {"g": "grass", "p": "a path", "w": "water", "s": "sand", "r": "rock", "f": "a field", "t": "a floor",
          "d": "dark forest", "c": "a dry channel", "v": "a channel with water in it", "a": "ash", "h": "hot rock", "l": "lava"}
FOOD = {"apple", "berries", "bread"}
PLOTS = [(dx, dz) for dz in range(-4, 5, 2) for dx in range(-6, 7, 2)]  # where the graves of a graveyard lie
OPEN = "land"  # the id of the place someone is in when they are in no building
REACH = 2      # how far a hand reaches
WORN = 6       # footsteps that turn a tile into a path
ANY = object()


def steps(a, b):
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]))


def way_word(a, b):
    """The compass direction from a to b."""
    angle = math.atan2(b[0] - a[0], a[1] - b[1])  # 0 is north, clockwise
    return list(DIRECTIONS)[round(angle / (math.pi / 4)) % 8]


def far(a, b):
    n = steps(a, b)
    if n <= 1:
        return "next to you"
    return f"{n} paces {way_word(a, b)}" if n <= 20 else f"about {round(n / 5) * 5} paces {way_word(a, b)}"


def bare(text):
    said = re.sub(r"\s*\(.*", "", " ".join(str(text).lower().split()))  # "Bel (2 paces west)" is Bel
    return re.sub(r"^(to |at |the |a |an |my |your )+", "", said).strip(" .")


def single(words):
    """apples: apple; berries: berry; dead trees: dead tree."""
    return re.sub(r"ies$", "y", words) if words.endswith("ies") else re.sub(r"(?<=[^s])s$", "", words)


def alike(wanted, kind):
    """apple, apples, an apple; berry, berries; raw fish and fish; food is anything edible."""
    wanted = single(bare(wanted))
    if wanted in ("food", "fruit", "meal"):
        return kind in FOOD
    kind = single(kind)
    return wanted == kind or len(wanted) > 2 and (wanted in kind.split() or kind in map(single, wanted.split()))


class Land:
    def __init__(self, board):
        spec = board.get("land", {})
        self.w = self.d = n = spec.get("size", 96)
        self.sight, self.hearing = spec.get("sight", 14), spec.get("hearing", 10)
        self.walk, self.carry = spec.get("walk_per_hour", 40), spec.get("carry", 2)
        self.rng, self.lore = random.Random(spec.get("seed", 1)), board.get("lore", {})
        self.centre = (n // 2, n // 2 + 8)
        self.ground = [["g"] * n for _ in range(n)]
        self.elev = [[1] * n for _ in range(n)]
        self.buildings, self.things, self.landmarks = [], [], []
        self.rooms, self.walls, self.solid = {}, set(), set()
        self.rubble = None
        self.hot, self.climb, self.depth = set(), None, None  # burning tiles, how high a step may be, water: physics.py
        self.ring = None  # x, z and radius of the ring of posts
        self.kitchen, self.plots, self.spawn = None, [], (self.centre[0], self.centre[1] + 2)
        features = spec.get("features", [])
        self.shape_ground([f for f in features if f["kind"] == "hill"])
        for f in features:
            getattr(self, "make_" + f["kind"])(f)
        spare = [(n // 2 + dx, n // 2 + dz) for dx, dz in ((0, -2), (-15, -10), (0, 18), (16, -2), (-16, 14), (17, 14))]
        for p in board["places"]:
            if p.get("sealed"):  # not on the land until someone opens it: gifts.py
                continue
            x, z = spec.get("at", {}).get(p["id"]) or spare.pop(0)
            self.build(p, x, z)
        for f in features:  # after the buildings, so that no tree stands in a doorway
            if f["kind"] == "forest":
                self.scatter("tree", "tree", f["x"], f["z"], f["radius"], f.get("trees", 40))
        self.scatter("tree", "tree", *self.centre, n // 2, spec.get("trees", 70), clear=22)
        self.at = {t["id"]: t for t in self.things}
        self.trodden = {f"{x},{z}": 30 for z in range(n) for x in range(n) if self.ground[z][x] == "p"}
        self.natural = [["g" if g == "p" else g for g in row] for row in self.ground]

    # ---- making it

    def noise(self, step):
        n = self.w // step + 2
        dots = [[self.rng.random() for _ in range(n)] for _ in range(n)]

        def value(x, z):
            i, j, u, v = x // step, z // step, x % step / step, z % step / step
            top = dots[j][i] * (1 - u) + dots[j][i + 1] * u
            return top * (1 - v) + (dots[j + 1][i] * (1 - u) + dots[j + 1][i + 1] * u) * v
        return value

    def shape_ground(self, hills):
        rough, shore = self.noise(12), self.noise(8)
        for z in range(self.d):
            for x in range(self.w):
                edge = min(x, z, self.w - 1 - x, self.d - 1 - z) - 3 * shore(x, z)
                if edge < 1.5:  # the land is an island
                    self.ground[z][x], self.elev[z][x] = "w", 0
                    continue
                if edge < 3.5:
                    self.ground[z][x] = "s"
                    continue
                high = 1 + (rough(x, z) > 0.6 and steps((x, z), self.centre) > 24)
                for h in hills:
                    slope = 1 - math.dist((x, z), (h["x"], h["z"])) / h["radius"]
                    high = max(high, 1 + round((h.get("height", 6) - 1) * slope))
                    if high >= 4:
                        self.ground[z][x] = "r"
                self.elev[z][x] = high

    def tiles(self, x, z, radius):
        for dz in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                if dx * dx + dz * dz <= radius * radius + 1 and 0 <= x + dx < self.w and 0 <= z + dz < self.d:
                    yield x + dx, z + dz

    def thing(self, kind, x, z, name, **more):
        number = 1 + sum(t["kind"] == kind for t in self.things)
        made = {"id": more.pop("id", None) or f"{kind.replace('_', '-')}-{number}", "kind": kind, "x": x, "z": z,
                "name": name, **more}
        self.things.append(made)
        if kind in SOLID:
            self.solid.add((x, z))
        return made

    def landmark(self, f, radius, reach, room=None):
        self.landmarks.append({"id": f.get("id") or f["kind"], "name": f["name"], "x": f["x"], "z": f["z"],
                               "radius": radius, "reach": reach, "room": room, "known": f.get("known", False)})

    def scatter(self, kind, name, x, z, radius, count, clear=0, **more):
        """Things on free ground, never two side by side, so that a person can always walk between them."""
        spots = [t for t in self.tiles(x, z, radius) if self.ground[t[1]][t[0]] in "gd" and steps(t, (x, z)) >= clear]
        self.rng.shuffle(spots)
        marks = [(m["x"], m["z"]) for m in self.landmarks if m["id"] != more.get("near")]
        more.pop("near", None)
        for t in spots:
            if count <= 0:
                break
            if any(steps(t, s) < 2 for s in self.solid | self.walls) or any(steps(t, m) < 3 for m in marks):
                continue
            self.thing(kind, *t, name, **more)
            count -= 1

    def make_hill(self, f):
        self.landmark(f, f["radius"] // 2, 1)

    def make_forest(self, f):
        for x, z in self.tiles(f["x"], f["z"], f["radius"]):
            if self.ground[z][x] == "g":
                self.ground[z][x] = "d"
        if f.get("name"):
            self.landmark(f, f["radius"], f["radius"] - 1)

    def make_orchard(self, f):
        self.landmark(f, f["radius"], 2)
        self.scatter("fruit_tree", f.get("tree", "apple tree"), f["x"], f["z"], f["radius"], f.get("trees", 8),
                     near=f.get("id", f["kind"]), fruit=f.get("fruit", "apple"), most=f.get("most", 3),
                     regrow=f.get("regrow", 0.5), **({"variety": "bush"} if f.get("bush") else {}))

    def make_pond(self, f):
        for x, z in self.tiles(f["x"], f["z"], f["radius"] + 1):
            self.ground[z][x], self.elev[z][x] = "s", 1
        for x, z in self.tiles(f["x"], f["z"], f["radius"]):
            self.ground[z][x], self.elev[z][x] = "w", 0
        self.landmark(f, f["radius"], f["radius"] + 1)

    def make_vent(self, f):
        """A hill of rock with lava in its open top."""
        top, r = f.get("height", 5), f["radius"]
        for x, z in self.tiles(f["x"], f["z"], r):
            if self.ground[z][x] == "w":
                continue
            n = math.dist((x, z), (f["x"], f["z"]))
            self.ground[z][x] = "l" if n <= 1.1 else "h" if n <= 2.9 else "r"
            self.elev[z][x] = top - 1 if n <= 1.1 else max(1, min(top, round(1 + (top - 1) * (r - n) / (r - 3))))
        self.landmark(f, r, r - 1)

    def make_cliff(self, f):
        """A piece of coast that rises inland to a rim and falls straight into the sea."""
        top, r = f.get("height", 7), f["radius"]
        shore = [(x, z) for x, z in self.tiles(f["x"], f["z"], r + 4) if self.ground[z][x] == "w"]
        for x, z in self.tiles(f["x"], f["z"], r):
            if self.ground[z][x] == "w" or not shore:
                continue
            back = min(steps((x, z), t) for t in shore)
            high = min(top - max(0, back - 2), 1 + round(r - math.dist((x, z), (f["x"], f["z"]))))
            self.ground[z][x] = "r" if high >= 4 else "g"
            self.elev[z][x] = max(1, self.elev[z][x], high)
        self.landmark(f, r, r - 1)

    def make_graveyard(self, f):
        self.landmark(f, 7, 1)
        self.plots = [(f["x"] + dx, f["z"] + dz) for dx, dz in PLOTS]

    def make_shrine(self, f):
        self.landmark(f, 1, 1)
        self.thing("shrine", f["x"], f["z"], f["name"], text=f.get("text") or self.lore.get("shrine", ""))

    def make_well(self, f):
        self.landmark(f, 1, 1)
        self.thing("well", f["x"], f["z"], f["name"])

    def make_bell(self, f):
        self.landmark(f, 1, 1)
        self.thing("bell", f["x"], f["z"], f["name"], id="bell", text=self.lore.get("bell", ""))

    def make_posts(self, f):
        """A ring of posts around the settlement. Nothing stops anyone between them."""
        self.ring = f["x"], f["z"], f["radius"]
        count = round(2 * math.pi * f["radius"] / f.get("apart", 7))
        for i in range(count):
            turn = 2 * math.pi * i / count
            x, z = round(f["x"] + f["radius"] * math.sin(turn)), round(f["z"] - f["radius"] * math.cos(turn))
            if self.ground[z][x] != "w":
                self.thing("post", x, z, "an old post")

    def make_rockfall(self, f):
        """Good ground under rubble. The world counts the loads that are left."""
        self.landmark(f, f["radius"], f["radius"] - 1)
        self.rubble = {"loads": f.get("loads", 400), "tiles": list(self.tiles(f["x"], f["z"], f["radius"]))}
        self.thing("rockfall", f["x"], f["z"], f["name"], id="rockfall")

    def show(self, feet, loads):
        """The ground as it is now: worn where feet go, buried where rubble lies. True when it changed."""
        ground = [row[:] for row in self.natural]
        for spot, n in feet.items():
            x, z = map(int, spot.split(","))
            if n >= WORN and ground[z][x] in "gds":
                ground[z][x] = "p"
        if self.rubble:
            tiles = self.rubble["tiles"]
            for x, z in tiles[:math.ceil(len(tiles) * loads / self.rubble["loads"])]:
                ground[z][x] = "r"
        changed, self.ground = ground != self.ground, ground
        return changed

    def build(self, place, x, z):
        """A house with beds, a hall with desks and a kitchen, or a ruin; the door faces the middle of the settlement."""
        ruin, desks = place.get("style") == "ruin", place.get("computers", 0)
        hall = desks > 0 and not ruin
        w, d = (max(13, 3 * desks + 6), 9) if hall else (9, 7)
        x0, z0 = x - w // 2, z - d // 2
        dx, dz = self.centre[0] - x, self.centre[1] - z
        door = ((x0 + w - 1 if dx > 0 else x0), z) if abs(dx) > abs(dz) else (x, (z0 + d - 1 if dz > 0 else z0))
        level = max(1, self.elev[z][x])
        for i in range(x0 - 1, x0 + w + 1):
            for j in range(z0 - 1, z0 + d + 1):
                self.elev[j][i] = level
                if x0 <= i < x0 + w and z0 <= j < z0 + d:
                    self.ground[j][i], self.rooms[i, j] = "t", place["id"]
                    if (i in (x0, x0 + w - 1) or j in (z0, z0 + d - 1)) and (i, j) != door:
                        self.walls.add((i, j))
                elif self.ground[j][i] in "ws":
                    self.ground[j][i] = "g"
        self.buildings.append({"id": place["id"], "name": place["name"], "x": x0, "z": z0, "w": w, "d": d,
                               "h": 3 if ruin else 4, "door": list(door),
                               "style": place.get("style") or ("stone" if hall else "wood")})
        self.landmark({"id": place["id"], "name": place["name"], "x": x, "z": z, "known": not place.get("hidden")},
                      w // 2, 2, room=place["id"])
        for i in range(desks):
            number = 1 + sum(t["kind"] == "computer" for t in self.things)
            cx = x0 + 2 + 3 * i
            self.thing("computer", cx, z0 + 1, f"computer-{number}", place=place["id"], seat=[cx, z0 + 2])
        if hall:
            self.kitchen = self.thing("kitchen", x0 + w - 2, z0 + 2, "the kitchen", id="kitchen", place=place["id"])
            self.landmark({"id": "kitchen", "name": "the kitchen", "x": x0 + w - 2, "z": z0 + 2, "known": True},
                          1, 1, room=place["id"])
            self.thing("table", x0 + w - 4, z0 + 5, "table", place=place["id"])
            self.thing("bench", x0 + w - 5, z0 + 5, "bench", place=place["id"])
        elif ruin:
            self.thing("crate", x0 + w - 2, z0 + 1, "crate", place=place["id"])
            if self.lore.get("ruin"):
                self.thing("sign", x0 + w - 2, z0 + d - 2, "the inner wall", place=place["id"], text=self.lore["ruin"])
        else:
            for j in (z0 + 1, z0 + d - 2):
                for i in range(x0 + 1, x0 + w - 1, 2):
                    self.thing("bed", i, j, "bed", place=place["id"])
        if not ruin:
            out = (door[0] + (door[0] == x0 + w - 1) - (door[0] == x0), door[1]) if abs(dx) > abs(dz) else \
                (door[0], door[1] + (1 if dz > 0 else -1))
            for i, j in self.way(out, self.centre, 0) or []:
                if self.ground[j][i] in "gd":
                    self.ground[j][i] = "p"

    # ---- moving over it

    def called(self, x, z):
        """What the ground of a tile is called. The water at the edge of the land is the sea."""
        inland = any(m["id"] == "pond" and steps((x, z), (m["x"], m["z"])) <= m["radius"] + 1 for m in self.landmarks)
        return "the sea" if self.ground[z][x] == "w" and not inland else GROUND[self.ground[z][x]]

    def free(self, x, z, wet=False):
        return (0 <= x < self.w and 0 <= z < self.d and (wet or self.ground[z][x] != "w") and self.ground[z][x] != "l"
                and (x, z) not in self.hot and (x, z) not in self.walls and (x, z) not in self.solid)

    def way(self, start, target, reach=0, room=ANY, taken=(), wet=False):
        """The shortest walk from start to a free tile within reach of target, both ends included; None without one."""
        start, target = tuple(start), tuple(target)
        cost, back, heap, order = {start: 0}, {}, [(0, 0, start)], 0
        while heap:
            _, _, t = heapq.heappop(heap)
            if steps(t, target) <= reach and (room is ANY or self.rooms.get(t) == room) and t not in taken:
                path = [t]
                while t in back:
                    t = back[t]
                    path.append(t)
                return path[::-1]
            for dx, dz in DIRECTIONS.values():
                n = (t[0] + dx, t[1] + dz)
                if not self.free(*n, wet) or dx and dz and not (self.free(t[0] + dx, t[1], wet) and self.free(t[0], t[1] + dz, wet)):
                    continue
                rise = self.elev[n[1]][n[0]] - self.elev[t[1]][t[0]] if self.climb else 0
                if self.climb and abs(rise) > self.climb:
                    continue
                price = cost[t] + (1.01 if dx and dz else 1) + max(0, rise) + 3 * (wet == 2 and self.ground[n[1]][n[0]] == "w")
                if price < cost.get(n, 1e9):
                    cost[n], back[n], order = price, t, order + 1
                    heapq.heappush(heap, (price + max(0, steps(n, target) - reach), order, n))
        return None

    def public(self, graves=()):
        return {"size": [self.w, self.d], "ground": ["".join(row) for row in self.ground], "elev": self.elev,
                "buildings": self.buildings, "things": self.things + list(graves), "spawn": list(self.spawn),
                "landmarks": self.landmarks, **({"depth": self.depth} if self.depth else {})}


class Bodies:
    """What the World does with people who have a body. It uses the World's state, tell and event."""

    def settle(self):
        """Gives a new world, or one saved before it had a land, everything that lies on the land."""
        s = self.state
        s.setdefault("items", [])
        s.setdefault("graves", [])
        s.setdefault("things_made", 0)
        s.setdefault("marks", {})  # what people cut into things: thing id -> lines
        s.setdefault("feet", dict(self.land.trodden))
        s.setdefault("rubble", self.land.rubble["loads"] if self.land.rubble else 0)
        s.setdefault("land_version", 1)  # goes up whenever the ground changes
        self.land.show(s["feet"], s["rubble"])
        fruit = s.setdefault("fruit", {})
        for t in self.land.things:
            if t["kind"] == "fruit_tree":
                fruit.setdefault(t["id"], t["most"])
        for b in self.land.buildings:
            mine = [t["id"] for t in self.land.things if t["kind"] == "computer" and t["place"] == b["id"]]
            if not any(pl["id"] == b["id"] for pl in s["places"]):
                s["places"].append({"id": b["id"], "name": b["name"], "computers": mine})
            for c in mine:
                s["seats"].setdefault(c, None)
        if not any(pl["id"] == OPEN for pl in s["places"]):
            s["places"].append({"id": OPEN, "name": "the open land", "computers": []})
        for p in s["people"].values():
            if "x" not in p:
                self.embody(p)
            if not p["alive"] and not any(g["who"] == p["name"] for g in s["graves"]):
                self.set_stone(p)  # those who died before the world had a land, or before it began

    def embody(self, p):
        used = {o.get("bed") for o in self.living()}
        beds = [t for t in self.land.things if t["kind"] == "bed" and t["place"] == p["group"]]
        bed = next((t for t in beds if t["id"] not in used), None)
        home = next(m for m in self.land.landmarks if m["id"] == p["group"])
        x, z = (bed["x"], bed["z"]) if bed else (home["x"], home["z"])
        p.update(x=x, z=z, doing="standing", path=[], moved=0, carrying=[], held=[], rang=None, stride=0, bound=None, place=p["group"],
                 bed=bed and bed["id"], known=[m["id"] for m in self.land.landmarks if m["known"]])

    # ---- where things are

    def spot(self, p):
        return p["x"], p["z"]

    def room(self, t):
        return self.land.rooms.get((t["x"], t["z"]))

    def within(self, p, t, n):
        """t is at most n steps from p and no wall is between them."""
        return steps(self.spot(p), (t["x"], t["z"])) <= n and self.room(p) == self.room(t)

    def hears(self, p, x, z):
        room = self.land.rooms.get((x, z))
        return steps(self.spot(p), (x, z)) <= self.land.hearing or room is not None and room == self.room(p)

    def here(self, person):
        """Those close enough to hear each other."""
        return [p for p in self.living() if p is not person and self.hears(p, person["x"], person["z"])]

    def visitor_near(self, p):
        v = self.visitor
        return v["present"] and self.hears(p, round(v["x"]), round(v["z"]))

    def mark(self, id):
        return next((m for m in self.land.landmarks if m["id"] == id), None)

    def in_kitchen(self, p):
        return bool(self.land.kitchen) and self.within(p, self.land.kitchen, REACH)

    def desks(self, p):
        """The computers someone stands next to."""
        return [t["id"] for t in self.land.things if t["kind"] == "computer" and self.within(p, t, 1)]

    def reachable(self, p):
        """What a hand can take from where someone stands: (kind, where it comes from)."""
        found = [(i["kind"], i) for i in self.state["items"] if self.within(p, i, REACH)]
        found += [(t["fruit"], t) for t in self.land.things if t["kind"] == "fruit_tree"
                  and self.state["fruit"].get(t["id"], 0) > 0 and self.within(p, t, REACH)]
        if self.buys(p):
            found.append(("bread", self.land.kitchen))
        return found

    def at_rubble(self, p):
        heap = self.land.at.get("rockfall")
        return bool(heap) and self.state["rubble"] > 0 and self.within(p, heap, self.mark("rockfall")["radius"])

    def beside(self, p):
        """The things next to someone that words can be cut into."""
        return [t for t in self.land.things + self.state["graves"]
                if t["kind"] not in ("bed", "tree", "fruit_tree", "computer") and self.within(p, t, 1)]

    def able(self, p):
        """Which of the bodily actions are open to someone right now."""
        near = [o for o in self.living() if o is not p and self.within(p, o, 3)]
        return {
            "go": p["stride"] < self.legs(p),
            "take": self.at_rubble(p) or len(p["held"]) < self.hands(p) and bool(self.reachable(p)),
            "drop": bool(p["carrying"]),
            "give": bool(p["carrying"]) and bool(near),
            "inscribe": bool(self.beside(p)),
            "ring": p["rang"] != list(self.now()) and any(t["kind"] == "bell" for t in self.beside(p)),
            "eat": not p["ate_today"] and (any(k in FOOD for k in p["carrying"])
                                           or self.buys(p)),
            "sit": not p["seat"] and any(not self.state["seats"].get(c) for c in self.desks(p)),
        }

    def posture(self, p):
        if not p["alive"]:
            return "dead"
        if self.state["phase"] == "night" or not self.awake(p):
            return "sleeping"
        return "sitting" if p["seat"] else "walking" if p["bound"] else p["doing"]

    def distance(self, p, id):
        return far(self.spot(p), (self.land.at[id]["x"], self.land.at[id]["z"]))

    # ---- what someone sees

    def where(self, p):
        if self.room(p):
            return "in " + self.mark(self.room(p))["name"]
        known = [self.mark(k) for k in p["known"] if self.mark(k)]
        for m in known:
            if not m["room"] and steps(self.spot(p), (m["x"], m["z"])) <= m["radius"] + 1:
                return "at " + m["name"]
        if not known:
            return "in the open"
        m = min(known, key=lambda m: steps(self.spot(p), (m["x"], m["z"])))
        n = steps(self.spot(p), (m["x"], m["z"]))
        return f"in the open, {n} pace{'s' * (n != 1)} {way_word((m['x'], m['z']), self.spot(p))} of {m['name']}"

    def label(self, p, t):
        kind, close = t["kind"], steps(self.spot(p), (t["x"], t["z"])) <= 4
        if kind == "computer":
            who = self.state["seats"].get(t["id"])
            return f"{t['id']} ({who + ' sits there' if who and who != p['name'] else 'you sit there' if who else 'free'})"
        if kind == "kitchen":
            return f"the kitchen (a meal costs {self.board['economy']['meal_price']} credits)"
        if kind == "fruit_tree":
            n = self.state["fruit"].get(t["id"], 0)
            many = t["fruit"] if t["fruit"].endswith("s") or n == 1 else t["fruit"] + "s"
            return f"{t['name']} with {n} {many}" if n else f"{t['name']} without fruit"
        if kind == "rockfall":
            return f"{t['name']} ({self.state['rubble']} loads of rubble lie on good ground)" if self.state["rubble"] else None
        if kind in ("shrine", "grave", "sign", "post", "bell"):
            written = [t["text"]] if t.get("text") else []
            written += [m["text"] for m in self.state["marks"].get(t["id"], [])][-2:]
            return t["name"] + (f', on which is written: "{" / ".join(written)}"' if close and written else "")
        if kind == "bed":
            return "your bed" if t["id"] == p["bed"] else None
        return t["name"] if kind == "well" else None

    def seen(self, p):
        """The people, things and loose items in sight, nearest first: (steps, words, what it is)."""
        me, found = self.spot(p), []
        for t in self.land.things + self.state["graves"] + self.state["items"]:
            n = steps(me, (t["x"], t["z"]))
            if n <= self.eyes(p) and self.room(t) in (None, self.room(p)):
                words = t["kind"] + " on the ground" if "name" not in t else self.label(p, t)
                if words:
                    found.append((n, words, t))
        return sorted(found, key=lambda f: f[0])

    def around(self, p, room=10):
        """The facts of a place, line by line."""
        me = self.spot(p)
        lines = [f"You are {self.where(p)}" + (f", sitting at {p['seat']}." if p["seat"] else ".")]
        if p["bound"]:
            lines.append(f"You are on your way to {p['bound']['name']}, {far(me, (p['bound']['x'], p['bound']['z']))}. "
                         "You will still be walking in the next hour.")
        others = sorted((o for o in self.living() if o is not p and steps(me, self.spot(o)) <= self.eyes(p)),
                        key=lambda o: steps(me, self.spot(o)))
        small = lambda o: WORDS[o["stage"]] + ", " if o["stage"] in ("infant", "child", "elder") else ""
        lines.append("People in sight: " + (", ".join(
            f"{o['name']} ({small(o)}{'asleep, ' if not self.awake(o) else 'at ' + o['seat'] + ', ' if o['seat'] else ''}"
            f"{far(me, self.spot(o))})" for o in others) or "nobody") + ".")
        if self.visitor["present"]:
            v = round(self.visitor["x"]), round(self.visitor["z"])
            if steps(me, v) <= self.eyes(p):
                lines.append(f"A visitor from outside {self.state['name']} stands {far(me, v)}.")
        told = {}
        for n, words, t in self.seen(p):
            told.setdefault(words, []).append(far(me, (t["x"], t["z"])))
        if told:
            lines.append("Things in sight: " + "; ".join(
                words + ", " + at[0] + (f" (and {len(at) - 1} more)" if len(at) > 1 else "")
                for words, at in list(told.items())[:room]) + ".")
        lines.append("You carry: " + (", ".join(p["carrying"]) or "nothing") + ".")
        here = self.room(p)
        known = [m for m in map(self.mark, p["known"]) if m and m["id"] != here]
        if known:
            lines.append("Places you know: " + "; ".join(f"{m['name']}, {far(me, (m['x'], m['z']))}" for m in known) + ".")
        return lines

    def terrain(self, p):
        if self.room(p):
            return []
        x, z, land = p["x"], p["z"], self.land
        words = []
        for name in ("north", "east", "south", "west"):
            dx, dz = DIRECTIONS[name]
            i, j = (max(0, min(land.w - 1, x + dx * 8)), max(0, min(land.d - 1, z + dz * 8)))
            rise = land.elev[j][i] - land.elev[z][x]
            words.append(f"{name}, {'a building' if (i, j) in land.rooms else land.called(i, j)}"
                         + (", higher" if rise > 1 else ""))
        return [f"You stand on {GROUND[land.ground[z][x]]}. Eight paces away: " + "; ".join(words) + "."]

    def notice(self, p, path):
        """Adds to what someone knows the places they can see from a walk. From high ground they see far."""
        lines = []
        for m in self.land.landmarks:
            if m["id"] in p["known"]:
                continue
            for x, z in path:
                sight = self.eyes(p) * (4 if self.land.elev[z][x] >= 5 else 1)
                if steps((x, z), (m["x"], m["z"])) <= sight + (0 if m["room"] else m["radius"] // 2):
                    p["known"].append(m["id"])
                    lines.append(f"You saw {m['name']} for the first time, {far(self.spot(p), (m['x'], m['z']))}.")
                    break
        for line in lines:
            self.tell([p], line)
        return lines

    # ---- walking

    def stand(self, p, x, z, path=None):
        """Puts someone on a tile, by the given walk."""
        p["path"] = [list(t) for t in path or [(x, z)]]
        p["x"], p["z"], p["doing"], p["moved"] = x, z, "standing", p["moved"] + 1
        p["place"] = self.land.rooms.get((x, z), OPEN)

    def aim(self, p, wanted, count=None):
        """What someone means by a place, a person, a thing or a direction; words when they mean nothing here."""
        me, wanted = self.spot(p), bare(wanted)
        flat = re.fullmatch(r"(north|south|east|west)?[ -]?(north|south|east|west)?(?:wards?)?(?:[ ,]+(\d+))?(?: (?:steps?|paces?))?", wanted)
        heading = flat and (flat[1] or "") + (flat[2] or "")
        if heading in DIRECTIONS:
            try:
                n = max(1, min(int(count or flat[3] or 20), 2 * self.land.w))
            except (TypeError, ValueError):
                n = 20
            dx, dz = DIRECTIONS[heading]
            straight = self.plunge(p, heading, dx, dz, n)
            if straight:
                return straight
            while n > 1 and not (0 <= me[0] + dx * n < self.land.w and 0 <= me[1] + dz * n < self.land.d):
                n -= 1
            while n > 1 and not self.land.free(me[0] + dx * n, me[1] + dz * n, self.over_water(p)):
                n -= 1  # the last ground before the water or the wall
            return {"name": f"the spot {n} paces {heading}", "x": me[0] + dx * n, "z": me[1] + dz * n, "reach": 0, "room": "any"}
        if wanted in ("visitor", "visitor from outside") and self.visitor["present"]:
            v = {"x": round(self.visitor["x"]), "z": round(self.visitor["z"])}
            if steps(me, (v["x"], v["z"])) <= self.eyes(p):
                return {"name": "the visitor", **v, "reach": 2, "room": "any"}
        other = self.find(wanted)
        if other and other is not p and other["alive"]:
            if steps(me, self.spot(other)) > self.eyes(p):
                return f"{other['name']} is not in sight."
            return {"name": other["name"], "x": other["x"], "z": other["z"], "reach": 1, "room": self.room(other)}
        if wanted == "home":
            wanted = p["group"]
        known = [m for m in map(self.mark, p["known"]) if m]
        things = [(words, t) for _, words, t in self.seen(p)]
        if wanted == "bed" and p["bed"]:
            things.append(("bed", self.land.at[p["bed"]]))
        things += [(t["id"], t) for t in self.land.things if t["kind"] == "computer" and t["place"] in p["known"]]
        exact = [m for m in known if wanted in (m["id"], bare(m["name"]))]
        named = [t for words, t in things if wanted in (t.get("name", t["kind"]).lower(), str(t["id"]).lower())]
        part = [m for m in known if len(wanted) > 2 and (wanted in m["name"].lower() or bare(m["name"]) in wanted)]
        fruit = [t for words, t in things if t["kind"] == "fruit_tree" and self.state["fruit"].get(t["id"])
                 and alike(wanted, t["fruit"]) or "name" not in t and alike(wanted, t["kind"])]
        rough = [t for words, t in things if len(wanted) > 2 and (wanted in words.lower() or t.get("name", "-") in wanted)]
        if exact or not named and part:
            m = (exact or part)[0]
            return {k: m[k] for k in ("name", "x", "z", "reach", "room")}
        for t in fruit[:1] or named or rough:
            return {"name": bare(self.label(p, t) or t["name"]).split(" (")[0].split(" with")[0].split(", on")[0]
                    if "name" in t else t["kind"],
                    "x": t["x"], "z": t["z"], "reach": 1, "room": self.room(t)}
        return (f"You see no {wanted} from here and do not know where it would be. You know the way to "
                + ", ".join(m["name"] for m in known) + ".")

    # physics.py has more to say about these three
    def plunge(self, p, heading, dx, dz, n):
        return None

    def way_for(self, p, goal, others):
        return self.land.way(self.spot(p), (goal["x"], goal["z"]), goal["reach"],
                             ANY if goal["room"] == "any" else goal["room"], others, self.over_water(p))

    def stretch(self, p, path):
        """As much of a path as the hour allows: the tiles, the paces it took, whether it broke off."""
        part = path[:max(0, self.legs(p) - p["stride"]) + 1]
        return part, len(part) - 1, False

    def travel(self, p):
        """Walks someone toward where they are bound, as far as the hour allows. Returns what they see happen."""
        goal, land, before = p["bound"], self.land, self.here(p)
        held_back = self.leash(p, goal)
        if held_back:
            p["bound"] = None
            return held_back
        small = self.in_arms(p)
        others = {self.spot(o) for o in self.living() if o is not p}
        path = self.way_for(p, goal, others)
        if not path:
            p["bound"] = None
            return f"No way leads to {goal['name']} on foot."
        if len(path) == 1:
            p["bound"] = None
            return f"You are already at {goal['name']}."
        part, used, halted = self.stretch(p, path)
        if len(part) == 1:
            return "Your legs are tired: you have walked for the whole hour."
        left = 0 if halted else len(path) - len(part)
        p["stride"] += used
        self.stand(p, *part[-1], part)
        self.carry_along(p, small, part)
        for x, z in part[1:]:
            self.state["feet"][f"{x},{z}"] = self.state["feet"].get(f"{x},{z}", 0) + 1
        if self.land.show(self.state["feet"], self.state["rubble"]):
            self.state["land_version"] += 1
        if not left:
            p["bound"] = None
        after, name = self.here(p), p["name"]
        self.tell([o for o in before if o not in after and self.awake(o)],
                  f"{name} walked away {way_word(part[0], part[-1])}.")
        self.tell([o for o in after if o not in before and self.awake(o)], f"{name} came near.")
        did = (f"You walked {len(part) - 1} paces toward {goal['name']}; it is {left} more, and you will still be walking in "
               "the next hour." if left else f"You went {len(part) - 1} paces toward {goal['name']}." if halted
               else f"You walked {len(part) - 1} paces to {goal['name']}.")
        self.tell([p], did)
        self.event("go", name, f"{'is walking' if left else 'walked'} to {goal['name']}", p["place"],
                   {"x": p["x"], "z": p["z"], "steps": len(part) - 1, "left": left})
        return "\n".join([did, *self.notice(p, part[::3] + part[-1:])])

    def walk_on(self, p):
        """The start of someone's hour: they can walk again, and a walk begun earlier goes on."""
        p["stride"] = 0
        if p["doing"] != "standing":
            p["doing"] = "standing"
        if p["bound"]:
            self.travel(p)

    async def do_go(self, p, place, paces=None):
        goal = self.aim(p, place, paces)
        if isinstance(goal, str):
            return goal
        if goal["room"] == p["place"] == self.land.rooms.get((goal["x"], goal["z"])) and self.mark(p["place"])["name"] == goal["name"]:
            return f"You are already in {goal['name']}."
        if p["seat"]:
            await self.do_leave(p)
        p["bound"] = goal
        return "\n".join([self.travel(p), *self.around(p)])

    async def do_look(self, p, at=""):
        if not at:
            return "\n".join(self.around(p, room=20) + self.terrain(p))
        other = self.find(bare(at))
        if other and other["alive"] and steps(self.spot(p), self.spot(other)) <= self.eyes(p):
            return self.close(p, other)
        wanted, things = bare(at), [(words, t) for _, words, t in self.seen(p)]
        things += [("what you carry", i) for i in p["held"]]
        for match in (lambda words, t: wanted in (bare(t.get("name", t["kind"])), str(t["id"]).lower()),
                      lambda words, t: alike(wanted, t.get("fruit") or t["kind"]),
                      lambda words, t: len(wanted) > 2 and (wanted in words.lower() or bare(t.get("name", "-")) in wanted)):
            for words, t in things:
                if match(words, t):
                    return self.close(p, t)
        return f"You see no {wanted} from here."

    def close(self, p, t):
        """One thing or person, looked at closely: plain facts."""
        if "temperament" in t:
            home, carried = self.mark(t["group"]), ", ".join(t["carrying"]) or "nothing"
            state = "asleep" if not self.awake(t) else f"sitting at {t['seat']}" if t["seat"] else "awake"
            return (f"{t['name']}, {WORDS[t['stage']]}, {old(t['years'])}, of {home['name']}, {state}, {far(self.spot(p), self.spot(t))}. "
                    + (f"Child of {' and '.join(t['parents'])}. " if t["parents"] else "") + f"Carries: {carried}.")
        if "made" in t:
            return f"{t['kind'].capitalize()}, {t['made']}." + (
                f" Held since by {', '.join(t['hands'][1:])}." if len(t["hands"]) > 1 else "")
        n = steps(self.spot(p), (t["x"], t["z"]))
        lines = [(self.label(p, t) or t["name"]).split(", on which")[0] + f", {far(self.spot(p), (t['x'], t['z']))}."]
        lines.append(f"It stands for {t['who']}." if t["kind"] == "grave" else "It is older than anyone alive.")
        written = ([f'"{t["text"]}"'] if t.get("text") else []) + [
            f'"{m["text"]}" ({m["by"]}, day {m["day"]})' for m in self.state["marks"].get(t["id"], [])]
        if written:
            lines.append("Written on it: " + "; ".join(written) + "." if n <= 4 else "Something is written on it, too far to read.")
        return " ".join(lines)

    # ---- things in the hand

    def hold(self, p, item):
        p["held"].append(item)
        p["carrying"] = [i["kind"] for i in p["held"]]

    def let_go(self, p, thing):
        item = next((i for i in p["held"] if alike(thing, i["kind"])), None)
        if item:
            p["held"].remove(item)
            p["carrying"] = [i["kind"] for i in p["held"]]
        return item

    async def do_take(self, p, thing):
        price, wanted = self.board["economy"]["meal_price"], bare(thing)
        if self.at_rubble(p) and re.search("rubble|rock|stone|load", wanted):
            self.state["rubble"] -= 1
            left = self.state["rubble"]
            if self.land.show(self.state["feet"], left):
                self.state["land_version"] += 1
            self.tell([p], f"You carried away one load of rubble; {left} are left.")
            self.event("clear", p["name"], f"carried away a load of rubble; {left} are left", p["place"],
                       {"left": left, "x": p["x"], "z": p["z"]})
            return f"You carried away one load of rubble. {left} are left."
        if len(p["held"]) >= self.hands(p):
            return f"Your hands are full: {', '.join(p['carrying'])}."
        found = next(((k, t) for k, t in self.reachable(p) if alike(thing, k)), None)
        if not found:
            if self.in_kitchen(p) and alike(thing, "bread"):
                return f"Bread costs {price} credits. You have {p['credits']}."
            bare_tree = next((t for t in self.land.things if t["kind"] == "fruit_tree" and self.within(p, t, REACH)
                              and alike(thing, t["fruit"])), None)
            return f"There is no fruit left on the {bare_tree['name']}." if bare_tree else f"There is no {wanted} within your reach."
        kind, source = found
        if not self.lifts(p, kind):
            return f"The {kind} is too heavy for you" + (" with what you carry." if p["held"] else ".")
        if "hands" in source:
            self.state["items"].remove(source)
            item = {k: v for k, v in source.items() if k not in ("x", "z")}
        else:
            self.state["things_made"] += 1
            item = {"id": self.state["things_made"], "kind": kind, "hands": []}
            if source is self.land.kitchen:
                p["credits"] -= price
                item["made"] = f"bought in the kitchen by {p['name']} on day {self.state['day']}"
            else:
                self.state["fruit"][source["id"]] -= 1
                item["made"] = f"picked by {p['name']} on day {self.state['day']}"
        if item["hands"][-1:] != [p["name"]]:
            item["hands"] = item["hands"] + [p["name"]]
        self.hold(p, item)
        words = kind + (f" for {price} credits" if source is self.land.kitchen else "")
        self.tell([p], f"You took {words}.")
        self.event("take", p["name"], f"took {words}", p["place"], {"kind": kind, "x": p["x"], "z": p["z"]})
        return f"You took {words}. You carry: {', '.join(p['carrying'])}. You have {p['credits']} credits."

    async def do_drop(self, p, thing):
        item = self.let_go(p, thing)
        if not item:
            return f"You carry no {bare(thing)}."
        self.state["items"].append({**item, "x": p["x"], "z": p["z"]})
        self.tell([p], f"You put down {item['kind']}.")
        self.event("drop", p["name"], f"put down {item['kind']}", p["place"], {"kind": item["kind"], "x": p["x"], "z": p["z"]})
        return f"You put down {item['kind']}."

    async def do_give(self, p, to, thing):
        other = self.find(to)
        if not any(alike(thing, k) for k in p["carrying"]):
            return f"You carry no {bare(thing)}."
        if not other or not other["alive"] or other is p:
            return f"There is nobody alive called {to}."
        if not self.within(p, other, 3):
            return f"{other['name']} is too far away to hand anything to."
        if len(other["held"]) >= self.hands(other):
            return f"{other['name']}'s hands are full."
        if not self.lifts(other, next(k for k in p["carrying"] if alike(thing, k))):
            return f"That is too heavy for {other['name']}."
        item = self.let_go(p, thing)
        fed = other["stage"] == "infant" and item["kind"] in FOOD and not other["ate_today"] and self.awake(other)
        if not fed:
            self.hold(other, {**item, "hands": item["hands"] + [other["name"]]})
        self.tell([p], f"You gave {other['name']} {item['kind']}.")
        self.tell([other], f"{p['name']} gave you {item['kind']}.")
        self.event("give", p["name"], f"gave {other['name']} {item['kind']}", p["place"],
                   {"to": other["name"], "kind": item["kind"]})
        if fed:
            other["ate_today"], other["hungry_days"] = True, 0
            self.state["tally"]["meals"] += 1
            self.tell([other], f"You ate {item['kind']}.")
            self.event("eat", other["name"], f"ate {item['kind']} from {p['name']}'s hand", other["place"],
                       {"x": other["x"], "z": other["z"]})
            return f"You gave {other['name']} {item['kind']}, and {other['name']} ate it."
        return f"You gave {other['name']} {item['kind']}."

    async def do_inscribe(self, p, on, text):
        wanted, text, near = bare(on), " ".join(str(text).split())[:160], self.beside(p)
        thing = next((t for t in near if wanted in (t["kind"], str(t["id"]).lower())
                      or len(wanted) > 2 and (wanted in t["name"].lower() or bare(t["name"]) in wanted
                                              or t.get("who", "-").lower() in wanted)), None)
        if not thing:
            return f"There is no {wanted} right beside you to cut words into."
        self.state["marks"].setdefault(thing["id"], []).append({"by": p["name"], "day": self.state["day"], "text": text})
        name = f"the stone of {thing['who']}" if thing["kind"] == "grave" else thing["name"]
        self.tell([p], f'You cut into {name}: "{text}"')
        self.event("inscribe", p["name"], f"cut into {name}: {text}", p["place"], {"thing": thing["id"], "text": text})
        return f'You cut into {name}: "{text}"'

    async def do_ring(self, p):
        if not any(t["kind"] == "bell" for t in self.beside(p)):
            return "The bell is out of your reach."
        p["rang"] = list(self.now())
        for o in self.living():
            if o is not p and self.awake(o):
                near = steps(self.spot(p), self.spot(o)) <= self.land.sight
                self.tell([o], f"The bell rang. {p['name']} rang it." if near else "The bell rang.")
        self.tell([p], "You rang the bell.")
        self.event("ring", p["name"], "rang the bell", p["place"], {"x": p["x"], "z": p["z"]})
        return "You rang the bell. It carries over the whole land."

    async def do_eat(self, p, thing=""):
        price = self.board["economy"]["meal_price"]
        if p["ate_today"]:
            return "You have already eaten today."
        mine = [k for k in p["carrying"] if k in FOOD]
        kind = next((k for k in mine if thing and alike(thing, k)), mine[0] if mine else None)
        if kind:
            self.let_go(p, kind)
            what = kind
        elif not self.in_kitchen(p) or p["stage"] == "infant":
            return "You have no food in your hands. " + (f"Meals are sold in the kitchen, {far(self.spot(p), (self.land.kitchen['x'], self.land.kitchen['z']))}."
                                            if self.land.kitchen else "")
        elif p["credits"] < price:
            return f"A meal costs {price} credits. You have {p['credits']}."
        else:
            p["credits"] -= price
            what = f"a meal ({price} credits)"
        p["ate_today"], p["hungry_days"] = True, 0
        if not p["seat"]:
            p["doing"] = "eating"
        self.state["tally"]["meals"] += 1
        self.tell([p], f"You ate {what}.")
        self.event("eat", p["name"], f"ate {what}", p["place"], {"x": p["x"], "z": p["z"]})
        return f"You ate {what}. You have {p['credits']} credits."

    # ---- sleep, death and what grows back

    def lie_down(self, p):
        """Someone at home sleeps in their own bed; anyone else sleeps where they are."""
        p["bound"], p["doing"] = None, "standing"
        bed = self.land.at.get(p["bed"])
        if bed and self.room(p) == bed["place"] and self.spot(p) != (bed["x"], bed["z"]):
            path = self.land.way(self.spot(p), (bed["x"], bed["z"]))
            if path:
                self.stand(p, *path[-1], path)

    def bury(self, p):
        """What the dead carried stays where they died; a stone with their name is set in the graveyard."""
        self.state["items"] += [{**i, "x": p["x"], "z": p["z"]} for i in p["held"]]
        p["held"], p["carrying"], p["bound"] = [], [], None
        if self.set_stone(p) not in self.land.plots:
            return f"A stone with the name {p['name']} was set where they died."
        yard = self.mark("graveyard")
        for o in self.living():
            if yard["id"] not in o["known"]:
                o["known"].append(yard["id"])
        return f"{p['name']} was laid in {yard['name']}."

    def set_stone(self, p):
        used = {(g["x"], g["z"]) for g in self.state["graves"]}
        x, z = next((t for t in self.land.plots if t not in used), self.spot(p))
        self.state["graves"].append({
            "id": f"stone-{len(self.state['graves']) + 1}", "kind": "grave", "x": x, "z": z, "name": "gravestone",
            "who": p["name"], "text": f"{p['name']}, of {self.mark(p['group'])['name']}. Lived {p['years']} years, "
                                      f"day {p['born_day']} to day {p['died_day']}."})
        return x, z

    def grow(self):
        """The night of the land: fruit comes back a little, and paths nobody walks fade."""
        feet = self.state["feet"] = {k: round(n * 0.9, 1) for k, n in self.state["feet"].items() if n > 0.5}
        if self.land.show(feet, self.state["rubble"]):
            self.state["land_version"] += 1
        for t in self.land.things:
            if t["kind"] == "fruit_tree" and self.rng.random() < t["regrow"]:
                self.state["fruit"][t["id"]] = min(t["most"], self.state["fruit"].get(t["id"], 0) + 1)
