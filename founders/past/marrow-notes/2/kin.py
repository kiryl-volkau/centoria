#!/usr/bin/env python3
"""kin: who was whose. Reads births.txt. With a name, that person and everyone after them."""
import sys
from pathlib import Path

people = {}
for line in Path(__file__).with_name("births.txt").read_text().splitlines():
    if line and not line.startswith("#"):
        name, house, born, died, parent = line.split()
        people[name] = {"house": house, "born": born, "died": died, "parent": parent}


def show(name, depth=0):
    p = people[name]
    print("  " * depth + f"{name} ({p['house']}), day {p['born']} to {p['died']}")
    for child in people:
        if people[child]["parent"] == name:
            show(child, depth + 1)


if len(sys.argv) > 1:
    wanted = sys.argv[1].capitalize()
    show(wanted) if wanted in people else print(f"nobody called {wanted} is written here")
else:
    for name in people:
        if people[name]["parent"] == "-":
            show(name)
