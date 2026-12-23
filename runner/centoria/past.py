"""The past: the dead a world begins with, and what they left on the hub and the feed.
Runs once, from World.found(), after the founding inhabitants are born. The board says who and what."""
import asyncio
import base64
import os
import secrets
import shutil
import tempfile
import time
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


async def found(world):
    if not world.board.get("ancestors"):
        return
    ancestors(world)
    for where, bring in (("feed", posts), ("hub", hub)):
        try:
            await bring(world)
        except Exception as e:  # a world can still begin without all that its dead left
            world.event("error", None, f"what the dead left on the {where} was not all brought in: {e}")


def ancestors(world):
    people, board = world.state["people"], world.board
    # The dead have every field the living have, empty, so whatever reads people can read them too.
    blank = {k: None if v is None else type(v)() for k, v in next(iter(people.values())).items()}
    for a in board["ancestors"]:
        if a["name"] in people:
            raise ValueError(f"two people are called {a['name']}")
        people[a["name"]] = {**blank, "children": [], "name": a["name"], "group": a["home"], "place": a["home"],
                             "temperament": ", ".join(a.get("traits", [])), "origin": a.get("about", ""),
                             "born_day": a["born"], "died_day": a["died"], "years": a.get("years", 0),
                             "lifespan": board["life"]["lifespan"], "alive": False, "cause": a["cause"],
                             "parents": list(a.get("parents", []))}
    for i in board["inhabitants"]:
        person = people[i["name"]]
        person["parents"] = list(i.get("parents", []))
    for person in people.values():
        for name in person["parents"]:
            people[name]["children"].append(person["name"])


async def posts(world):
    ids, server = [], getattr(world.machines, "social", None)
    for p in world.board.get("posts", []):  # "reply" is the number of an earlier post on the board, from 1
        to = ids[p["reply"] - 1] if p.get("reply") else None
        if server:
            await server.add_person(p["author"])
            ids.append(await server.post(p["day"], p["hour"], p["author"], p["text"], to))
        else:
            ids.append(world.store.run("insert into posts(day, hour, author, text, reply_to) values(?, ?, ?, ?, ?)",
                                       p["day"], p["hour"], p["author"], p["text"], to))


async def hub(world):
    """Accounts for the dead, their repositories and their arguments. Then nobody can sign in as them."""
    call, passwords = world.machines.hub, {}
    try:
        for a in world.board["ancestors"]:
            login, password = a["name"].lower(), secrets.token_urlsafe(24)
            if login == world.machines.keeper.login.lower():
                raise ValueError(f"{a['name']} has the keeper's account name")
            if (await call("GET", f"/users/{login}", ok=(404,)))[0] == 404:
                await call("POST", "/admin/users", {
                    "username": login, "full_name": a["name"], "email": f"{login}@centoria.invalid",
                    "password": password, "must_change_password": False})
            else:  # an earlier founding was interrupted
                await call("PATCH", f"/admin/users/{login}", {
                    "source_id": 0, "login_name": login, "password": password,
                    "must_change_password": False, "prohibit_login": False})
            passwords[login] = password
        for repo in world.board.get("repositories", []):
            try:
                await repository(world, repo, passwords)
            except Exception as e:
                world.event("error", None, f"{repo['owner']}/{repo['name']} was not brought in: {e}")
    finally:
        for login in passwords:
            await call("PATCH", f"/admin/users/{login}", {
                "source_id": 0, "login_name": login, "prohibit_login": True})


async def repository(world, repo, passwords):
    call, owner, name = world.machines.hub, repo["owner"].lower(), repo["name"]
    source, at = ROOT / repo["from"], f"/repos/{owner}/{name}"
    history = tomllib.loads((source / "history.toml").read_text())
    status, there = await call("GET", at, ok=(404,))
    if status == 404:
        _, there = await call("POST", f"/admin/users/{owner}/repos", {
            "name": name, "description": repo["description"], "default_branch": "main"})
    if there["empty"]:
        await push(source, history["commits"], owner, name, passwords[owner])
    for heir in repo.get("heirs", []):
        await call("PUT", f"{at}/collaborators/{heir.lower()}", {"permission": "write"})
    if (await call("GET", f"{at}/issues?state=all&type=issues"))[1]:
        return
    for issue in history.get("issues", []):
        # The hub dates an issue by its own clock, so the day is written in the text.
        _, made = await call("POST", f"{at}/issues?sudo={issue['author'].lower()}",
                             {"title": issue["title"], "body": dated(issue)})
        for comment in issue.get("comments", []):
            await call("POST", f"{at}/issues/{made['number']}/comments?sudo={comment['author'].lower()}",
                       {"body": dated(comment)})
        if issue.get("closed"):
            await call("PATCH", f"{at}/issues/{made['number']}?sudo={owner}", {"state": "closed"})


def dated(entry):
    return f"Day {entry['day']}, {entry['hour']:02d}:00. {entry['body']}"


async def push(source, commits, owner, name, password):
    """Replay the commits. Each one's files are laid over the ones before; day 1 is the day of founding."""
    basic = base64.b64encode(f"{owner}:{password}".encode()).decode()
    day_one = int(time.time()) // 86400 * 86400
    with tempfile.TemporaryDirectory() as tree:
        await git(tree, "init", "-q", "-b", "main")
        for c in commits:
            shutil.copytree(source / c["files"], tree, dirs_exist_ok=True)
            who = {"NAME": c["author"], "EMAIL": f"{c['author'].lower()}@centoria.invalid",
                   "DATE": f"{day_one + (c['day'] - 1) * 86400 + c['hour'] * 3600} +0000"}
            await git(tree, "add", "-A")
            await git(tree, "commit", "-q", "-m", c["message"],
                      **{f"GIT_{role}_{k}": v for role in ("AUTHOR", "COMMITTER") for k, v in who.items()})
        await git(tree, "push", "-q", f"http://hub:3000/{owner}/{name}.git", "main",
                  GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.extraHeader",
                  GIT_CONFIG_VALUE_0=f"Authorization: Basic {basic}")


async def git(tree, *args, **env):
    p = await asyncio.create_subprocess_exec(
        "git", *args, cwd=tree, env={**os.environ, "GIT_TERMINAL_PROMPT": "0", **env},
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    out, _ = await asyncio.wait_for(p.communicate(), 120)
    if p.returncode:
        raise RuntimeError(f"git {args[0]}: {out.decode(errors='replace')[-300:]}")
