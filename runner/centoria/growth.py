"""The course of a life: age in years, the stages people grow through, what each stage can do and is told,
and and the count of what a person has done; what a person is born with and what becomes of it: a body that use makes
stronger, a character that the surroundings move while it grows, words and knowledge that come only from others.
Lives is the part of the World that has to do with age.

An hour of the world is years_per_hour years of a life, so a day is one of its eight ages. The numbers are in
the board's [growth] section."""
import json
import math
import re

STAGES = ("infant", "child", "youth", "adult", "elder")
WORDS = {"infant": "an infant", "child": "a child", "youth": "a youth", "adult": "a grown person",
         "elder": "an old person"}
ORDINALS = ("first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth")
GROWTH = {
    "years_per_hour": 1, "child": 4, "youth": 13, "adult": 18, "elder": 52, "spread": 5,
    "infant_words": 4, "child_words": 14, "infant_reach": 4, "child_reach": 8,
    "infant_walk": 10, "child_walk": 30, "elder_walk": 26, "child_share": 3, "own_words": 8}
BARRED = {  # what a stage cannot do; the names of the actions
    "infant": {"inscribe", "ring", "pay", "sit", "have_child"},
    "child": {"have_child"}, "youth": {"have_child"}, "adult": set(), "elder": {"have_child"}}
STATS = ("paces", "words", "carried", "given", "meals", "hungry_days", "computer_hours", "commands", "repositories",
         "documents", "posts", "apps", "children", "credits_earned", "credits_given")

KILOS = {"apple": 0.2, "berries": 0.3, "egg": 0.1, "bread": 0.8, "omelette": 0.5, "stew": 1, "roast": 1, "baked fish": 1,
         "grain": 6, "roots": 6, "meat": 4, "fish": 2, "hide": 3, "grass": 2, "wood": 12, "stone": 15, "seed": 0.2,
         "axe": 2.5, "hoe": 2, "sickle": 1, "snare": 0.5, "fishing line": 0.5, "bucket": 2, "chest": 24}

# Character: five sides of it, each from 0 to 1. What stands near an end is told in words; nobody is told a number.
SIDES = {  # side: (words for low, words for high)
    "openness": (("practical", "at ease with what you know and wary of what is new"),
                 ("curious", "drawn to whatever is new")),
    "conscientiousness": (("careless", "quick to leave a thing half done"), ("orderly", "one who finishes what is begun")),
    "extraversion": (("quiet", "tired by much company"), ("talkative", "glad of company and quick to speak")),
    "agreeableness": (("stubborn", "hard to move and quick to argue"), ("gentle", "soft-hearted and ready to give way")),
    "neuroticism": (("calm", "hard to upset"), ("anxious", "easily worried and slow to forget a hurt"))}
SAID_OF = {  # what a word for a founder says about the sides
    "curious": {"openness": .3}, "orderly": {"conscientiousness": .3}, "soft-spoken": {"extraversion": -.2, "agreeableness": .1},
    "blunt": {"agreeableness": -.3}, "restless": {"neuroticism": .2, "extraversion": .1, "conscientiousness": -.2},
    "generous": {"agreeableness": .3}, "wary": {"neuroticism": .2, "openness": -.2}, "thrifty": {"conscientiousness": .2},
    "stubborn": {"agreeableness": -.25}, "playful": {"extraversion": .2, "openness": .2}, "talkative": {"extraversion": .3},
    "bold": {"neuroticism": -.25, "extraversion": .2}, "dreamy": {"openness": .3, "conscientiousness": -.2},
    "patient": {"neuroticism": -.2, "agreeableness": .15}, "proud": {"agreeableness": -.2}, "quiet": {"extraversion": -.3},
    "practical": {"openness": -.2, "conscientiousness": .2}, "dry-humoured": {"openness": .15, "extraversion": -.1},
    "gentle": {"agreeableness": .3}}
SHAPES = {  # what happens to someone not yet grown: how it moves the character
    "went hungry for a day": {"neuroticism": .08, "agreeableness": -.04},
    "was given something": {"agreeableness": .03, "neuroticism": -.02},
    "lost a parent": {"neuroticism": .12, "extraversion": -.06},
    "was alone": {"extraversion": -.02, "neuroticism": .015},
    "had company": {"extraversion": .01}}


def clamp(n, low, high):
    return max(low, min(high, n))


