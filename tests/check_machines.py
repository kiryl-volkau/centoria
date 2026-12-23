"""Checks machines.py and the commands on the computers against real containers, in the world "test-machines".

    docker build -t centoria-runner runner
    docker run --rm -v "$PWD":/app:ro -v /var/run/docker.sock:/var/run/docker.sock \\
        centoria-runner python tests/check_machines.py

The feed, mail and library answer from a stub in this file. Everything it creates is removed at the end.
"""
import asyncio
import secrets
import socket
import sys
import time

from aiohttp import web

from centoria.machines import Machines, docker

WORLD = "test-machines"
LABEL = f"label=centoria.world={WORLD}"
A, B = "Mira", "Tomas"
TOKENS = {secrets.token_hex(16): A, secrets.token_hex(16): B}
failures = 0


def check(what, good, detail=""):
    global failures
    failures += not good
    print(("ok    " if good else "FAIL  ") + what + ("" if good else f"\n      {detail!r}"))


def stub():
    posts, letters, docs = [], [], []

    @web.middleware
    async def signed_in(request, handler):
        request["who"] = TOKENS.get(request.headers.get("Authorization", "").removeprefix("Bearer "))
        if not request["who"]:
            return web.json_response({"error": "unknown token"}, status=401)
        return await handler(request)

    def add(items, **item):
        items.insert(0, {"id": len(items) + 1, "day": 1, "hour": 9, **item})
        return web.json_response({"id": items[0]["id"]})

    async def feed(r):
        return web.json_response(posts[:int(r.query["limit"])])

    async def post(r):
        body = await r.json()
        return add(posts, author=r["who"], text=body["text"], reply_to=body.get("reply_to"))

    async def mail(r):
        mine = [dict(m) for m in letters if r["who"] in (m["sender"], m["recipient"])]
        for m in letters:
            m["unread"] = m["unread"] and m["recipient"] != r["who"]
        return web.json_response(mine)

    async def send(r):
        body = await r.json()
        to = {A.lower(): A, B.lower(): B}.get(body["to"].lower())
        if not to:
            return web.json_response({"error": f"nobody is called {body['to']}"}, status=404)
        return add(letters, sender=r["who"], recipient=to, text=body["text"], unread=1)

    async def library(r):
        q = r.query.get("q", "").lower()
        return web.json_response([{k: d[k] for k in ("id", "day", "author", "title")} | {"words": len(d["text"].split())}
                                  for d in docs if q in (d["title"] + d["text"]).lower()])

    async def read(r):
        for d in docs:
            if d["id"] == int(r.match_info["id"]):
                return web.json_response(d)
        return web.json_response({"error": "no such document"}, status=404)

    async def publish(r):
        body = await r.json()
        return add(docs, author=r["who"], title=body["title"], text=body["text"])

    app = web.Application(middlewares=[signed_in])
    app.add_routes([web.get("/api/feed", feed), web.post("/api/feed", post),
                    web.get("/api/mail", mail), web.post("/api/mail", send),
                    web.get("/api/library", library), web.post("/api/library", publish),
                    web.get("/api/library/{id}", read)])
    return app


async def clean():
    await docker("network", "disconnect", "-f", f"centoria-{WORLD}", socket.gethostname(), check=False)
    for kind, listing, remove in (("container", ["ps", "-aq"], ["rm", "-fv"]),
                                  ("volume", ["volume", "ls", "-q"], ["volume", "rm"]),
                                  ("network", ["network", "ls", "-q"], ["network", "rm"])):
        _, out = await docker(*listing, "--filter", LABEL)
        if out.split():
            await docker(*remove, *out.decode().split())


