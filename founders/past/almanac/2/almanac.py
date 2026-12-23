#!/usr/bin/env python3
"""almanac: the eight mornings of a life, and the feasts."""
import sys

LIFE = 8
FEAST = 8


def feast(day):
    return day % FEAST == 0


def line(day, text):
    print(f"day {day}: {text}" + ("  * Eighth Lamp" if feast(day) else ""))


def life(born):
    for age in range(LIFE):
        line(born + age, f"{age * 8} years old")
    line(born + LIFE, "the end of the count")


def feasts(first, last):
    for day in range(first, min(last, 0) + 1):  # the count stops at zero
        if feast(day):
            print(f"day {day}")


USAGE = """usage: almanac.py life BORN
       almanac.py feasts FIRST LAST"""

if __name__ == "__main__":
    try:
        command, *days = sys.argv[1:]
        {"life": life, "feasts": feasts}[command](*map(int, days))
    except (ValueError, KeyError, TypeError):
        print(USAGE)
