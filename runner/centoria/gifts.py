"""What makes each person particular: a gift at birth, and another in the sixteenth year.

One scale of metals measures both what is learned and what is given: copper, bronze, silver, gold, and above them what
no work reaches, called of the First Light. A gift is one number changed at one place, or one small rule with a limit.
Nobody is told what they were given. A gift shows itself the first time its effect matters, and from then on it is part of
how someone knows themselves. The keeper sees all of them.

The rest of the code asks mod(person, key, value) for a number as this person has it; without a gift it is the same number.
Gifts is the part of the World that draws, reveals and applies. The board's [gifts] section turns it on.
python -m centoria.gifts checks the draws and the modifiers."""
import random

from .growth import KILOS, embodied, old
from .land import FOOD, REACH, alike, bare, steps

RANKS = ("copper", "bronze", "silver", "gold", "first light")
RARITY = {"copper": 55, "bronze": 27, "silver": 12, "gold": 5, "first light": 1}
RICH = {"copper": 0, "bronze": .2, "silver": .5, "gold": .8, "first light": .8}  # what a full childhood adds to each chance
DOMAINS = ("body", "hands", "senses", "mind", "voice")
BORN, SIXTEEN = "at birth", "in the sixteenth year"


def four(*n):
    return dict(zip(RANKS, n))


def gift(domain, key, how, ranks, noticed, own, others=None, **also):
    """how: "*" times, "+" plus, "=" instead of. others is what people can see of it; None is a gift nobody else sees."""
    return {"domain": domain, "effects": {key: (how, ranks), **also}, "noticed": noticed, "own": own, "others": others}


only = lambda rank, n=1: {rank: n}
CATALOGUE = {
    # body
    "Long Stride": gift("body", "walk", "*", four(1.15, 1.3, 1.5, 1.8),
                        "You notice that your legs are fresh where other people's are tired.",
                        "You walk farther in an hour than other people", "walks farther in an hour than others can"),
    "Ox Back": gift("body", "carry", "*", four(1.3, 1.6, 2, 2.5),
                    "You notice that what you carry would bend another person's back, and yours is straight.",
                    "You carry more than other people", "carries what bends other backs", hands=("+", four(0, 1, 1, 2))),
    "Slow Hunger": gift("body", "starve_after", "+", {"bronze": 1, "silver": 2, "gold": 3},
                        "You notice that you are on your feet after a hunger that has killed others.",
                        "You can go without a meal for longer than other people", "lived through a hunger that kills"),
    "Deep Breath": gift("body", "dive", "+", four(.15, .25, .4, .6),
                        "You notice how long you were under the water, and that you were in no hurry to come up.",
                        "You can stay under water long enough to take fish with your hands", "stays under water and comes up with fish"),
    "Iron Gut": gift("body", "raw_food", "=", {"copper": 1, "bronze": 2, "silver": 3},
                     "You notice that raw food has filled you as a cooked meal does.",
                     "Raw food feeds you as well as cooked", "eats food raw and is full"),
    "Light Sleeper": gift("body", "wakes", "=", {"copper": 4, "bronze": 10, "silver": 20},
                          "You notice that you woke at a word that was not even said to you.",
                          "You wake when someone speaks near you", "wakes at a word"),
    "Long Thread": gift("body", "lifespan", "+", {"silver": 8, "gold": 16},
                        "You notice that those who were young with you are gone, and that you are not finished.",
                        "You are living longer than people do", "has outlived the usual count of years"),
    "Second Wind": gift("body", "free_hour", "=", only("gold"),
                        "You notice that an hour of this day has passed and cost you nothing.",
                        "One hour awake each day costs you nothing"),
    "Twin Bearer": gift("body", "twins", "=", only("gold"),
                        "Two came where one was awaited.", "Your children come two at a time", "bears two children at once"),
    "Open Road": gift("body", "open_road", "=", only("gold"),
                      "You look back and see water where you walked. Your feet are dry.",
                      "You walk over water as over a path", "walks over water"),
    # hands
    "Green Hand": gift("hands", "yield:farming", "+", four(1, 2, 3, 5),
                       "You notice that there is more in your hands than the plot should have given.",
                       "A plot gives more when you harvest it", "brings more out of a plot than was sown for"),
    "Flock Friend": gift("hands", "yield:husbandry", "=", four(.3, .5, .8, 1),
                         "You notice that the hens come to you, and lay when you have fed them.",
                         "Hens lay after you feed them, and do not run from you", "is followed by hens",
                         **{"luck:husbandry": ("+", four(.1, .2, .3, .4))}),
    "Clean Cut": gift("hands", "yield:woodwork", "+", four(1, 1, 2, 3),
                      "You notice that little of the tree is wasted and the edge is as sharp as before.",
                      "You get more wood out of a tree, and your tools last", "wastes no wood and dulls no edge",
                      spared=("=", four(.2, .35, .5, .75))),
    "True Joint": gift("hands", "saves", "=", four(.25, .34, .5, .67),
                       "You notice that it holds, and that some of the material is left over.",
                       "You build with less than others need, and tools you make last longer", "builds with less than others need",
                       tool_life=("+", four(3, 6, 10, 16))),
    "Quiet Step": gift("hands", "luck:hunting", "+", four(.1, .2, .3, .45),
                       "You notice that it did not hear you until it was over.",
                       "Animals do not hear you come", "is not heard by what is hunted", snare=("+", four(1, 2, 3, 5))),
    # senses
    "Far Eye": gift("senses", "sight", "*", four(1.3, 1.6, 2, 3),
                    "You notice that you can make out what is still a blur to others.",
                    "You see farther than other people", "sees what is still a blur to others"),
    "Far Ear": gift("senses", "hearing", "*", four(1.5, 2, 3, 4),
                    "You notice that the words came from farther away than words carry.",
                    "You hear farther than other people"),
    "Finder": gift("senses", "finds", "=", four(.2, .35, .5, .75),
                   "You notice that others walked past this and you did not.",
                   "You find things that others step over", "finds things that others step over"),
    "Weather Nose": gift("senses", "nights", "=", {"copper": 1, "bronze": 2, "silver": 3},
                         "You notice a smell of rain, under a clear sky, and you are sure of it.",
                         "You smell rain before it comes"),
    # mind
    "Keeps More": gift("mind", "memory_words", "*", four(1.25, 1.5, 2, 3),
                       "You wake and notice how much of yesterday is still with you.",
                       "You keep more of your days through the night than other people"),
    "Quick Study": gift("mind", "learn", "*", four(1.3, 1.6, 2, 3),
                        "You notice that you had it before the showing was over.",
                        "You learn faster than other people", "learns a thing in half the time"),
    "Good Teacher": gift("mind", "teach", "*", four(1.3, 1.6, 2, 3),
                         "You notice that what you showed was understood at once.",
                         "People learn more from you than from others", "shows a thing so that it stays"),
    "Reads Fast": gift("mind", "read", "*", four(1.5, 2, 3, 4),
                       "You notice that you took in the whole page while others would be at its first lines.",
                       "You take in more of a page at once than other people"),
    "Steady at the Machine": gift("mind", "computer_steps", "+", four(2, 4, 6, 10),
                                  "You notice that the hour at the computer was longer for you than it is for others.",
                                  "You get more done in an hour at a computer than other people", "gets more done at a computer in an hour"),
    "Name Keeper": gift("mind", "names", "=", {"copper": 1, "bronze": 2, "silver": 3},
                        "You notice that you know this name, and the names around it, and have never had to learn them.",
                        "You have the dead by heart", "has the names of the dead by heart"),
    "Old Tongue": gift("mind", "old_tongue", "=", only("gold"),
                       "The worn marks under the writing are words. You read them as if you had always read them.",
                       "You read the old marks that are cut under the writing on some stones", "reads the old marks"),
    # voice
    "Carrying Voice": gift("voice", "voice", "*", four(1.5, 2, 3, 4),
                           "You notice heads turning farther off than a voice should reach.",
                           "Your voice is heard farther than other people's", "is heard from far away"),
    "Bell Voice": gift("voice", "bell", "=", {"silver": 1, "gold": 2},
                       "You called out, and it went over the whole land as the bell does.",
                       "What you call out can be heard over the whole land", "can be heard over the whole land"),
    "Plain Speaker": gift("voice", "plain", "=", {"copper": 1, "bronze": 2, "silver": 3},
                          "You notice that people have your words from yesterday exactly as you said them.",
                          "People remember what you say word for word", "is remembered word for word"),
    # of the First Light
    "Word of Opening": gift("voice", "opening", "=", only("first light"),
                            "The stone of the sealed door is warm under your hand. There is a word it waits for, and you know the word.",
                            "You know a word that opens what is shut. It can be said once in a life", "opened what was shut"),
    "The Asking": gift("voice", "asking", "=", only("first light"),
                       "You woke knowing that one question of yours will be heard by the Keeper. One, in a whole life.",
                       "The Keeper hears one question from you in your life"),
    "Mender": gift("hands", "mends", "=", only("first light"),
                   "Your hands know where it is worn. Under them, once in a day, what is worn becomes whole.",
                   "Once a day your hands make a worn tool whole, or take a day of hunger from someone", "makes whole what is worn"),
    "Sees the Count": gift("senses", "count", "=", only("first light"),
                           "You look, and there is a number, as plain as the face. It is the years they have left.",
                           "When you look closely at someone you know how many years are left to them"),
    "Rain Hand": gift("hands", "rain", "=", only("first light"),
                      "The dry ground pulls at your open hand. There is rain in it, for one time each day.",
                      "Once a day rain falls from your open hand on all the growing things in sight", "brings rain out of an open hand"),
}