def words_of(text):
    return re.findall(r"[^\W_]+(?:['’-][^\W_]+)*", str(text).lower())


def strength(p):
    """From 0 to 10. A grown person untrained has 4 to 6."""
    return p["body"]["strength"]


def stamina(p):
    return p["body"]["stamina"]


def trained(p, what, amount):
    """Use makes a body stronger: what is "strength" or "stamina"; an hour of hard work is about 0.1. It gains 3 at most."""
    use = p["frame"]["trained"]
    use[what] = round(clamp(use[what] + amount * (1 - use[what] / 3), 0, 3), 3)
    embodied(p)


def embodied(p):
    """The body as it is now: born with a frame, grown by age, changed by use and hunger."""
    f, y = p["frame"], p["years"]
    height = f["height"] * (0.3 + 0.7 * min(1, y / 18) ** 0.6) - max(0, y - 52) * 0.15
    mass = (14 + 8 * min(1, y / 20)) * f["build"] * (height / 100) ** 2 * (1 - 0.06 * min(p["hungry_days"], 3))
    grown = min(1, 0.05 + y * 0.05 + max(0, y - 13) * 0.06) * (1 - clamp((y - 48) * 0.02, 0, 0.45))
    power = {k: round(clamp((f[k] + f["trained"][k]) * grown * (1 - 0.15 * min(p["hungry_days"], 3)), 0.1, 10), 1)
             for k in ("strength", "stamina")}
    p["body"] = {"height_cm": round(height), "weight_kg": round(mass, 1), **power, "carries_kg": round(power["strength"] * 6, 1)}


def old(years):
    return f"{years} year{'s' * (years != 1)} old" if years else "not yet a year old"


def doings(tools):
    """What a person can do, in plain words."""
    lines = []
    for t in tools:
        f = t["function"]
        parts = [f"{k}: {v['description']}" for k, v in f["parameters"]["properties"].items()]
        lines.append(f"- {f['name']}: {f['description']}" + (f" [{'; '.join(parts)}]" if parts else ""))
    return "\n".join(lines)


