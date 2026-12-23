#!/usr/bin/env python3
"""almanac: the eight mornings of a life."""
import sys

LIFE = 8


def life(born):
    for age in range(LIFE):
        print(f"day {born + age}: {age * 8} years old")
    print(f"day {born + LIFE}: the end of the count")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "life":
        life(int(sys.argv[2]))
    else:
        print("usage: almanac.py life BORN")
