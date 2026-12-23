#!/usr/bin/env python3
"""tally: who owes whom."""
from pathlib import Path

for line in Path(__file__).with_name("debts.txt").read_text().splitlines():
    if line and not line.startswith("#"):
        day, _, who, to, amount, *note = line.split()
        print(f"{who} owes {to} {amount} ({' '.join(note)}, day {day})")