METALS = ("", "copper", "bronze", "silver", "silver", "gold")


def metal(level):
    """The rank of a learned skill, from its level of 0 to 5. Work ends at gold."""
    return METALS[max(0, min(5, int(level)))]


def called(rank):
    return "of the First Light" if rank == "first light" else rank


def holder(p, key):
    """The gift of someone that touches this number, or None."""
    return next((g for g in p.get("gifts") or () if key in CATALOGUE[g["name"]]["effects"]), None)


def mod(p, key, value):
    """A number as this person has it. Keys: walk, carry, hands, sight, hearing, voice, starve_after, lifespan, memory_words,
    computer_steps, read, learn, teach, raw_food, yield:SKILL, luck:SKILL and the others in CATALOGUE."""
    for g in p.get("gifts") or ():
        effect = CATALOGUE[g["name"]]["effects"].get(key)
        if effect:
            how, n = effect[0], effect[1][g["rank"]]
            value = value * n if how == "*" else value + n if how == "+" else n
    return value


# ---- the draws

def ranks_of(name):
    return next(iter(CATALOGUE[name]["effects"].values()))[1]


def pick(rng, weights):
    return rng.choices(list(weights), list(weights.values()))[0]


def choose(rng, rank, weights, held=()):
    """A gift of that rank, its domain by the weights; within a domain all are equally likely."""
    fit = [n for n, g in CATALOGUE.items() if rank in ranks_of(n) and weights.get(g["domain"], 0) > 0 and n not in held]
    many = {d: sum(CATALOGUE[n]["domain"] == d for n in fit) for d in DOMAINS}
    return pick(rng, {n: weights[CATALOGUE[n]["domain"]] / many[CATALOGUE[n]["domain"]] for n in fit})


def near(rng, rank):
    """The same rank or the one below it."""
    return RANKS[max(0, RANKS.index(rank) - rng.randint(0, 1))]


def draw_birth(rng, parents=(), rarity=RARITY, inherit=.25):
    """(name, rank) of a birth gift: body, senses, mind or voice. parents: the gifts of the parents."""
    weights = {"body": 1, "senses": 1, "mind": 1, "voice": 1}
    from_them = [g for g in parents if g["domain"] in weights]
    if from_them and rng.random() < inherit:
        theirs = rng.choice(from_them)
        rank, weights = near(rng, theirs["rank"]), {theirs["domain"]: 1}
        if any(rank in ranks_of(n) and CATALOGUE[n]["domain"] in weights for n in CATALOGUE):
            return choose(rng, rank, weights), rank
        weights = {"body": 1, "senses": 1, "mind": 1, "voice": 1}
    rank = pick(rng, rarity)
    return choose(rng, rank, weights), rank


