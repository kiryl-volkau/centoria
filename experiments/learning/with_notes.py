"""Do notes and an adapter work together? Run after run.py; uses its saved adapters."""

import re

import mlx.core as mx

from days import ADMITS, DAYS, UNKNOWN
from sleep import ADAPTERS, Mind

mind = Mind()
days = [DAYS["Mira", d] for d in (1, 2, 3)]
notes = "What you wrote down:\n" + "\n".join(f"Day {i} {e[0]}" for i, day in enumerate(days, 1) for e in day)
known = [e[1:] for day in days for e in day]
unknown = [(q, ADMITS) for q in UNKNOWN]


def right(questions, text):
    answers = mind.ask([mind.prompt("Mira", q, text) for q, _ in questions])
    return f"{sum(bool(re.search(p, a, re.I)) for (_, p), a in zip(questions, answers))}/{len(questions)}"


for label in (None, "mira-3-replay-0.0-seed0", "mira-3-replay-0.5-seed0", "mira-3-replay-0.0-seed1", "mira-3-replay-0.5-seed1"):
    mind.wear(mx.load(str(ADAPTERS / label / "adapters.safetensors")) if label else None)
    print(f"{label or 'base':26} three days, no notes {right(known, '')}   with notes {right(known, notes)}   "
          f"admits not knowing: no notes {right(unknown, '')}, with notes {right(unknown, notes)}")
