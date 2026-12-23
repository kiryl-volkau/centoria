"""Trains and scores. python run.py [seeds]  ->  results.json"""

import json
import random
import re
import sys
import time

from days import ADMITS, DAYS, GENERAL, UNKNOWN
from sleep import HERE, Mind

seeds = int(sys.argv[1]) if len(sys.argv) > 1 else 2
mind = Mind()
results = {"mlx_active_gb_base": round(mind.base_bytes / 1e9, 3), "seeds": []}
lines = {key: [line for line, _, _ in events] for key, events in DAYS.items()}


def exam(name, questions, notes=""):
    answers = mind.ask([mind.prompt(name, q, notes) for q, _ in questions])
    return [bool(re.search(pattern, a, re.I)) for (_, pattern), a in zip(questions, answers)], answers


def scores(adapter, strength=1.0, days=(1, 2, 3), extra=False):
    """Mira's days; with extra, also Oren's day, things nobody said, and ordinary knowledge."""
    mind.wear(adapter, strength)
    sets = {f"mira{d}": ("Mira", [e[1:] for e in DAYS["Mira", d]]) for d in days}
    if extra:
        sets["oren1"] = ("Oren", [e[1:] for e in DAYS["Oren", 1]])
        sets["admits_unknown"] = ("Mira", [(q, ADMITS) for q in UNKNOWN])
        sets["general"] = ("Mira", GENERAL)
    out = {}
    for label, (name, questions) in sets.items():
        marks, answers = exam(name, questions)
        out[label] = f"{sum(marks)}/{len(marks)}"
        out[label + "_answers"] = answers
    return out


def show(label, value):
    print(label, json.dumps({k: v for k, v in value.items() if not k.endswith("_answers")}), flush=True)
    return value


began = time.time()
examples = {key: mind.examples(*key, day) for key, day in lines.items()}
results["examples"] = {f"{n} {d}": ex for (n, d), ex in examples.items()}
results["example_seconds_per_day"] = round((time.time() - began) / len(DAYS), 1)
print("examples", {k: len(v) for k, v in examples.items()}, results["example_seconds_per_day"], "s per day", flush=True)

results["base"] = show("base", scores(None, extra=True))
mind.wear()
for key, day in lines.items():
    marks, _ = exam(key[0], [e[1:] for e in DAYS[key]], "What you wrote down:\n" + "\n".join(day))
    results[f"base_with_notes {key[0]} {key[1]}"] = show(f"base with notes {key}", {"right": f"{sum(marks)}/{len(marks)}"})

for seed in range(seeds):
    run = {}
    results["seeds"].append(run)

    def night(label, name, day, start=None, replay=0.0):
        earlier = [e for d in range(1, day) for e in examples[name, d]]
        chosen = random.Random(seed).sample(earlier, round(replay * len(earlier)))
        adapter, cost = mind.sleep(name, examples[name, day] + chosen, start, seed=seed)
        cost["bytes"] = mind.save(f"{label}-seed{seed}", adapter)
        run[label] = {"cost": show(f"[{seed}] {label} cost", cost)}
        return adapter

    mira1 = night("mira-1", "Mira", 1)
    run["mira-1"]["scores"] = show("mira-1", scores(mira1, extra=True))
    oren1 = night("oren-1", "Oren", 1)
    run["oren-1"]["scores"] = show("oren-1", scores(oren1, extra=True))

    for replay in (0.0, 0.1, 0.5):
        adapter = mira1
        for day in (2, 3):
            label = f"mira-{day} replay {replay}"
            adapter = night(label.replace(" ", "-"), "Mira", day, adapter, replay)
            run[label.replace(" ", "-")]["scores"] = show(label, scores(adapter, extra=True))
        if replay == 0.5:
            kept = adapter

    faded = {k: v * 0.5 if k.endswith("lora_b") else v for k, v in mira1.items()}
    adapter = night("mira-2-after-halving", "Mira", 2, faded)
    run["mira-2-after-halving"]["scores"] = show("mira-2 after halving", scores(adapter, extra=True))

    run["strength"] = {s: show(f"three-day adapter at strength {s}", scores(kept, s, extra=True)) for s in (0.8, 0.6, 0.4, 0.2)}
    (HERE / "results.json").write_text(json.dumps(results, indent=1, ensure_ascii=False))