def childhood(p):
    """How someone lived until now: a weight for each domain, and how full it was, from 0 to 1."""
    s, skills = p.get("stats") or {}, p.get("skills") or {}
    n = lambda key: s.get(key) or 0
    heard = sum((p.get("heard") or {}).values())
    alone = sum(x["times"] for x in p.get("shaped") or () if x["why"] == "was alone")
    worked = sum(v for k, v in skills.items() if k != "machines")
    weights = {
        "body": 1 + n("paces") / 300 + n("hungry_days") * .7 + n("carried") / 10,
        "hands": 1 + worked * .8,
        "senses": 1 + n("paces") / 500 + len(p.get("known") or ()) / 10 + alone / 6,
        "mind": 1 + n("computer_hours") / 3 + len(p.get("learned") or ()) / 6 + skills.get("machines", 0) / 2 + n("documents"),
        "voice": 1 + n("words") / 120 + heard / 300 + n("posts") / 2}
    lived = [n("paces") > 200, n("words") > 60, n("carried") > 2, n("given") > 0, n("computer_hours") > 0, worked >= .5,
             len(p.get("learned") or ()) > 3, len(p.get("known") or ()) > 8]
    return weights, sum(lived) / len(lived)


def draw_sixteen(rng, p, parents=(), rarity=RARITY, follow=.12):
    """(name, rank) of the second gift: the domain by how the child lived, the rank by a roll that a full childhood helps."""
    held = [g["name"] for g in p.get("gifts") or ()]
    weights, full = childhood(p)
    theirs = [g for g in parents if g["name"] not in held]
    if theirs and rng.random() < follow:
        g = rng.choice(theirs)
        rank = near(rng, g["rank"])
        return g["name"], rank if rank in ranks_of(g["name"]) else g["rank"]
    rank = pick(rng, {r: n * (1 + full * RICH[r]) for r, n in rarity.items()})
    return choose(rng, rank, weights, held), rank


# ---- the powers that are an act of their own: known only to whoever has one, once it has shown itself

def act(name, about, **params):
    return {"type": "function", "function": {"name": name, "description": about, "parameters": {
        "type": "object", "required": list(params), "properties": {k: {"type": "string", "description": v} for k, v in params.items()}}}}


POWERS = {  # key: (the action, how often)
    "opening": (act("open_door", "Say the word to the sealed door beside you. It can be said once in a life."), "life"),
    "asking": (act("ask_keeper", "Put a question to the Keeper. The Keeper hears one question from you in your life.",
                   question="the question"), "life"),
    "mends": (act("mend", "Lay your hands on a worn tool and make it whole, or on someone hungry and take a day of hunger from "
                          "them. Once a day.", what="the tool, or the person"), "day"),
    "rain": (act("call_rain", "Open your hand and let rain fall on every plot and fruit tree in sight. Once a day."), "day"),
}
FOUND = ("seed", "stone", "berries", "apple", "grain", "wood")
SECOND_NAMES = ("Wren", "Ash", "Linden", "Fenn", "Marl", "Sorrel", "Teasel", "Rowan", "Alder", "Bryony", "Cole", "Tansy", "Flint",
                "Hazel", "Reed", "Yarrow", "Larch", "Clove", "Moss", "Thorn")