async def checks():
    password = secrets.token_hex(12)
    m = Machines(WORLD, "keeper", password, ["computer-1", "computer-2"])

    async def a(command, **kw):
        return await m.run("computer-1", A, command, **kw)

    async def b(command, **kw):
        return await m.run("computer-2", B, command, **kw)

    async def expect(what, call, *parts):
        out = await call
        check(what, all(p in out for p in parts), out)
        return out

    started = time.time()
    await m.up()
    print(f"      up in {time.time() - started:.0f}s")
    for token, name in TOKENS.items():
        await m.add_person(name, token)

    check("seed repositories", {r["full_name"] for r in await m.repos()} == {"founders/handbook", "founders/tools"},
          await m.repos())
    await expect("help", a("help"), "library publish TITLE FILE", "no internet")
    await expect("handbook", a("hub show founders/handbook"), "files: README.md", "library publish TITLE FILE")
    await expect("tools is the installed source",
                 a("git clone -q http://hub:3000/founders/tools.git && diff tools/world-cli /opt/world/world-cli && echo same"),
                 "same")

    await expect("hub new", a("hub new well 'Water levels'"), "http://hub:3000/mira/well.git")
    out = await a("mkdir well && cd well && git init -q && echo 'level 7' > level.txt && git add . && git commit -qm first"
                  " && git push -q http://hub:3000/mira/well.git HEAD && git log --format='%an %ae'")
    check("commit and push", out == "Mira mira@centoria.invalid", out)
    await expect("another person lists it", b("hub"), "mira/well - Water levels", "founders/tools")
    await expect("and clones it", b("git clone -q http://hub:3000/mira/well.git && cat well/level.txt"), "level 7")
    await expect("but cannot push to it", b("cd well && git commit -q --allow-empty -m x && git push -q"), "[exit")
    await expect("issue", b("hub issue mira/well 'Which unit?' metres or feet"), "opened #1")
    await expect("issues", a("hub issues mira/well"), "#1 tomas: Which unit? - metres or feet")
    await expect("hub error is one line", b("hub show mira/nothing"), "hub: ", "[exit 1]")
    check("repos()", "mira/well" in [r["full_name"] for r in await m.repos()])

    await expect("feed post", a("feed post the well is low"), "posted #1")
    await expect("feed reply", b("feed reply 1 'how low?'"), "posted #2")
    await expect("feed", a("feed"), "#2 day 1 9:00 Tomas (reply to #1): how low?", "Mira: the well is low")
    await expect("mail send", a("mail send tomas 'come at noon'"), "sent #1")
    await expect("mail", b("mail"), "#1 day 1 9:00 new Mira to Tomas: come at noon")
    out = await b("mail")
    check("mail is read afterwards", "come at noon" in out and " new " not in out, out)
    await expect("mail read", b("mail read 1"), "come at noon")
    await expect("mail to nobody", a("mail send Zed hello"), "mail: nobody is called Zed (404)", "[exit 1]")
    await expect("library publish", a("library publish 'On wells' well/level.txt"), "published #1")
    await expect("library publish from stdin", a("echo rope and bucket | library publish Tools -"), "published #2")
    out = await b("library search bucket")
    check("library search", "Mira: Tools (3 words)" in out and "wells" not in out, out)
    await expect("library read", b("library read 1"), "On wells", "level 7")
    await expect("usage", b("library burn"), "usage:", "library read ID", "[exit 1]")

    started = time.time()
    await expect("background process", a("python3 -m http.server 9000 & sleep 0.5; echo started"), "started")
    check("does not hold run() open", time.time() - started < 5, time.time() - started)
    await expect("and keeps running", b("curl -s http://computer-1:9000/well/level.txt"), "level 7")
    started = time.time()
    await expect("timeout", a("echo begin; sleep 60", timeout=3), "begin", "[timed out after 3s]")
    check("timeout is prompt", time.time() - started < 7, time.time() - started)
    out = await a("yes", timeout=2)
    check("endless output is cut", 2900 < len(out) < 3200, len(out))
    out = await a("seq 5000; exit 3")
    check("long output keeps head and tail", out.startswith("1\n2\n") and out.endswith("5000\n[exit 3]") and len(out) < 3200, out)

    for address in ("https://example.com", "http://1.1.1.1", "http://host.docker.internal:11434", "http://192.168.65.254:11434"):
        await expect(f"no way out to {address}", a(f"curl -sS -m 5 {address}"), "[exit")
    await expect("no other person's home", b("ls /home/mira"), "Permission denied")
    check("run as an unprivileged user", int(await b("id -u")) >= 1000)
    out = await a("cat /home/mira/.config/world/token; stat -c %a .netrc .config/world/token .")
    check("token and file modes", out.split() == [next(t for t, n in TOKENS.items() if n == A), "600", "600", "700"], "modes differ")

    before = await a("cat .netrc")
    await m.down()
    await m.up()
    for token, name in TOKENS.items():
        await m.add_person(name, token)
    check("a second up() and add_person() change nothing", before == await a("cat .netrc"), "hub token changed")
    await expect("work survives a restart", b("cat well/level.txt && hub"), "level 7", "mira/well")
    await docker("rm", "-f", "centoria-test-machines-computer-1")
    await m.up()
    await m.add_person(A, next(iter(TOKENS)))
    await expect("home survives a new container", a("touch well/x && cat well/level.txt"), "level 7")
    again = Machines(WORLD, "keeper", secrets.token_hex(12), ["computer-1", "computer-2"])
    await again.up()
    check("a changed keeper password takes effect", len(await again.repos()) == 3)
    for name in ("Keeper", "Founders", "Root", "two words"):
        try:
            await m.add_person(name, "x")
            check(f"refuses the name {name}", False)
        except Exception:
            check(f"refuses the name {name}", True)


async def main():
    await clean()
    runner = web.AppRunner(stub())
    await runner.setup()
    await web.TCPSite(runner, port=8000).start()
    try:
        await checks()
    finally:
        await runner.cleanup()
        await clean()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(bool(failures))


asyncio.run(main())