class Lives:
    # ---- the count of years

    @property
    def growth(self):
        return {**GROWTH, **self.board.get("growth", {})}

    @property
    def years_a_day(self):
        return self.board["time"]["hours_per_day"] * self.growth["years_per_hour"]

    def years_at(self, p, day, hour):
        t = self.board["time"]
        hours = (day - p["born_day"]) * t["hours_per_day"] + hour - p["born_hour"]
        return max(0, hours * self.growth["years_per_hour"])

    def stage_of(self, years):
        g = self.growth
        return next((s for s in reversed(STAGES[1:]) if years >= g[s]), "infant")

    def set_years(self, p, years, day=None, hour=None):
        """Moves someone's birth so that they are that old at that hour, or now."""
        t = self.board["time"]
        now = self.now()
        day, hour = day or now[0], hour or now[1]
        back = (day - 1) * t["hours_per_day"] + hour - t["first_hour"] - round(years / self.growth["years_per_hour"])
        p["born_day"], p["born_hour"] = 1 + back // t["hours_per_day"], t["first_hour"] + back % t["hours_per_day"]
        self.count_years(p)

    def count_years(self, p):
        p["years"] = self.years_at(p, *self.now())
        p["age"], p["stage"] = p["years"] // self.years_a_day, self.stage_of(p["years"])
        embodied(p)

    # ---- what someone is born with, and what becomes of it

    def endow(self, p, traits=()):
        """A frame and a character from the whole range, half of it the parent's. A founder's follows the board's words."""
        parent = next((self.state["people"][n] for n in p["parents"] if self.state["people"].get(n, {}).get("frame")), None)

        def drawn(mean, spread, own=None):
            chance = self.rng.gauss(mean, spread)
            return chance if own is None else (own + chance) / 2 + self.rng.gauss(0, spread / 3)
        of = lambda part, key: parent[part][key] if parent and not traits else None
        p["frame"] = {"height": round(clamp(drawn(171, 9, of("frame", "height")), 148, 198)),
                      "build": round(clamp(drawn(1, .1, of("frame", "build")), .8, 1.3), 2),
                      **{k: round(clamp(drawn(5, 1.1, of("frame", k)), 2.5, 7.5), 2) for k in ("strength", "stamina")},
                      "trained": {"strength": 0, "stamina": 0}}
        p["character"] = {side: clamp(drawn(.5, .1 if traits else .24, of("character", side)), .02, .98) for side in SIDES}
        for word in traits:
            for side, much in SAID_OF.get(word, {}).items():
                p["character"][side] = clamp(p["character"][side] + much, .02, .98)
        p["character"] = {k: round(n, 3) for k, n in p["character"].items()}
        p["named"], p["shaped"], p["heard"], p["learned"] = bool(traits), [], {}, []
        self.describe_character(p)

    def describe_character(self, p):
        """The short words others and the Keeper read. A founder keeps the board's."""
        if not p["named"]:
            p["temperament"] = ", ".join(SIDES[k][n > .5][0] for k, n in p["character"].items() if abs(n - .5) > .15) or "even"

    def nature(self, p):
        """How someone is, told to them in words."""
        c = p["character"]
        far = sorted((k for k in SIDES if abs(c[k] - .5) > .15), key=lambda k: -abs(c[k] - .5))[:3]
        moods = {(True, False): "Your moods come and go quickly, and most of them are light.",
                 (True, True): "You flare up fast and act before you have thought.",
                 (False, True): "You brood: what has happened stays with you.",
                 (False, False): "Little can hurry you."}[c["extraversion"] >= .5, c["neuroticism"] >= .5]
        lines = "By nature you are " + (p["temperament"] + "; " if p["named"] else "") + (
            ", ".join(SIDES[k][c[k] > .5][1] for k in far) or "even in most things") + ". " + moods
        b, y = p["body"], p["years"]
        if p["stage"] in ("infant", "child"):
            return lines
        tall = "tall" if p["frame"]["height"] > 180 else "short" if p["frame"]["height"] < 163 else "of middling height"
        power = "strong" if b["strength"] >= 6 else "weak in the arms" if b["strength"] < 4 else "neither strong nor weak"
        wind = "you do not tire easily" if b["stamina"] >= 6 else "you tire easily" if b["stamina"] < 4 else "you tire as most people do"
        return lines + f" You are {tall}, {power}, and {wind}."

    def shape(self, p, why, times=1):
        """What happens to someone who is not grown yet moves their character a little, by the rules in SHAPES."""
        if p["stage"] not in ("infant", "child", "youth") or not p.get("character"):
            return
        for side, much in SHAPES[why].items():
            p["character"][side] = round(clamp(p["character"][side] + much * times, .02, .98), 3)
        last = p["shaped"][-1] if p["shaped"] else None
        if last and last["why"] == why:
            last.update(times=last["times"] + times, years=p["years"])
        else:
            p["shaped"] = (p["shaped"] + [{"why": why, "times": times, "years": p["years"]}])[-40:]
        self.describe_character(p)

    def rest(self, p):
        """The night: hunger marks the young, and strength that is not used fades, faster in old age."""
        if p["hungry_days"]:
            self.shape(p, "went hungry for a day")
        for what, n in p["frame"]["trained"].items():
            p["frame"]["trained"][what] = round(n * (.75 if p["stage"] == "elder" else .9), 3)
        embodied(p)

    def lifts(self, p, kind):
        """Whether someone can carry one more thing of a kind, by its weight."""
        held = sum(KILOS.get(k, 1) for k in p["carrying"])
        return held + KILOS.get(kind, 1) <= max(1, p["body"]["carries_kg"])

    def grow_among(self, p):
        """An hour of childhood. Whoever is older and near shows it one more thing it did not know."""
        near = [o for o in self.here(p) if self.awake(o)]
        self.shape(p, "had company" if near else "was alone")
        guides = [o for o in near if o["stage"] not in ("infant", "child")]
        guide = next((o for o in guides if o["name"] in p["parents"]), guides[0] if guides else None)
        fact = next((f for f in self.lessons() if f[0] not in p["learned"]), None)
        if p["stage"] in ("infant", "child") and guide and self.awake(p) and fact:
            key, words, marks = fact
            p["learned"].append(key)
            p["known"] += [m for m in marks if self.mark(m) and m not in p["known"]]
            self.hear(p, words + " " + guide["name"])
            self.tell([p], f"{guide['name']} showed you: {words}")
            self.tell([guide], f"You showed {p['name']}: {words}")
            self.event("learn", p["name"], f"was shown by {guide['name']}: {words}", p["place"], {"from": guide["name"], "fact": key})

    def lessons(self):
        """What there is for a child to be shown, the nearest needs first: (key, words, the places it shows)."""
        b, g = self.board, self.growth
        t, eco, kitchen = b["time"], b["economy"], self.land.kitchen
        where = f" Meals are sold in the kitchen, in {self.mark(kitchen['place'])['name']}." if kitchen else ""
        return [
            ("food", f"A meal costs {eco['meal_price']} credits and lasts the day.{where} Fruit is food too.",
             ["kitchen", kitchen["place"]] if kitchen else []),
            ("hunger", f"Someone who goes {b['life']['starve_after']} days without a meal dies.", []),
            ("share", f"Every morning a child receives {g['child_share']} credits. Being awake costs a child nothing.", []),
            ("night", f"The day begins at {t['first_hour']:02d}:00. At {t['first_hour'] + t['hours_per_day']:02d}:00 everyone sleeps.", []),
            ("places", "These are the places of the settlement, and the ways to them.",
             [m["id"] for m in self.land.landmarks if m["known"]]),
            ("posts", "Children go past the ring of old posts only beside someone older.", []),
            ("machines", "The computers are in the Hall. One person sits at one at a time. Typing help there lists what it can do. "
             "People keep books, letters and their work in them." if self.mark("hall") else
             "One person sits at a computer at a time. Typing help there lists what it can do.", []),
            ("years", f"Everyone grows older with every hour, and is grown at {g['adult']}. In the end everyone dies.", [])]

    def hear(self, p, text):
        """The small keep the words they hear, and have no others."""
        if p["years"] < self.growth["own_words"] and p.get("heard") is not None:
            for word in words_of(text):
                p["heard"][word] = p["heard"].get(word, 0) + 1

    def draw_span(self):
        """How many years someone will live. Nobody in the world is told."""
        spread = self.growth["spread"]
        return self.board["life"]["lifespan"] * self.years_a_day + self.rng.randint(-spread, spread)

    def pass_years(self):
        """The end of an hour: everyone is older, some have grown into the next stage, some have reached their end."""
        for p in self.living():
            before = p["stage"]
            self.count_years(p)
            if p["years"] >= self.span(p):
                self.die(p, "old age")
            elif p["stage"] != before:
                self.come_of_age(p)
        for p in self.living():
            if p["stage"] in ("infant", "child", "youth"):
                self.grow_among(p)

    def come_of_age(self, p):
        word = WORDS[p["stage"]]
        self.tell([p], f"You are {old(p['years'])} now, and {word}.")
        self.tell([o for o in self.living() if o is not p and o["group"] == p["group"]],
                  f"{p['name']} is {old(p['years'])} now, and {word}.")
        self.event("grow", p["name"], f"is {word} now, {old(p['years'])}", p["place"],
                   {"stage": p["stage"], "years": p["years"]})
        if p["stage"] not in ("infant", "child"):
            self.learn_the_settlement(p)

    def learn_the_settlement(self, p):
        """Nobody grows past childhood without knowing the places everyone knows."""
        p["known"] += [m["id"] for m in self.land.landmarks if m["known"] and m["id"] not in p["known"]]

    def lives(self):
        """Gives everyone in a world, a new one or one saved before people had years, what this file needs."""
        t, fresh = self.board["time"], []
        founders = {i["name"]: i for i in self.board["inhabitants"]}
        for p in self.state["people"].values():
            if not p.get("frame"):
                p["years"] = p.get("years", 0)
                self.endow(p, p["temperament"].split(", ") if p["temperament"] else ())
            if not p.get("born_hour"):
                p["born_hour"] = t["first_hour"]
                first = founders.get(p["name"])
                home = next((h for h in self.board["places"] if h["id"] == p["group"]), {})
                if p["alive"]:
                    p["origin"], p["grew"] = home.get("about", "") if first else "", (first or {}).get("grew", "")
                if first:
                    self.set_years(p, first["years"], 1, t["first_hour"])
                if p["alive"]:
                    self.count_years(p)
                else:
                    p["years"] = p.get("years") or self.years_at(p, p["died_day"], t["first_hour"])
                    p["age"], p["stage"] = p["years"] // self.years_a_day, self.stage_of(p["years"])
                    embodied(p)
            if not p.get("span"):
                p["span"] = self.draw_span() if p["alive"] else p["years"]
                if p["alive"] and p["years"] >= p["span"]:
                    p["span"] = p["years"] + self.rng.randint(1, 5)
            if not p.get("stats"):
                p["stats"] = dict.fromkeys(STATS, 0)
                fresh.append(p["name"])
        if any(self.state["people"][n]["alive"] for n in fresh):  # their log says what they have done so far
            for e in self.store.rows("select * from events order by id"):
                self.count(e["day"], e["hour"], e["kind"], e["actor"], e["text"],
                           json.loads(e["data"]) if e["data"] else {}, fresh)

    # ---- what a stage can do

    def cost(self, p):
        """The price of an hour awake. The small pay nothing."""
        return 0 if p["stage"] in ("infant", "child") else self.board["economy"]["turn_cost"]

    def share(self, p):
        """What the morning brings someone."""
        return {"infant": 0, "child": self.growth["child_share"]}.get(p["stage"], self.board["economy"]["dawn_allowance"])

    def legs(self, p):
        """How many paces someone can walk in an hour."""
        return round(min(self.land.walk, self.growth.get(p["stage"] + "_walk", self.land.walk))
                     * (1 + .03 * p["frame"]["trained"]["stamina"]) * (1 - .1 * min(p["hungry_days"], 3)))

    def buys(self, p):
        """Stands in the kitchen with the price of a meal, and is old enough to buy one."""
        return self.in_kitchen(p) and p["stage"] != "infant" and p["credits"] >= self.board["economy"]["meal_price"]

    def leash(self, p, goal):
        """Why someone small does not go there, or None."""
        g, x, z = self.growth, goal["x"], goal["z"]
        apart = lambda o, a, b: max(abs(o["x"] - a), abs(o["z"] - b))
        if p["stage"] == "infant":
            near = [o for o in self.living() if o["name"] in p["parents"] and apart(o, x, z) <= g["infant_reach"]]
            if not near and self.land.rooms.get((x, z)) != p["group"]:
                return "It is too far for your small legs. You stay near your parent or at home."
        if p["stage"] == "child" and self.land.ring:
            cx, cz, radius = self.land.ring
            grown = [o for o in self.living() if o["stage"] not in ("infant", "child") and self.awake(o)
                     and apart(o, p["x"], p["z"]) <= g["child_reach"]]
            if math.dist((x, z), (cx, cz)) > radius and not grown:
                return "That is past the posts. Children go past the posts only beside someone older, and nobody older is near."
        return None

    def in_arms(self, p):
        """The awake infants close enough for a parent to take along on a walk."""
        return [c for c in self.living() if c["stage"] == "infant" and p["name"] in c["parents"]
                and self.awake(c) and self.within(p, c, 2)]

    def beside_someone(self, p):
        """A free tile next to someone, or their own."""
        taken = {self.spot(o) for o in self.living()}
        around = [(p["x"] + dx, p["z"] + dz) for dx in (-1, 0, 1) for dz in (-1, 0, 1)]
        return next((t for t in around if t not in taken and self.land.free(*t)
                     and self.land.rooms.get(t) == self.room(p)), self.spot(p))

    def carry_along(self, p, small, path):
        for c in small:
            c["bound"] = None
            self.stand(c, *self.beside_someone(p), path)
            self.tell([c], f"{p['name']} took you along, and you are {self.where(c)}.")
            self.notice(c, path[::3] + path[-1:])
        if small:
            self.tell([p], f"You took {' and '.join(c['name'] for c in small)} along.")

    def true_of(self, p, text):
        """Nobody mistakes their own name or age: a slip of the tongue about either comes out right."""
        others = [n for n in (*self.state["people"], getattr(self, "guest", "")) if n and n != p["name"]]
        text = re.sub(r"\b(I am|I'm|I’m|[Mm]y name is) (" + "|".join(map(re.escape, others)) + r")\b(?!['’])",
                      lambda m: f"{m[1]} {p['name']}", text) if others else text
        ago = f"born {p['years']} years ago" if p["years"] > 1 else "born not long ago"
        text = re.sub(r"(\bI(?:'m|’m| am| was)\b[^.?!]*?)\bborn (?:only |just )?(?:yesterday|today|this morning|"
                      r"(?:\w+ )?(?:days?|hours?|minutes?) ago)", lambda m: m[1] + ago, text)
        text = re.sub(r"\bI have (?:only |just )?[\w-]+ days\b(?=[.!,]|$)", f"I am {old(p['years'])}", text)
        text = re.sub(r"\b[Mm]y first (?:day|morning) is today", f"I am {old(p['years'])}", text)
        return re.sub(r"\b(I am|I'm|I’m) (?:only |just )?[\w-]+ (?:(?:days?|hours?) (?:old|of age)|years? (?:old|of age))",
                      lambda m: f"{m[1]} {old(p['years'])}", text)

    def utter(self, p, text):
        """The words that come out of someone's mouth. The small know few; the rest is not said."""
        text = self.true_of(p, " ".join(str(text).split())[:600])
        if p["stage"] not in ("infant", "child"):
            return text
        if p["years"] < self.growth["own_words"]:  # only words it has heard someone say
            text = " ".join(w for w in text.split() if words_of(w) and all(k in p["heard"] for k in words_of(w)))
        most = self.growth["child_words"]
        if p["stage"] == "infant":
            most = min(self.growth["infant_words"], 1 + p["years"])
        if len(text.split()) <= most:
            return text
        said = ""
        for sentence in re.split(r"(?<=[.!?])\s+", text):  # whole sentences as long as they fit
            if len((said + " " + sentence).split()) > most:
                break
            said = (said + " " + sentence).strip()
        return said or " ".join(text.split()[:most]).rstrip(",;:") + "..."

    # ---- what someone is told about themselves and about how things are

    def portrait(self, p):
        people, home = self.state["people"], self.mark(p["group"])["name"]
        named = lambda q: f"{q['name']} ({q['years']})"
        lines = [f"You are {p['name']}, {old(p['years'])}, {WORDS[p['stage']]} of {home} in {self.state['name']}. "
                 + ("" if p["stage"] in ("infant", "child") else "This is your life, and nobody tells you what to do with it. ")
                 + self.nature(p)]
        for name in p["parents"]:
            q = people[name]
            if q["alive"]:
                lines.append(f"Your parent is {name}, {old(q['years'])}.")
            else:
                then = self.years_at(p, q["died_day"], q.get("died_hour") or self.board["time"]["first_hour"])
                lines.append(f"Your parent was {name}, who died " + (
                    "this year." if then >= p["years"] else f"when you were {then}."))
        children = [people[n] for n in p["children"]]
        if children:
            lines.append("Your children: " + ", ".join(
                named(c) if c["alive"] else f"{c['name']} (dead)" for c in children) + ".")
        mates = [named(o) for o in self.living() if o is not p and o["group"] == p["group"]
                 and o["name"] not in p["parents"] + p["children"]]
        alone = len([o for o in self.living() if o["group"] == p["group"]]) == 1
        lines.append(f"Your home is {home}" + (f", which you share with {', '.join(mates)}" if mates else
                                                ", where you live alone" if alone else "") + ".")
        if p["stage"] not in ("infant", "child"):
            lines += [p["origin"], p.get("grew", "")]
            made = [f"{p['stats'][k]} {one if p['stats'][k] == 1 else many}" for k, one, many in (
                ("repositories", "repository", "repositories"), ("documents", "book", "books"),
                ("apps", "program in the yard", "programs in the yard")) if p["stats"][k]]
            if made:
                lines.append(f"In your life so far you have made {', '.join(made)}.")
        return " ".join(line for line in lines if line)

    def facts(self, p, acting=True):
        lines = [self.portrait(p), "", *getattr(self, "facts_" + p["stage"], self.facts_grown)(p)]
        if acting:
            tools, desk = self.repertoire(p)
            lines += ["", "You do one thing at a time. Then you see what came of it, and can do another. What you can do:",
                      doings(tools)]
            if desk:
                lines += ["While you sit at a computer, also:", doings(desk)]
        return "\n".join(lines)

    def facts_infant(self, p):
        return ["You are very small. You know a few words and say one or two at a time. You sleep, look, listen, "
                "and walk a few steps near your parent or at home. You eat what someone gives you.",
                "What you know is your name, your parent, your home, and what you have seen and heard.",
                *self.lore(p)]

    def lore(self, p):
        """What someone small has from others: the words it can say, and what it has been shown."""
        lines = []
        if p["years"] < self.growth["own_words"]:
            heard = sorted(p["heard"], key=lambda w: -p["heard"][w])[:80]
            lines.append("The words you can say are the ones you have heard: " + (", ".join(heard) or "none yet") + ".")
        shown = [f"- {words}" for key, words, _ in self.lessons() if key in p["learned"]]
        return lines + (["What you have been shown and told:", *shown] if shown else ["Nobody has shown you anything yet."])

    def kitchen_words(self):
        return f" Meals are sold in the kitchen, in {self.mark(self.land.kitchen['place'])['name']}." if self.land.kitchen else ""

    def facts_child(self, p):
        return ["Children here talk in short, simple sentences, about what they see, want and wonder at.",
                f"You can walk {self.legs(p)} paces in an hour. You see {self.told(p, 'sight', self.land.sight)} paces far and hear {self.told(p, 'hearing', self.land.hearing)}. "
                f"Your hands hold {self.land.carry} things, if they are not too heavy. "
                "When you fall asleep you keep only some of what happened.",
                *self.lore(p)]

    def facts_grown(self, p):
        b, g, s = self.board, self.growth, self.state
        t, life, eco, land = b["time"], b["life"], b["economy"], self.land
        known = {m["id"] for m in land.landmarks if m["known"]}
        places = "; ".join(pl["name"] + (f" ({len(pl['computers'])} computers)" if pl["computers"] else "")
                           for pl in s["places"] if pl["id"] in known)
        year = "a year" if g["years_per_hour"] == 1 else f"{g['years_per_hour']} years"
        return [
            f"People in {s['name']} talk briefly: a sentence or two, in plain words, the way neighbours do. They talk about the "
            "day, food, work, the dead and one another. Everyone knows everyone, so only a stranger is told a name, a house and "
            "an age in years.",
            f"How things are in {s['name']}:",
            f"- A day runs from {t['first_hour']:02d}:00 to {t['first_hour'] + t['hours_per_day']:02d}:00. At night everyone sleeps.",
            f"- Every hour of the day is {year} of a life, so each morning opens a new age of it. People live about "
            f"{life['lifespan'] * self.years_a_day} years, some a little less, some a little more. Nobody knows their own last hour.",
            f"- Under {g['child']} a person is an infant: it says a word or two, stays near its parent or at home, has no credits "
            f"from the morning and eats only what others give it. Under {g['youth']} a person is a child: it receives "
            f"{g['child_share']} credits a morning and goes past the posts only beside someone older. From {g['adult']} a "
            f"person is grown. From {g['elder']} a person is old and walks {min(g['elder_walk'], land.walk)} paces an hour.",
            f"- A person from {g['adult']} to {g['elder'] - 1} years old can have a child by giving it {eco['child_gift']} credits. "
            f"The settlement has room for {life['population_cap']} people. While that many are alive no child is born.",
            f"- An hour awake costs {eco['turn_cost']} credit; for children it costs nothing. Sleeping costs nothing. A person "
            "without credits sleeps until credits arrive.",
            f"- A meal costs {eco['meal_price']} credits and lasts the day.{self.kitchen_words()} Fruit is food too, "
            "and food in the hand can be eaten anywhere. A person who goes "
            f"{life['starve_after']} days in a row without a meal dies.",
            f"- Every morning each grown person and youth receives {eco['dawn_allowance']} credits. Anyone can pay anyone any "
            "amount, for anything.",
            f"- The settlement: {places}. Open land lies around it.",
            f"- Distance is counted in paces. You can walk {self.legs(p)} paces in an hour, and a longer way takes "
            f"more hours. You see {self.told(p, 'sight', land.sight)} paces far. You hear, and are heard by, the people awake within "
            f"{land.hearing} paces or in the same building.",
            f"- A person's hands hold {land.carry} things, and no more than they are strong enough for. Walking and work make a body "
            "stronger; it fades when it is not used. A thing stays where it is put down.",
            "- One person can sit at a computer at a time. A computer reaches the settlement's services: the hub, "
            "where repositories of code and files are kept; the feed, for public posts and replies; mail, for "
            "private letters; the library, for books; the yard, where programs from the hub run day and night and "
            "anyone can open them at an address. Typing help at a computer lists the commands. What people "
            "put on the services stays there after they die.",
            "- Falling asleep, a person goes over the day and keeps a little of it, as much as fits in a few sentences. "
            "On waking you know only what you kept, and what you see around you.",
        ]

    def bearing(self, p):
        """The first line of what someone sees: the hour, their age, their hunger."""
        s = self.state
        if p["stage"] == "infant":
            return (f"It is {s['hour']:02d}:00. You are {old(p['years'])}. "
                    + ("You have eaten." if p["ate_today"] else "You are hungry: you have not eaten today."))
        n = p["years"] // self.years_a_day
        morning = ORDINALS[n] if n < len(ORDINALS) else f"{n + 1}th"
        fed = "You have eaten today." if p["ate_today"] else "You have not eaten today." + (
            f" You have gone {p['hungry_days']} day{'s' * (p['hungry_days'] != 1)} without a meal." if p["hungry_days"] else "")
        return (f"Day {s['day']}, {s['hour']:02d}:00. You are {old(p['years'])}, in the {morning} morning of your life. "
                f"You have {p['credits']} credits. {fed}")

    def little_ones(self, p):
        """What a parent, or someone of the same house, knows of the small."""
        lines = []
        for c in self.living():
            mine = p["name"] in c["parents"]
            if c is p or p["stage"] in ("infant", "child") or not (
                    c["stage"] == "infant" and c["group"] == p["group"] or mine and c["stage"] in ("infant", "child")):
                continue
            hungry = f", for {c['hungry_days'] + 1} days now" if c["hungry_days"] else ""
            lines.append(f"{c['name']}, {'your child' if mine else 'an infant of your house'}, {old(c['years'])}, is {self.where(c)} and "
                         + ("has eaten today." if c["ate_today"] else f"has not eaten today{hungry}."))
        return lines

    # ---- the count of what someone has done

    def listen(self):
        """Counts from the log, so that every way of doing a thing is counted once."""
        others = self.store.on_event

        def heard(id, day, hour, kind, actor, text, place, data):
            if others:
                others(id, day, hour, kind, actor, text, place, data)
            if self.state:
                self.count(day, hour, kind, actor, text, data or {})
        self.store.on_event = heard

    def count(self, day, hour, kind, actor, text, data, only=None):
        people = self.state["people"]

        def add(name, what, n=1):
            p = people.get(name)
            if p and p.get("stats") and (only is None or name in only):
                p["stats"][what] = p["stats"].get(what, 0) + n
        if only is None:
            self.mark_lives(kind, actor, text, data)
        if kind == "go":
            add(actor, "paces", data.get("steps", 0))
        elif kind == "say":
            add(actor, "words", len((text or "").split()))
        elif kind == "pay":
            add(actor, "credits_given", data.get("amount", 0))
            add(data.get("to"), "credits_earned", data.get("amount", 0))
        elif kind == "birth":
            for name in data.get("parents", []):
                add(name, "children")
        elif kind in ("take", "give", "eat", "publish", "post", "deploy"):
            add(actor, {"take": "carried", "give": "given", "eat": "meals", "publish": "documents", "post": "posts",
                        "deploy": "apps"}[kind])
        if kind in ("sit", "run") and actor in people and people[actor].get("desk_at") != [day, hour]:
            people[actor]["desk_at"] = [day, hour]
            add(actor, "computer_hours")
        if kind == "run" and data.get("action", "run") in ("run", "type"):
            add(actor, "commands")
            add(actor, "repositories", len(re.findall(r"^created \S+/\S+ http", str(data.get("output") or ""), re.M)))

    def mark_lives(self, kind, actor, text, data):
        """What an event does to the bodies, words and characters of those in it."""
        people = self.state["people"]
        p = people.get(actor)
        p = p if p and p.get("frame") else None
        if kind in ("say", "visit"):
            for name in data.get("heard", []):
                if name in people:
                    self.hear(people[name], f"{text} {actor}")
        elif kind == "go" and p:
            trained(p, "stamina", data.get("steps", 0) / 400)
        elif kind in ("work", "clear") and p:
            trained(p, "strength", .08)
            trained(p, "stamina", .04)
        elif kind == "take" and p:
            trained(p, "strength", KILOS.get(data.get("kind"), 1) / 200)
        elif kind == "death":
            for o in self.living():
                if actor in o["parents"]:
                    self.shape(o, "lost a parent")
        if kind in ("give", "pay") and data.get("to") in people:
            self.shape(people[data["to"]], "was given something")