class Gifts:
    """What the World does with gifts. It comes first among the World's parts, so it can add to what the others do."""

    @property
    def given(self):
        spec = self.board.get("gifts", {})
        return {"on": bool(spec), "inherit": .25, "follow": .12, "rain": .15, "seed": self.board.get("seed", 0), **spec,
                "rarity": {**RARITY, **{k.replace("_", " "): n for k, n in spec.get("rarity", {}).items()}}}

    def fate(self, p, what):
        """The same board gives the same person the same gift."""
        return random.Random(f"{self.given['seed']}/{p['name']}/{what}")

    def mod(self, p, key, value):
        return mod(p, key, value)

    def told(self, p, key, value):
        """A number as someone knows it of themselves: the common one until their gift has shown itself."""
        g = holder(p, key)
        return round(mod(p, key, value)) if g and g["shown"] else value

    # ---- giving

    def gifts_of(self, names):
        return [g for n in names for g in self.state["people"].get(n, {}).get("gifts") or ()]

    def endow(self, p, traits=()):
        super().endow(p, traits)
        self.birth_gift(p)

    def birth_gift(self, p):
        if self.given["on"] and p["alive"] and not p.get("gifts"):
            rng = self.fate(p, "birth")
            self.give_gift(p, *draw_birth(rng, self.gifts_of(p["parents"]), self.given["rarity"], self.given["inherit"]), BORN)
        p.setdefault("gifts", [])

    def second_gift(self, p):
        if not self.given["on"] or not p["alive"] or p["years"] < 16 or any(g["came"] == SIXTEEN for g in p["gifts"]):
            return False
        rng = self.fate(p, "sixteen")
        self.give_gift(p, *draw_sixteen(rng, p, self.gifts_of(p["parents"]), self.given["rarity"], self.given["follow"]), SIXTEEN)
        return True

    def give_gift(self, p, name, rank, came):
        p.setdefault("gifts", []).append({
            "name": name, "rank": rank, "domain": CATALOGUE[name]["domain"], "came": came, "shown": False, "when": None,
            "public": False, "given": dict(zip(("day", "hour"), self.now())), "used": None})
        self.event("gift", p["name"], f"was given {name}, {called(rank)}, {came}", p.get("place"),
                   {"name": name, "rank": rank, "state": "given", "came": came})

    def lives(self):
        """At founding, and for a world that began before there were gifts."""
        super().lives()
        for p in self.state["people"].values():
            self.birth_gift(p)
            self.second_gift(p)

    # ---- showing

    def show(self, p, key):
        """The effect of a gift has just mattered. The first time its owner notices; others know it if they were there."""
        g = holder(p, key)
        if not g or not p["alive"]:
            return
        entry = CATALOGUE[g["name"]]
        if not g["shown"]:
            g["shown"], g["when"] = True, {"day": self.state["day"], "hour": self.state["hour"], "years": p["years"]}
            self.whisper(p, entry["noticed"])
            self.event("gift", p["name"], f"noticed a gift: {g['name']}, {called(g['rank'])}", p["place"],
                       {"name": g["name"], "rank": g["rank"], "state": "shown"})
        if entry["others"] and not g["public"] and self.state["phase"] == "day":
            g["public"] = any(o is not p and self.awake(o) and steps(self.spot(o), self.spot(p)) <= self.eyes(o)
                              for o in self.living())

    def whisper(self, p, line):
        """Something for one person alone. What comes in the night is there on waking."""
        if self.state["phase"] == "day":
            self.tell([p], line)
        else:
            p["dawn"] = p.get("dawn", []) + [line]

    def own_words(self, p):
        """What someone knows of their gifts."""
        lines = []
        for g in p.get("gifts") or ():
            if g["shown"] and p["stage"] != "infant":
                entry, spent = CATALOGUE[g["name"]], ""
                if g["used"] and any(k in entry["effects"] and often == "life" for k, (_, often) in POWERS.items()):
                    spent = " It is spent."
                lines.append(f"{entry['own']}; people call this gift {g['name']}, and yours is {called(g['rank'])}.{spent}")
        return lines

    def portrait(self, p):
        lines = [super().portrait(p), *self.own_words(p)]
        names = holder(p, "names")
        if names and names["shown"] and p["stage"] != "infant":
            lines.append("The dead you have by heart: " + "; ".join(self.remembered_dead(p)) + ".")
        return " ".join(lines)

    def remembered_dead(self, p):
        about = {a["name"]: a.get("about", "") for a in self.board.get("ancestors", [])}
        much, found = mod(p, "names", 0), []
        for q in self.state["people"].values():
            if q["alive"] or much < 2 and q["group"] != p["group"]:
                continue
            found.append(f"{q['name']}, {q['years']} years" + (f", child of {' and '.join(q['parents'])}" if q["parents"] else "")
                         + (f" ({about[q['name']].rstrip('.')})" if much > 2 and about.get(q["name"]) else ""))
        return found

    def facts_grown(self, p):
        return super().facts_grown(p) + ([
            "- How good someone is at a thing is told in metals: copper, bronze, silver, gold. Nobody has worked their way past gold.",
            "- People say that everyone is given something at birth and something more in the sixteenth year, and that nobody is told "
            "what. Some gifts show themselves and some people die without knowing. The rarest are called of the First Light.",
        ] if self.given["on"] else [])

    # ---- the course of an hour

    def cost(self, p):
        """Second Wind: the first hour of a day is free."""
        n = super().cost(p)
        return 0 if n and holder(p, "free_hour") and p.get("wind") != self.state["day"] else n

    def walk_on(self, p):
        if holder(p, "free_hour") and p.get("wind") != self.state["day"] and super().cost(p):
            p["wind"] = self.state["day"]
            self.show(p, "free_hour")
        for line in p.pop("dawn", []):
            self.tell([p], line)
        if self.second_gift(p):
            self.tell([p], "You woke, and something in you was new. You could not say what it was.")
        self.stirrings(p)
        super().walk_on(p)

    def stirrings(self, p):
        """The gifts that show themselves when what they are for is near."""
        if not p.get("gifts") or p["stage"] == "infant":
            return
        if holder(p, "nights") and "rain" in self.nights_ahead(p):
            self.show(p, "nights")
        if p["stage"] == "child":
            return
        if holder(p, "asking") and self.state["day"] > holder(p, "asking")["given"]["day"]:
            self.show(p, "asking")
        if holder(p, "opening") and self.sealed_door(p):
            self.show(p, "opening")
        if holder(p, "mends") and self.worn(p):
            self.show(p, "mends")
        if holder(p, "rain") and any(self.thirsty(p)):
            self.show(p, "rain")

    def powers(self, p, now=True):
        """The acts of someone's own gifts: those open now, or all that are left to them."""
        found = []
        for key, (tool, often) in POWERS.items():
            g = holder(p, key)
            if not g or not g["shown"] or p["stage"] in ("infant", "child") or often == "life" and g["used"]:
                continue
            if now and (g["used"] == self.state["day"] or key == "opening" and not self.sealed_door(p)
                        or key == "mends" and not self.worn(p) or key == "rain" and not any(self.thirsty(p))):
                continue
            found.append(tool)
        return found

    def ready(self, p, key):
        """The gift, when it can be used now."""
        g = holder(p, key)
        used = g and (g["used"] == self.state["day"] or POWERS[key][1] == "life" and g["used"])
        return g if g and g["shown"] and not used else None

    # ---- body and senses

    def eyes(self, p):
        return round(mod(p, "sight", self.land.sight))

    def hands(self, p):
        return int(mod(p, "hands", self.land.carry))

    def legs(self, p):
        return round(mod(p, "walk", super().legs(p)))

    def over_water(self, p):
        return bool(holder(p, "open_road"))

    def lifts(self, p, kind):
        held = sum(KILOS.get(k, 1) for k in p["carrying"])
        return held + KILOS.get(kind, 1) <= max(1, mod(p, "carry", p["body"]["carries_kg"]))

    def hold(self, p, item):
        super().hold(p, item)
        if holder(p, "carry") and (len(p["held"]) > self.land.carry
                                   or sum(KILOS.get(k, 1) for k in p["carrying"]) > max(1, p["body"]["carries_kg"])):
            self.show(p, "carry")

    def starves(self, p):
        """Whether hunger kills someone tonight."""
        after = self.board["life"]["starve_after"]
        if p["hungry_days"] >= mod(p, "starve_after", after):
            return True
        if p["hungry_days"] >= after:
            self.show(p, "starve_after")
        return False

    def span(self, p):
        """The years someone has. Past the common count a Long Thread shows itself."""
        if p["years"] >= p["span"]:
            self.show(p, "lifespan")
        return mod(p, "lifespan", p["span"])

    def travel(self, p):
        before = self.spot(p)
        did = super().travel(p)
        if not p.get("gifts") or self.spot(p) == before:
            return did
        if p["stride"] > super().legs(p):
            self.show(p, "walk")
        if holder(p, "open_road") and any(self.land.ground[z][x] == "w" for x, z in p["path"]):
            self.show(p, "open_road")
        found = self.find_something(p) if len(p["path"]) > 8 else None
        return did + (f"\n{found}" if found else "")

    def find_something(self, p):
        """Once a day at most, something small in the grass."""
        if not holder(p, "finds") or self.room(p) or p.get("found") == self.state["day"] or self.rng.random() > mod(p, "finds", 0):
            return None
        kind = self.rng.choice(FOUND)
        p["found"] = self.state["day"]
        self.state["things_made"] += 1
        self.state["items"].append({"id": self.state["things_made"], "kind": kind, "hands": [], "x": p["x"], "z": p["z"],
                                    "made": f"found by {p['name']} on day {self.state['day']}"})
        self.tell([p], f"Something lay at your feet that nobody had seen: {kind}.")
        self.show(p, "finds")
        return f"At your feet lies something that others walked past: {kind}."

    def around(self, p, room=10):
        lines = super().around(p, room)
        far = lambda t: self.land.sight < steps(self.spot(p), (t["x"], t["z"])) <= self.eyes(p)
        if holder(p, "sight") and (any(o is not p and far(o) for o in self.living()) or any(far(t) for _, _, t in self.seen(p))):
            self.show(p, "sight")
        nose = holder(p, "nights")
        if nose and nose["shown"]:
            ahead = self.nights_ahead(p)
            lines.append("You smell what the nights bring: " + ", ".join(
                f"{when} {sky}" for when, sky in zip(("tonight", "tomorrow night", "the night after"), ahead)) + ".")
        return lines

    def nights_ahead(self, p):
        return self.state.get("sky", [])[:mod(p, "nights", 0)]

    def close(self, p, t):
        """Looking closely: what people know of someone's gifts, the years left to them, the old marks under the writing."""
        said = super().close(p, t)
        if "temperament" in t:
            known = [CATALOGUE[g["name"]]["others"] + f" ({g['name']}, {called(g['rank'])})" for g in t.get("gifts") or ()
                     if g["shown"] and g["public"]]
            if known:
                said += f" People have seen that {t['name']} " + " and ".join(known) + "."
            if holder(p, "count") and p["stage"] not in ("infant", "child"):
                self.show(p, "count")
                left = max(0, mod(t, "lifespan", t["span"]) - t["years"])
                said += f" You see the count: {left} year{'s' * (left != 1)} {'is' if left == 1 else 'are'} left."
            return said
        if steps(self.spot(p), (t["x"], t["z"])) > 4 if "x" in t else True:
            return said
        if t["kind"] == "grave" and holder(p, "names"):
            self.show(p, "names")
            line = next((d for d in self.remembered_dead(p) if d.startswith(t["who"] + ",")), None)
            said += f" You know who this was: {line}." if line else ""
        old_words = self.old_words(t)
        if old_words and holder(p, "old_tongue"):
            self.show(p, "old_tongue")
            said += f' Under the writing, in the old marks: "{old_words}"'
        elif old_words:
            said += " Lower down are older marks, worn almost flat, in letters that nobody uses."
        return said

    def old_words(self, t):
        marks = self.land.lore.get("old", {}) if self.given["on"] else {}
        return marks.get(str(t.get("id"))) or (marks.get(t["kind"]) if t["kind"] != "post" else None) or (
            marks.get(t.get("place")) if t["kind"] == "sign" and t["id"] != "sealed-door" else None)

    # ---- voice and hearing

    def rouse(self, p):
        """A word near a Light Sleeper."""
        if holder(p, "wakes") and self.state["phase"] == "day" and not self.awake(p) and not p["broke"] and p["credits"] >= self.cost(p):
            p["asleep_until"] = None
            self.show(p, "wakes")

    def hearers(self, p, text=""):
        """Everyone awake who hears someone speak, near or, by a gift of either, far."""
        plain, heard = self.land.hearing, []
        near_ = {o["name"] for o in self.here(p)}
        for o in self.living():
            if o is p:
                continue
            n = steps(self.spot(o), self.spot(p))
            if n <= mod(o, "wakes", 0):
                self.rouse(o)
            if not self.awake(o):
                continue
            if o["name"] in near_:
                heard.append(o)
            elif n <= mod(p, "voice", plain):
                self.show(p, "voice")
                heard.append(o)
            elif n <= mod(o, "hearing", plain):
                self.show(o, "hearing")
                heard.append(o)
        if holder(p, "bell") and (not heard or str(text).rstrip(" \"'").endswith("!")):
            called_ = p.get("belled") if (p.get("belled") or [0])[0] == self.state["day"] else [self.state["day"], 0]
            everyone = [o for o in self.living() if o is not p and self.awake(o)]
            if called_[1] < mod(p, "bell", 0) and len(everyone) > len(heard):
                p["belled"] = [called_[0], called_[1] + 1]
                heard = everyone
                self.show(p, "bell")
        for o in heard if holder(p, "plain") else ():  # kept word for word tonight
            kept = [w for w in o.get("verbatim", []) if w["who"] == p["name"]] + [{"who": p["name"], "text": " ".join(text.split()[:30])}]
            o["verbatim"] = [w for w in o.get("verbatim", []) if w["who"] != p["name"]] + kept[-mod(p, "plain", 1):]
        return heard

    def overhears(self, p, x, z):
        """Whether someone hears a voice from a spot."""
        n = steps(self.spot(p), (x, z))
        if n <= mod(p, "wakes", 0):
            self.rouse(p)
        if self.hears(p, x, z):
            return True
        if n <= mod(p, "hearing", self.land.hearing) and self.awake(p):
            self.show(p, "hearing")
            return True
        return False

    # ---- mind

    def keeps(self, p, kept, words):
        """What a night leaves: the words someone chose, and those of a Plain Speaker as they were said."""
        if len(kept.split()) > words * 1.3:
            self.show(p, "memory_words")
        for said in p.pop("verbatim", []):
            kept += f' {said["who"]} said: "{said["text"]}"'
            speaker = self.state["people"].get(said["who"])
            if speaker:
                self.show(speaker, "plain")
        return kept

    def practice(self, p, skill, much=0.25):
        before = self.level(p, skill)
        super().practice(p, skill, mod(p, "learn", much))
        if self.level(p, skill) > before:
            self.show(p, "learn")

    async def do_teach(self, p, to, skill):
        said = await super().do_teach(p, to, skill)
        other = self.find(bare(to))
        if said.startswith("You showed") and other:
            self.show(p, "teach")
            self.show(other, "learn")
        return said

    def bury(self, p):
        said = super().bury(p)
        for o in self.living():
            if holder(o, "names"):
                self.show(o, "names")
        return said

    # ---- hands

    def extra(self, p, skill):
        """What a gift adds to what a piece of work brings."""
        n = int(mod(p, "yield:" + skill, 0))
        if n:
            self.show(p, "yield:" + skill)
        return n

    def recipe(self, p, kind):
        """What a thing takes when this person makes it."""
        from .village import RECIPES
        materials, *rest = RECIPES[kind]
        saved = mod(p, "saves", 0) if rest[3] in ("build", "gear") else 0
        return ({k: max(1, n - int(n * saved)) for k, n in materials.items()}, *rest)

    async def do_make(self, p, what):
        before = self.state["made_here"], self.state["things_made"]
        said = await super().do_make(p, what)
        if holder(p, "saves") and before != (self.state["made_here"], self.state["things_made"]) and p["doing"] == "working":
            self.show(p, "saves")
        return said

    def wear(self, p, tool):
        if holder(p, "spared") and self.rng.random() < mod(p, "spared", 0):
            return self.show(p, "spared")
        super().wear(p, tool)

    def feed_flock(self, p):
        said = super().feed_flock(p)
        if said.startswith("You fed") and " to 0 " not in said and holder(p, "yield:husbandry") and self.rng.random() < mod(p, "yield:husbandry", 0):
            self.lay_egg()
            self.tell([p], "A hen went to the coop as soon as she had eaten, and laid.")
            self.show(p, "yield:husbandry")
            return said + " A hen went to the coop as soon as she had eaten, and laid."
        return said

    def kill(self, p, bird):
        said = super().kill(p, bird)
        if "caught and killed" in said:
            self.show(p, "luck:husbandry")
        return said

    def hunt(self, p, rabbit):
        said = super().hunt(p, rabbit)
        if "ran down" in said:
            self.show(p, "luck:hunting")
        return said

    def check(self, p, snare):
        said = super().check(p, snare)
        if snare["state"] == "caught" and self.find(snare["by"]):
            self.show(self.find(snare["by"]), "snare")
        return said

    def fish(self, p):
        line = self.gear(p, "fishing line")
        said = super().fish(p)
        if "caught a fish" in said and not line:
            self.show(p, "dive")
        return said

    def stomach(self, p, kind):
        """Whether raw food of a kind is a whole meal for someone."""
        whole = kind in ("egg", "fish", "meat", "roots", "grain")[:(0, 1, 2, 5)[mod(p, "raw_food", 0)]]
        if whole:
            self.show(p, "raw_food")
        return whole

    # ---- the night: rain is settled three nights ahead, so that it can be smelt

    def draw_sky(self):
        return "rain" if self.rng.random() < self.given["rain"] else "dry"

    def grow(self):
        sky = self.state.get("sky")
        if sky:
            tonight = sky.pop(0)
            sky.append(self.draw_sky())
            if tonight == "rain":
                for plot in self.state["plots"]:
                    plot["wet"] = bool(plot["crop"])
                for p in self.living():
                    self.tell([p], "It rained in the night. The ground is wet.")
                self.event("rain", None, "it rained in the night")
                self.affect("rain", radius=None)
        super().grow()

    # ---- twins

    async def twin(self, p, child):
        """A second child, for a Twin Bearer, when there is room. It shares what the first was given; nothing is added."""
        if not holder(p, "twins") or len(self.living()) >= self.board["life"]["population_cap"]:
            return None
        name = next((n for n in SECOND_NAMES if not self.find(n)), None)
        if not name:
            return None
        share = child["credits"] // 2
        child["credits"] -= share
        p["children"].append(name)
        other = await self.born(name, (), 0, share, p["group"], parents=[p["name"]], origin=child["origin"])
        other["known"] = [p["group"]]
        self.hear(other, f"{name} {p['name']} {child['name']}")
        self.stand(other, *self.beside_someone(p))
        self.state["tally"]["births"] += 1
        self.tell([other], f"You are {name}, born together with {child['name']}. {p['name']} is your parent.")
        self.tell([o for o in self.living() if o is not other], f"{name} was born together with {child['name']}, child of {p['name']}.")
        self.event("birth", name, f"was born to {p['name']}, together with {child['name']}", other["place"], {"parents": [p["name"]]})
        self.show(p, "twins")
        return other

    # ---- Mender

    def worn(self, p):
        """The worn tools and the hungry within reach of someone's hands."""
        half = self.village["tool_uses"] / 2
        tools = p["tools"] + [i for i in self.state["items"] if "left" in i and self.within(p, i, REACH)]
        return [t for t in tools if t["left"] <= half] + [
            o for o in self.living() if o["hungry_days"] > 0 and (o is p or self.within(p, o, REACH))]

    async def do_mend(self, p, what):
        g, near_ = self.ready(p, "mends"), self.worn(p)
        if not g:
            return "There is nothing more in your hands today."
        name = lambda t: t["name"] if "temperament" in t else t["kind"]
        wanted = p["name"] if bare(what) in ("me", "myself", "self") else what
        t = next((t for t in near_ if alike(wanted, name(t).lower())), None)
        if not t:
            return f"There is no worn {bare(what)} within reach of your hands, and nobody hungry of that name."
        g["used"] = self.state["day"]
        if "temperament" in t:
            t["hungry_days"] -= 1
            embodied(t)
            words = "took a day of hunger from " + (t["name"] if t is not p else "your own body")
            if t is not p:
                self.tell([t], f"{p['name']} laid hands on you, and a day of your hunger was gone.")
        else:
            t["left"] = self.village["tool_uses"]
            words = f"made a worn {t['kind']} whole"
        self.tell([p], f"You {words}.")
        self.event("power", p["name"], words.replace("your own", "their own"), p["place"], {"gift": "Mender", "x": p["x"], "z": p["z"]})
        self.show(p, "mends")
        return f"You {words}."

    # ---- Rain Hand

    def thirsty(self, p):
        """The dry sown plots and the picked trees in sight."""
        if self.room(p):
            return [], []
        sees = lambda t: steps(self.spot(p), (t["x"], t["z"])) <= self.eyes(p)
        return ([x for x in self.state["plots"] if x["crop"] and x["stage"] != "ripe" and not x["wet"] and sees(x)],
                [t for t in self.land.things if t["kind"] == "fruit_tree" and not self.state["fruit"].get(t["id"]) and sees(t)])

    async def do_call_rain(self, p):
        g, (plots, trees) = self.ready(p, "rain"), self.thirsty(p)
        if not g:
            return "Your hand is dry today."
        if not plots and not trees:
            return "Nothing in sight is thirsty."
        g["used"] = self.state["day"]
        for x in plots:
            x["wet"] = True
        for t in trees:
            self.state["fruit"][t["id"]] = t["most"]
        self.state["land_version"] += 1
        self.affect("rain", p["x"], p["z"], self.eyes(p), p["name"])
        words = f"rain fell on {len(plots)} plot{'s' * (len(plots) != 1)} and {len(trees)} fruit tree{'s' * (len(trees) != 1)}"
        self.tell([p], f"You opened your hand, and {words}.")
        self.tell([o for o in self.living() if o is not p and self.awake(o) and steps(self.spot(o), self.spot(p)) <= self.eyes(o)],
                  f"{p['name']} opened a hand, and rain fell out of a clear sky.")
        self.event("power", p["name"], f"opened a hand, and {words}", p["place"], {"gift": "Rain Hand", "x": p["x"], "z": p["z"]})
        self.show(p, "rain")
        return f"You opened your hand, and {words}."

    # ---- Word of Opening: a place on the board with sealed = "ID" is not on the land until the word is said in that building

    def sealed(self):
        return next((x for x in self.state["board"]["places"] if x.get("sealed")), None)

    def settle(self):
        if self.given["on"]:
            self.state.setdefault("sky", [self.draw_sky() for _ in range(3)])
            self.state.setdefault("askings", [])
        room = self.sealed()
        if room and self.state.get("opened"):
            self.unseal(room)
        elif room and "sealed-door" not in self.land.at:
            x, z = self.doorway(room)
            self.land.at["sealed-door"] = self.land.thing(
                "sign", x, z + 1, "the sealed door", id="sealed-door", place=room["sealed"], text=self.land.lore.get("sealed", ""))
        super().settle()

    def doorway(self, room):
        """The tile of the north wall that the door is in. The sealed room lies straight north of it."""
        b = next(b for b in self.land.buildings if b["id"] == room["sealed"])
        return b["x"] + b["w"] // 2, b["z"]

    def unseal(self, room):
        """Puts the room on the land: the walls, the machine, the shelf. The same each time a world is loaded."""
        land = self.land
        if any(b["id"] == room["id"] for b in land.buildings):
            return
        door = land.at.pop("sealed-door", None)
        if door:
            land.things.remove(door)
            land.solid.discard((door["x"], door["z"]))
        x, z = self.state["board"]["land"]["at"][room["id"]]
        for t in [t for t in land.things if t["kind"] in ("tree", "stump", "sapling") and abs(t["x"] - x) <= 5 and abs(t["z"] - z) <= 4]:
            land.things.remove(t)
            land.at.pop(t["id"], None)
            land.solid.discard((t["x"], t["z"]))
        known = {t["id"] for t in land.things}
        land.build({**room, "style": "ruin", "hidden": True}, x, z)
        for t in land.things:
            if t["id"] not in known:
                if t["kind"] == "sign":
                    t.update(name="the long shelf", text=land.lore.get("archive", ""))
                land.at[t["id"]] = t
        wx, wz = self.doorway(room)
        land.walls.discard((wx, wz))
        for tile in ((wx, wz), (wx, wz - 1)):
            land.ground[tile[1]][tile[0]] = "t"
        land.natural = [["g" if g == "p" else g for g in row] for row in land.ground]

    def sealed_door(self, p):
        door = self.land.at.get("sealed-door")
        return door if door and self.within(p, door, REACH) else None

    async def do_open_door(self, p):
        g, room = self.ready(p, "opening"), self.sealed()
        if not g or not self.sealed_door(p):
            return "There is nothing shut here that hears you."
        g["used"] = self.state["day"]
        self.state["opened"] = {"by": p["name"], "day": self.state["day"], "hour": self.state["hour"]}
        x, z = self.state["board"]["land"]["at"][room["id"]]
        inside = lambda t: abs(t["x"] - x) <= 5 and abs(t["z"] - z) <= 4
        for kind in ("plots", "structures", "planted"):
            self.state[kind] = [t for t in self.state[kind] if not inside(t)]
        # The room belongs to the land as it was made, not to what people have changed on it.
        self.land.ground, self.land.elev = [row[:] for row in self.wild[0]], [row[:] for row in self.wild[1]]
        self.unseal(room)
        self.wild = [row[:] for row in self.land.natural], [row[:] for row in self.land.elev]
        super().settle()
        self.changed()
        p["known"].append(room["id"])
        self.tell([p], "You said the word, and the sealed door was not there any more. Behind it is a room.")
        self.tell([o for o in self.here(p) if self.awake(o)], f"{p['name']} said a word to the sealed door, and it opened.")
        self.event("power", p["name"], f"opened the sealed door of {self.mark(room['sealed'])['name']}", p["place"],
                   {"gift": "Word of Opening", "x": p["x"], "z": p["z"]})
        self.show(p, "opening")
        return f"The door is gone. Behind it lies {room['name']}. No one alive has seen it."

    # ---- The Asking

    async def do_ask_keeper(self, p, question):
        g, question = self.ready(p, "asking"), " ".join(str(question).split())[:600]
        if not g:
            return "Your question has been asked."
        if not question:
            return "There were no words in it."
        g["used"] = self.state["day"]
        asked = {"id": len(self.state["askings"]) + 1, "who": p["name"], "years": p["years"], "day": self.state["day"],
                 "hour": self.state["hour"], "question": question, "state": "open", "answer": None}
        self.state["askings"].append(asked)
        self.tell([p], f'You asked the Keeper: "{question}"')
        self.event("asking", p["name"], question, p["place"], {"id": asked["id"], "x": p["x"], "z": p["z"]})
        return "You asked. It was heard. Nobody can say whether there will be an answer."

    def answer_asking(self, id, text=None):
        """The keeper's side: an answer only the asker hears, or silence."""
        asked = next((a for a in self.state.get("askings", []) if a["id"] == id), None)
        if not asked or asked["state"] != "open":
            raise ValueError("no question with that number is waiting")
        p = self.state["people"][asked["who"]]
        if text and not p["alive"]:
            raise ValueError(f"{p['name']} is dead and will not hear it")
        asked.update(state="answered" if text else "silence", answer=text or None)
        if text:
            self.whisper(p, f'A voice that nobody else heard answered your question: "{text}"')
            self.event("answer", p["name"], f"heard an answer from the Keeper: {text}", None, {"id": id})
        self.save()
        return asked


