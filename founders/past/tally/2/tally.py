#!/usr/bin/env python3
"""tally: who owes whom."""
import sys
from collections import defaultdict
from pathlib import Path

BOOK = Path(__file__).with_name("debts.txt")


def entries():
    for line in BOOK.read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            day, what, who, to, amount, *note = line.split()
            yield int(day), what, who, to, int(amount), " ".join(note)


def owed():
    sums = defaultdict(int)
    for _, what, who, to, amount, _ in entries():
        sums[who, to] += amount if what == "owes" else -amount
    for (who, to), amount in sums.items():
        if amount > 0:
            print(f"{who} owes {to} {amount}")
        elif amount < 0:
            print(f"{to} owes {who} {-amount}")


def of(name):
    for day, what, who, to, amount, note in entries():
        if name.lower() in (who.lower(), to.lower()):
            print(f"day {day}: {who} {what} {to} {amount} ({note})")


def add(day, what, who, to, amount, *note):
    if what not in ("owes", "paid"):
        raise ValueError(what)
    with BOOK.open("a") as book:
        book.write(f"{int(day)} {what} {who} {to} {int(amount)} {' '.join(note)}\n")
    owed()


if __name__ == "__main__":
    command, *rest = sys.argv[1:] or ["owed"]
    try:
        {"owed": owed, "of": of, "add": add}[command](*rest)
    except (KeyError, TypeError, ValueError):
        print("usage: tally.py [owed | of NAME | add DAY owes|paid WHO TO-WHOM AMOUNT NOTE]")
