#!/usr/bin/env python3
"""lamps: nine dark rooms, and eight steps to walk in them."""
import json
import sys
from pathlib import Path

SAVE = Path.home() / ".lamps"
STEPS = 8
WAYS = {"north": (0, -1), "south": (0, 1), "east": (1, 0), "west": (-1, 0)}
WALLS = [{(1, 1), (2, 1)}, {(1, 1), (1, 2)}]  # no door between these rooms


def new():
    return {"at": [1, 1], "lit": [[1, 1]], "left": STEPS}


def move(game, way):
    x, y = game["at"][0] + WAYS[way][0], game["at"][1] + WAYS[way][1]
    if not (0 <= x < 3 and 0 <= y < 3) or {tuple(game["at"]), (x, y)} in WALLS:
        return "There is a wall."
    game["at"], game["left"] = [x, y], game["left"] - 1
    if [x, y] in game["lit"]:
        return "This lamp is already lit."
    game["lit"].append([x, y])
    return "The room is dark. You light its lamp."


def picture(game):
    for y in range(3):
        print(" ".join("@" if game["at"] == [x, y] else "*" if [x, y] in game["lit"] else "."
                       for x in range(3)))


def main():
    word = sys.argv[1] if len(sys.argv) > 1 else "look"
    game = json.loads(SAVE.read_text()) if SAVE.exists() and word != "new" else new()
    if word in WAYS:
        print(move(game, word) if game["left"] else "The night has come. The word new begins again.")
    elif word not in ("new", "look"):
        print("words: north south east west look new")
    picture(game)
    print(f"{len(game['lit'])} of 9 lamps lit, {game['left']} steps left.")
    if len(game["lit"]) == 9:
        print("Every room is lit.")
    SAVE.write_text(json.dumps(game))


if __name__ == "__main__":
    main()