def install(app, world):
    """The keeper's side of The Asking. The guard of the server covers it as it does the rest of /k."""
    from aiohttp import web
    from .web import Refused, read, words

    async def asking(request):
        if request.content_type != "application/json":  # keeps other sites' forms out
            raise Refused(415, "send application/json")
        body = await read(request)
        if type(body.get("id")) is not int:
            raise Refused(400, "id is the number of a question")
        text = None if body.get("silence") is True else words(body, "text", 600)
        try:
            return web.json_response(world.answer_asking(body["id"], text and " ".join(text.split())))
        except ValueError as error:
            raise Refused(409, str(error))

    app.add_routes([web.post("/k/asking", asking)])


# ---- a check of the numbers

def main():
    rng, n = random.Random(1), 40000
    for name, g in CATALOGUE.items():
        ranks = [set(r) for _, r in g["effects"].values()]
        assert g["domain"] in DOMAINS and all(r == ranks[0] and r <= set(RANKS) for r in ranks), name
    for d in ("body", "senses", "mind", "voice"):
        for r in RANKS[:4]:
            assert any(g["domain"] == d and r in ranks_of(k) for k, g in CATALOGUE.items()), (d, r)
    for level, word in ((0, ""), (1, "copper"), (2, "bronze"), (3, "silver"), (5, "gold"), (9, "gold")):
        assert metal(level) == word
    count = dict.fromkeys(RANKS, 0)
    for _ in range(n):
        name, rank = draw_birth(rng)
        assert CATALOGUE[name]["domain"] != "hands" and rank in ranks_of(name)
        count[rank] += 1
    print("birth, percent:", {r: round(100 * c / n, 1) for r, c in count.items()})
    assert all(abs(100 * count[r] / n - RARITY[r]) < 1.2 for r in RANKS)
    parent = [{"name": "Far Eye", "rank": "gold", "domain": "senses"}]
    born = [draw_birth(rng, parent) for _ in range(n)]
    print("senses among the children of a golden Far Eye:", round(sum(CATALOGUE[g]["domain"] == "senses" for g, _ in born) / n, 2))
    lives = {"at machines": {"stats": {"computer_hours": 9, "words": 80}, "skills": {"machines": 2}, "learned": [1] * 8},
             "in the field": {"stats": {"paces": 900, "carried": 20}, "skills": {"farming": 2, "husbandry": 1}},
             "hungry and alone": {"stats": {"hungry_days": 2}, "shaped": [{"why": "was alone", "times": 9}]}}
    for how, p in lives.items():
        drawn = [draw_sixteen(rng, {"gifts": [{"name": "Far Eye", "rank": "copper"}], **p}) for _ in range(n)]
        assert not any(g == "Far Eye" for g, _ in drawn) and all(r in ranks_of(g) for g, r in drawn)
        by = {d: round(sum(CATALOGUE[g]["domain"] == d for g, _ in drawn) / n, 2) for d in DOMAINS}
        print(f"a childhood {how}:", by, "gold or above:", round(100 * sum(r in RANKS[3:] for _, r in drawn) / n, 1))
    has = lambda name, rank: {"gifts": [{"name": name, "rank": rank}]}
    assert mod({}, "walk", 40) == 40 and mod(has("Far Eye", "gold"), "walk", 40) == 40
    assert mod(has("Long Stride", "silver"), "walk", 40) == 60 and mod(has("Slow Hunger", "bronze"), "starve_after", 2) == 3
    assert mod(has("Keeps More", "silver"), "memory_words", 200) == 400 and mod(has("Green Hand", "gold"), "yield:farming", 0) == 5
    assert mod(has("Ox Back", "gold"), "hands", 2) == 4 and mod(has("Bell Voice", "gold"), "bell", 0) == 2
    print("gifts:", len(CATALOGUE), "the draws and the modifiers hold")


if __name__ == "__main__":
    main()
